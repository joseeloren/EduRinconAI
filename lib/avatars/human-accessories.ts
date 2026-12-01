import {Bone,Box3,CatmullRomCurve3,CylinderGeometry,Group,Mesh,MeshStandardMaterial,SkinnedMesh,TorusGeometry,TubeGeometry,Vector3} from 'three';
import type {HumanRecipe} from './human-catalogue';

/** Measure the morphed copy before merging; never change cached source geometry. */
export function humanHeadLandmarks(root:Group){
 const skin=new Box3(),eyes=[new Box3(),new Box3()],hair=new Box3(),point=new Vector3();
 root.updateMatrixWorld(true);
 root.traverse(node=>{
  if(!(node as SkinnedMesh).isSkinnedMesh)return;
  const mesh=node as SkinnedMesh,material=mesh.material as MeshStandardMaterial,position=mesh.geometry.getAttribute('position');
  if(Array.isArray(material))return;
  const headIndex=mesh.skeleton.bones.findIndex(bone=>bone.name==='head'),indices=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');
  if(!['Skin','Iris'].includes(material.name)&&!material.name.startsWith('Hair_'))return;
  for(let i=0;i<position.count;i++){
   point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
   if(material.name==='Iris')eyes[point.x<0?0:1].expandByPoint(point);
   else if(material.name.startsWith('Hair_'))hair.expandByPoint(point);
   else if(headIndex>=0&&Array.from({length:4},(_,c)=>indices.getComponent(i,c)===headIndex?weights.getComponent(i,c):0).reduce((a,b)=>a+b,0)>=.5)skin.expandByPoint(point);
  }
 });
 if(skin.isEmpty()||eyes.some(box=>box.isEmpty()))throw Error('No se pudieron situar los accesorios en la cabeza.');
 return {skin,eyes,hair};
}

export function addHumanAccessories(root:Group,head:Bone,landmarks:ReturnType<typeof humanHeadLandmarks>,recipe:HumanRecipe){
 const {skin,eyes,hair}=landmarks,size=skin.getSize(new Vector3()),center=skin.getCenter(new Vector3()),eyeCenters=eyes.map(box=>box.getCenter(new Vector3())),eyeY=(eyeCenters[0].y+eyeCenters[1].y)/2;
 const eyeGap=Math.abs(eyeCenters[1].x-eyeCenters[0].x),radius=eyeGap*.35,front=Math.max(...eyes.map(box=>box.max.z))+.008;
 const mount=(group:Group)=>{root.add(group);root.updateMatrixWorld(true);head.attach(group);};
 const rod=(group:Group,a:Vector3,b:Vector3,radius:number,material:MeshStandardMaterial)=>{const delta=b.clone().sub(a),mesh=new Mesh(new CylinderGeometry(radius,radius,delta.length(),8),material);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new Vector3(0,1,0),delta.normalize());group.add(mesh);};
 if(recipe.glasses){
  const group=new Group();group.name='MentorIA_Human_Glasses';const material=new MeshStandardMaterial({color:recipe.glassesColor,metalness:.55,roughness:.3});
  for(const [index,eye] of eyeCenters.entries()){
   const outline=recipe.glassesStyle==='round'?new TorusGeometry(radius,.0017,8,32):new TubeGeometry(new CatmullRomCurve3([[-1,-.6],[-.65,-.8],[.65,-.8],[1,-.6],[1,.6],[.65,.8],[-.65,.8],[-1,.6]].map(([x,y])=>new Vector3(x*radius,y*radius,0)),true,'centripetal'),32,.0017,8,true);
   const frame=new Mesh(outline,material);frame.position.set(eye.x,eyeY,front);if(recipe.glassesStyle==='round')frame.scale.y=.85;group.add(frame);
   const side=index===0?-1:1;
   rod(group,new Vector3(eye.x+side*radius,eyeY,front),new Vector3(center.x+side*size.x*.48,eyeY-.005,center.z),.0015,material);
  }
  rod(group,new Vector3(eyeCenters[0].x+radius,eyeY+.004,front),new Vector3(eyeCenters[1].x-radius,eyeY+.004,front),.0015,material);mount(group);
 }
 const earY=eyeY-size.y*.16;
 if(recipe.earrings){const group=new Group();group.name='MentorIA_Human_Earrings';const material=new MeshStandardMaterial({color:recipe.earringsColor,metalness:.8,roughness:.25});for(const side of [-1,1]){const ring=new Mesh(new TorusGeometry(.010,.0015,8,24),material);ring.position.set(center.x+side*size.x*.49,earY-.016,center.z+.008);group.add(ring);}mount(group);}
 if(recipe.headphones){
  const group=new Group();group.name='MentorIA_Human_Headphones';const material=new MeshStandardMaterial({color:recipe.headphonesColor,metalness:.15,roughness:.5}),pad=new MeshStandardMaterial({color:'#202329',roughness:.95});
  const halfWidth=Math.max(size.x*.5+.018,hair.isEmpty()?0:hair.getSize(new Vector3()).x*.5+.005),top=Math.max(skin.max.y,hair.isEmpty()?skin.max.y:hair.max.y)+.016,z=center.z;
  for(const side of [-1,1]){const shell=new Mesh(new CylinderGeometry(.036,.036,.023,24),material);shell.rotation.z=Math.PI/2;shell.position.set(center.x+side*halfWidth,earY+.012,z);group.add(shell);const cushion=new Mesh(new CylinderGeometry(.032,.032,.01,24),pad);cushion.rotation.z=Math.PI/2;cushion.position.set(center.x+side*(halfWidth-.014),earY+.012,z);group.add(cushion);}
  const points=Array.from({length:17},(_,i)=>{const angle=i/16*Math.PI;return new Vector3(center.x+halfWidth*Math.cos(angle),earY+.012+(top-earY-.012)*Math.sin(angle),z);});group.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(points),40,.006,8,false),material));mount(group);
 }
}
