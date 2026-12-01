import {Bone,Box3,BufferAttribute,Color,Group,Matrix3,Mesh,MeshStandardMaterial,Quaternion,Skeleton,SkinnedMesh,Vector3} from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {humanFaces,humanFiles,humanGarments,humanRecipeSchema,type HumanRecipe} from './human-catalogue';
import {humanHeadLandmarks,addHumanAccessories} from './human-accessories';
import {addHumanVisemes} from './human-visemes';
type Joints={bones:Record<string,number[]>;morphs:Record<string,Record<string,number[]>>};
const zones:Record<string,number>={tshirt:8,shirt:512,hoodie:1024,jeans:2,shorts:256,shoes:1,boots:8192,dress:2048,skirt:4,jacket:4096,trenchcoat:16};
const layers:Record<string,number>={tshirt:3,shirt:3,hoodie:4,jeans:2,shorts:2,shoes:1,boots:1,dress:3,skirt:2,jacket:4,trenchcoat:4};
export function composeHuman(models:Map<string,GLTF>,joints:Joints,input:HumanRecipe,withVisemes=false){
 const recipe=humanRecipeSchema.parse(input),base=models.get('base_body.glb');if(!base)throw Error('Falta el cuerpo humano.');
 const root=clone(base.scene) as Group,bones=new Map<string,Bone>();root.updateMatrixWorld(true);root.traverse(node=>{if((node as Bone).isBone)bones.set(node.name,node as Bone);});
 const weights:Record<string,number>={[recipe.sex==='female'?'gender_female':'gender_male']:1};
 for(const [key,,morph] of humanFaces){const value=recipe[key];if(value)weights[morph+(value<0?'_decr':'_incr')]=Math.abs(value);}
 const garments=humanGarments(recipe);
 const prepare=(mesh:Mesh,file:string)=>{
  const geometry=mesh.geometry.clone(),position=geometry.getAttribute('position'),positions=new Float32Array(position.count*3);
  for(let i=0;i<position.count;i++){positions[i*3]=position.getX(i);positions[i*3+1]=position.getY(i);positions[i*3+2]=position.getZ(i);}
  for(const [name,weight] of Object.entries(weights)){const index=mesh.morphTargetDictionary?.[name],delta=index===undefined?null:geometry.morphAttributes.position?.[index];if(!delta)continue;for(let i=0;i<position.count;i++){positions[i*3]+=delta.getX(i)*weight;positions[i*3+1]+=delta.getY(i)*weight;positions[i*3+2]+=delta.getZ(i)*weight;}}
  geometry.setAttribute('position',new BufferAttribute(positions,3));geometry.morphAttributes={};mesh.morphTargetDictionary={};mesh.morphTargetInfluences=[];
  const garment=file.replace(/^clothing_/,'').replace(/\.glb$/,''),layer=file==='base_body.glb'?0:layers[garment];
  const mask=garments.filter(id=>layers[id]>layer).reduce((bits,id)=>bits|zones[id],0);
  const zone=geometry.getAttribute('_cczone');if(zone&&mask){const indices:number[]=[];const index=geometry.index;for(let i=0;i<(index?.count??position.count);i+=3){const a=index?.getX(i)??i,b=index?.getX(i+1)??i+1,c=index?.getX(i+2)??i+2;if((zone.getX(a)&mask)&&(zone.getX(b)&mask)&&(zone.getX(c)&mask))continue;indices.push(a,b,c);}geometry.setIndex(indices);geometry.clearGroups();}
  for(const name of Object.keys(geometry.attributes))if(name.startsWith('_'))geometry.deleteAttribute(name);
  geometry.deleteAttribute('normal');geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();mesh.geometry=geometry;
  const materials=(Array.isArray(mesh.material)?mesh.material:[mesh.material]).map(original=>{
   const material=original.clone() as MeshStandardMaterial,tint=material.userData.tint;let color:string|undefined;
   if(material.name==='Skin')color=recipe.skin;else if(/^(Hair_|Eyebrow)/.test(material.name))color=recipe.hairColor;else if(material.name==='Iris')color=recipe.eyeColor;
   else if(file.startsWith('clothing_'))color=garment===recipe.outerwear?recipe.outerwearColor:garment===recipe.top?recipe.topColor:garment===recipe.bottom?recipe.bottomColor:recipe.shoeColor;
   if(color){material.color.copy(new Color(color)).multiplyScalar(typeof tint?.gain==='number'?tint.gain:1);material.color.r=Math.min(1,material.color.r);material.color.g=Math.min(1,material.color.g);material.color.b=Math.min(1,material.color.b);}
   material.userData={};material.metalness=0;if(material.name==='Skin')material.roughness=.62;return material;
  });mesh.material=Array.isArray(mesh.material)?materials:materials[0];mesh.userData={};
 };
 root.traverse(node=>{if((node as Mesh).isMesh)prepare(node as Mesh,'base_body.glb');});
 // Rest-joint deltas follow the same morph as the geometry, before rebinding.
 for(const bone of bones.values()){const original=joints.bones[bone.name];if(!original)continue;const target=new Vector3(...original as [number,number,number]);for(const [name,weight] of Object.entries(weights)){const delta=joints.morphs[name]?.[bone.name];if(delta)target.addScaledVector(new Vector3(...delta as [number,number,number]),weight);}bone.parent?.worldToLocal(target);bone.position.copy(target);bone.updateMatrixWorld(true);}
 root.updateMatrixWorld(true);let skeleton:Skeleton|undefined;root.traverse(node=>{if((node as SkinnedMesh).isSkinnedMesh&&!skeleton)skeleton=(node as SkinnedMesh).skeleton;});if(!skeleton)throw Error('Falta el esqueleto humano.');
 // SkeletonUtils clones bones but can share the inverse-array with the source.
 skeleton=new Skeleton(skeleton.bones,skeleton.boneInverses.map(matrix=>matrix.clone()));skeleton.calculateInverses();
 root.traverse(node=>{if((node as SkinnedMesh).isSkinnedMesh)(node as SkinnedMesh).bind(skeleton!,node.matrixWorld.clone());});
 for(const file of humanFiles(recipe).slice(1)){const source=models.get(file);if(!source)throw Error('Falta una prenda o peinado.');source.scene.updateMatrixWorld(true);source.scene.traverse(node=>{if(!(node as Mesh).isMesh)return;const mesh=(node as Mesh).clone() as Mesh;prepare(mesh,file);node.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale);root.add(mesh);mesh.updateMatrixWorld(true);if((mesh as SkinnedMesh).isSkinnedMesh){const sourceSkin=node as SkinnedMesh;if(sourceSkin.skeleton.bones.some((bone,index)=>bone.name!==skeleton!.bones[index]?.name))throw Error('Esqueleto de prenda incompatible.');(mesh as SkinnedMesh).bind(skeleton!,mesh.matrixWorld.clone());}});}
 const landmarks=recipe.glasses||recipe.earrings||recipe.headphones?humanHeadLandmarks(root):null;
 // One skin for body, eyes, hair and clothing; keep separate material groups.
 const pieces:SkinnedMesh[]=[];root.traverse(node=>{if((node as SkinnedMesh).isSkinnedMesh)pieces.push(node as SkinnedMesh);});
 const compactPiece=(mesh:SkinnedMesh)=>{
  if(Array.isArray(mesh.material))throw Error('Material humano incompatible.');
  const geometry=mesh.geometry.clone();geometry.applyMatrix4(mesh.matrixWorld);
  if(withVisemes&&mesh.material.name==='Skin'){
   const transform=new Matrix3().setFromMatrix4(mesh.matrixWorld);
   for(const target of addHumanVisemes(geometry))target.applyMatrix3(transform);
  }
  for(const key of ['position','normal','uv','skinIndex','skinWeight']){const attribute=geometry.getAttribute(key);if(!attribute)throw Error('Atributos humanos incompletos.');const data=key==='skinIndex'?new Uint16Array(attribute.count*attribute.itemSize):new Float32Array(attribute.count*attribute.itemSize);for(let i=0;i<attribute.count;i++)for(let c=0;c<attribute.itemSize;c++)data[i*attribute.itemSize+c]=attribute.getComponent(i,c);geometry.setAttribute(key,new BufferAttribute(data,attribute.itemSize));}
  if(geometry.morphAttributes.position?.length)return geometry;
  const compact=mergeVertices(geometry,1e-6);geometry.dispose();return compact;
 };
 const skin=withVisemes?pieces.find(mesh=>!Array.isArray(mesh.material)&&mesh.material.name==='Skin'):undefined;
 const staticPieces=pieces.filter(mesh=>mesh!==skin);
 const geometries=staticPieces.map(compactPiece);
 const combined=mergeGeometries(geometries,true);geometries.forEach(geometry=>geometry.dispose());if(!combined)throw Error('No se pudieron unir las piezas humanas.');
 const body=new SkinnedMesh(combined,staticPieces.map(mesh=>mesh.material as MeshStandardMaterial));
 body.name='Body';root.add(body);body.bind(skeleton,body.matrixWorld.clone());
 if(skin){
  const face=new SkinnedMesh(compactPiece(skin),skin.material);
  face.name='Skin';root.add(face);face.bind(skeleton,face.matrixWorld.clone());
 }
 for(const piece of pieces){piece.geometry.dispose();piece.removeFromParent();}
 // Lower the arms in world space; preserve the bind pose and all fingers.
 for(const [name,angle] of [['upperarm_l',-.32],['upperarm_r',.32]] as const){const bone=bones.get(name);if(!bone)continue;const world=bone.getWorldQuaternion(new Quaternion()).premultiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),angle)),parent=bone.parent!.getWorldQuaternion(new Quaternion()).invert();bone.quaternion.copy(parent.multiply(world));bone.updateMatrixWorld(true);}
 if(landmarks){const head=bones.get('head');if(!head)throw Error('Falta la articulación de la cabeza.');addHumanAccessories(root,head,landmarks,recipe);}
 root.traverse(node=>{node.userData={};});root.updateMatrixWorld(true);const box=new Box3().setFromObject(root),size=box.getSize(new Vector3()),center=box.getCenter(new Vector3());if(!Number.isFinite(size.y)||size.y<.5||size.y>3)throw Error('Proporciones humanas no válidas.');const normalized=new Group();normalized.name='MentorIA_Humano';normalized.add(root);root.position.sub(new Vector3(center.x,box.min.y,center.z));normalized.scale.setScalar(1.75/size.y);normalized.updateMatrixWorld(true);return normalized;
}
