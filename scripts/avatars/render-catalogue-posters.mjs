// Offline CPU rendering of the fixed local catalogue. No browser, GPU or external assets.
// Run: node --import tsx scripts/avatars/render-catalogue-posters.mjs [--profe-idle]
// Original GLBs are read only. The manifest binds each poster to its source bytes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {Vector3,Vector2,Color} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const root=path.resolve('public/models'),out=path.join(root,'posters');
const professorIdle=process.argv.includes('--profe-idle');
const files=professorIdle?['profe.glb']:['profe.glb','teacher.glb','astronaut.glb','RobotExpressive.glb','CesiumMan.glb','BrainStem.glb','Soldier.glb','RiggedFigure.glb'];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{const {data,info}=await sharp(Buffer.from(await blob.arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data,close(){}};};
fs.mkdirSync(out,{recursive:true});
const manifest=professorIdle?JSON.parse(fs.readFileSync(path.join(out,'manifest.json'),'utf8')):{renderer:'local-cpu-triangles-v1',description:'Vista estática de la geometría y materiales originales, sin animación.',models:[]};
for(const file of files){
 const bytes=fs.readFileSync(path.join(root,file));
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 let pose;
 if(file==='profe.glb'){
  const module=await import('../../lib/avatars/professor-animation.ts'),api=module.default??module;
  const clipBytes=fs.readFileSync('public/animations/'+api.professorAnimationFiles.idle[0]+'.glb');
  const animation=await new GLTFLoader().parseAsync(clipBytes.buffer.slice(clipBytes.byteOffset,clipBytes.byteOffset+clipBytes.length),'');
  const clip=api.professorClip(animation.animations[0],gltf.scene,'poster-idle');
  api.createProfessorAnimation(gltf.scene,[clip],[clip]);
  pose={source:api.professorAnimationFiles.idle[0]+'.glb',sha256:sha(clipBytes),trimStart:.33,sampleTime:0};
 }
 gltf.scene.updateMatrixWorld(true);
 const triangles=[],min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
 gltf.scene.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.visible)return;
  mesh.skeleton?.update();
  const geometry=mesh.geometry,position=geometry.attributes.position,uv=geometry.attributes.uv,index=geometry.index;
  const points=Array.from({length:position.count},(_,i)=>{
   const p=new Vector3();mesh.getVertexPosition(i,p);p.applyMatrix4(mesh.matrixWorld);min.min(p);max.max(p);return p;
  });
  const count=index?index.count:position.count;
  for(let offset=0;offset+2<count;offset+=3){
   const group=geometry.groups.find(g=>offset>=g.start&&offset<g.start+g.count);
   const material=Array.isArray(mesh.material)?mesh.material[group?.materialIndex??0]:mesh.material;
   if(!material||!material.visible||material.opacity===0)continue;
   const indices=[0,1,2].map(n=>index?index.getX(offset+n):offset+n);
   triangles.push({p:indices.map(i=>points[i]),uv:uv?indices.map(i=>new Vector2(uv.getX(i),uv.getY(i))):null,material});
  }
 });
 if(!triangles.length||!Number.isFinite(max.y-min.y)||max.y<=min.y)throw Error('Geometría inválida: '+file);
 const width=420,height=560,scale=Math.min((width-36)/(max.x-min.x),(height-36)/(max.y-min.y));
 const cx=(min.x+max.x)/2,cy=(min.y+max.y)/2,pixels=Buffer.alloc(width*height*4),depth=new Float64Array(width*height).fill(-Infinity);
 const direction=new Vector3(.3,.55,1).normalize(),normal=new Vector3(),ab=new Vector3(),ac=new Vector3();
 const projected=p=>[(p.x-cx)*scale+width/2,height/2-(p.y-cy)*scale,p.z];
 const srgb=linear=>Math.round(255*(linear<=.0031308?12.92*linear:1.055*Math.pow(Math.max(0,linear),1/2.4)-.055));
 const edge=(a,b,x,y)=>(x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]);
 for(const triangle of triangles){
  const p=triangle.p.map(projected),area=edge(p[0],p[1],p[2][0],p[2][1]);if(Math.abs(area)<1e-6)continue;
  normal.crossVectors(ab.subVectors(triangle.p[1],triangle.p[0]),ac.subVectors(triangle.p[2],triangle.p[0])).normalize();
  const light=.72+.28*Math.abs(normal.dot(direction)),mat=triangle.material,map=mat.map,image=map?.image,color=mat.color??new Color(1,1,1);
  const rgb=[color.r,color.g,color.b].map(srgb),texcoords=triangle.uv?.map(v=>{const transformed=v.clone();if(map)map.transformUv(transformed);return transformed;});
  const x0=Math.max(0,Math.floor(Math.min(...p.map(v=>v[0])))),x1=Math.min(width-1,Math.ceil(Math.max(...p.map(v=>v[0]))));
  const y0=Math.max(0,Math.floor(Math.min(...p.map(v=>v[1])))),y1=Math.min(height-1,Math.ceil(Math.max(...p.map(v=>v[1]))));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const a=edge(p[1],p[2],x+.5,y+.5)/area,b=edge(p[2],p[0],x+.5,y+.5)/area,c=1-a-b;if(a<0||b<0||c<0)continue;
   const z=a*p[0][2]+b*p[1][2]+c*p[2][2],pixel=y*width+x;if(z<=depth[pixel])continue;
   let tex=[255,255,255,255];
   if(image?.data&&texcoords){
    const u=a*texcoords[0].x+b*texcoords[1].x+c*texcoords[2].x,v=a*texcoords[0].y+b*texcoords[1].y+c*texcoords[2].y;
    const tx=Math.max(0,Math.min(image.width-1,Math.floor(u*image.width))),ty=Math.max(0,Math.min(image.height-1,Math.floor(v*image.height)));
    const at=(ty*image.width+tx)*4;tex=image.data.subarray(at,at+4);
   }
   const alpha=tex[3]*mat.opacity;if(alpha<Math.max(16,mat.alphaTest*255))continue;
   depth[pixel]=z;const at=pixel*4;for(let k=0;k<3;k++)pixels[at+k]=Math.min(255,Math.round(rgb[k]*tex[k]/255*light));pixels[at+3]=alpha;
  }
 }
 const poster=file==='profe.glb'?'profe-idle.png':file.replace(/\.glb$/,'.png'),result=await sharp(pixels,{raw:{width,height,channels:4}}).png().toBuffer();
 fs.writeFileSync(path.join(out,poster),result);
 if(sha(fs.readFileSync(path.join(root,file)))!==sha(bytes))throw Error('Original alterado');
 manifest.models=manifest.models.filter(row=>row.source!==file);
 manifest.models.push({...(pose?{pose}:{}),source:file,sha256:sha(bytes),poster,posterSha256:sha(result),triangles:triangles.length});
 console.log(file+' → '+poster+' ('+triangles.length+' triángulos)');
}
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
