import {AnimationMixer,Box3,BoxGeometry,Group,Mesh,MeshStandardMaterial,Skeleton,SkinnedMesh,TorusGeometry,Vector3,type Bone} from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {studioRecipeSchema,studioHairMaterials,type StudioRecipe} from './studio-catalogue';

export function composeStudioAvatar(models:Map<string,GLTF>,input:StudioRecipe){
 const recipe=studioRecipeSchema.parse(input),base=models.get(recipe.head);if(!base)throw Error('Falta el cuerpo base.');
 const scene=clone(base.scene) as Group,bones=new Map<string,Bone>(),sharedSkeletons=new Map<string,Skeleton>();scene.traverse(node=>{if((node as Bone).isBone)bones.set(node.name,node as Bone);});
 // Start from the rig, not unselected accessories bundled with the chosen face.
 // The adventure template also contains a multi-material backpack outside its four slots.
 const originalMeshes:Mesh[]=[];scene.traverse(node=>{if((node as Mesh).isMesh)originalMeshes.push(node as Mesh);});for(const mesh of originalMeshes)mesh.removeFromParent();
 const parts:[('head'|'body'|'legs'|'feet'|'hairstyle'),string][]=[['head','Head'],['body','Body'],['legs','Legs'],['feet','Feet']];
 if(recipe.hairstyle&&recipe.hairstyle!=='none')parts.push(['hairstyle','Head']);
 for(const [key,suffix] of parts){
  const id=recipe[key]!,source=models.get(id);if(!source)throw Error('Falta una pieza.');
  let selected:Group|Mesh|undefined;source.scene.traverse(node=>{if(node.name.endsWith('_'+suffix)||(suffix==='Legs'&&node.name.endsWith('_Pants')))selected=node as Group|Mesh;});
  if(!selected)throw Error('Pieza incompatible.');
  const removed:Group[]=[];if(key!=='hairstyle')scene.traverse(node=>{if(node.name.endsWith('_'+suffix))removed.push(node as Group);});for(const node of removed)node.removeFromParent();
  const part=selected.clone(true),skeletons=new Map<Skeleton,Skeleton>();
  if(suffix==='Legs'&&part.name.endsWith('_Pants'))part.name=part.name.replace(/_Pants$/,'_Legs');
  if(key==='hairstyle')part.name='MentorIA_Hair';
  const discarded:Mesh[]=[];
  part.traverse(node=>{
   if(!(node as Mesh).isMesh)return;
   const mesh=node as Mesh;mesh.geometry=mesh.geometry.clone();
   const originalMaterials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
   if(key==='head'&&recipe.hairstyle!==undefined||key==='hairstyle'){
    const isHair=(name:string)=>studioHairMaterials[id]?.includes(name)&&!/eyebrow|moustache/i.test(name);
    const keep=(name:string)=>key==='hairstyle'?isHair(name):!isHair(name);
    if(originalMaterials.length===1&&!keep(originalMaterials[0].name)){discarded.push(mesh);return;}
    if(originalMaterials.length>1){const indices:number[]=[];const groups=mesh.geometry.groups.map(group=>({...group}));mesh.geometry.clearGroups();for(const group of groups){if(!keep(originalMaterials[group.materialIndex??0].name))continue;const start=indices.length;for(let offset=group.start;offset<group.start+group.count;offset++)indices.push(mesh.geometry.index?.getX(offset)??offset);mesh.geometry.addGroup(start,indices.length-start,group.materialIndex);}mesh.geometry.setIndex(indices);if(!indices.length){discarded.push(mesh);return;}}
   }
   if((key==='head'||key==='hairstyle')&&recipe.face!=='original'){const positions=mesh.geometry.getAttribute('position'),width=recipe.face==='slim'?.94:1.06;for(let i=0;i<positions.count;i++)positions.setX(i,positions.getX(i)*width);positions.needsUpdate=true;}
   if(recipe.finish==='soft'&&(key==='head'||key==='hairstyle')){mesh.geometry.deleteAttribute('normal');const previous=mesh.geometry;mesh.geometry=mergeVertices(previous,1e-5);previous.dispose();mesh.geometry.computeVertexNormals();}
   const materials=(Array.isArray(mesh.material)?mesh.material:[mesh.material]).map(material=>{
    const copy=material.clone() as MeshStandardMaterial;copy.userData={};
    if(/skin/i.test(copy.name))copy.color?.set(recipe.skin);
    else if((key==='head'||key==='hairstyle')&&studioHairMaterials[id]?.includes(copy.name))copy.color?.set(recipe.hair);
    else if(key==='body'&&!/eye|teeth/i.test(copy.name)){
     // Preserve shirt, tie, zip and safety accents instead of painting the whole garment.
     if(recipe.finish==='original'||!/white|tie|gold|vest|yellow/i.test(copy.name))copy.color?.set(recipe.shirt);
    }
    else if(key==='legs'&&recipe.trousers)copy.color?.set(recipe.trousers);
    else if(key==='feet'&&recipe.shoes&&!/white|grey/i.test(copy.name))copy.color?.set(recipe.shoes);
    copy.metalness=0;copy.roughness=recipe.finish==='soft'?(/eye/i.test(copy.name)?.25:/skin/i.test(copy.name)?.62:.9):.85;return copy;
   });mesh.material=Array.isArray(mesh.material)?materials:materials[0];mesh.userData={};
   if((mesh as SkinnedMesh).isSkinnedMesh){const skin=mesh as SkinnedMesh,sourceSkeleton=skin.skeleton;let skeleton=skeletons.get(sourceSkeleton);if(!skeleton){const mapped=sourceSkeleton.bones.map(bone=>{const target=bones.get(bone.name);if(!target)throw Error('Esqueleto incompatible.');return target;});const signature=JSON.stringify([mapped.map(bone=>bone.name),sourceSkeleton.boneInverses.map(matrix=>matrix.elements)]);skeleton=sharedSkeletons.get(signature);if(!skeleton){skeleton=new Skeleton(mapped,sourceSkeleton.boneInverses.map(matrix=>matrix.clone()));sharedSkeletons.set(signature,skeleton);}skeletons.set(sourceSkeleton,skeleton);}skin.bind(skeleton,skin.bindMatrix.clone());}
  });
  for(const mesh of discarded){mesh.geometry.dispose();mesh.removeFromParent();}
  if(!(part as SkinnedMesh).isSkinnedMesh){
   const pieces:SkinnedMesh[]=[];part.traverse(node=>{if((node as SkinnedMesh).isSkinnedMesh)pieces.push(node as SkinnedMesh);});
   if(pieces.length>1){
    if(pieces.some(piece=>Array.isArray(piece.material)||!piece.matrix.equals(pieces[0].matrix)))throw Error('Subpiezas incompatibles.');
    const geometry=mergeGeometries(pieces.map(piece=>piece.geometry),true);if(!geometry)throw Error('No se pudieron unir las piezas.');
    const combined=new SkinnedMesh(geometry,pieces.map(piece=>piece.material as MeshStandardMaterial));combined.name=part.name+'_Mesh';combined.bind(pieces[0].skeleton,pieces[0].bindMatrix.clone());
    for(const piece of pieces){piece.geometry.dispose();piece.removeFromParent();}part.add(combined);
   }
  }
  scene.add(part);
 }
 scene.traverse(node=>{node.userData={};});scene.updateMatrixWorld(true);
 const idle=base.animations.find(clip=>/\|Idle_Neutral$/.test(clip.name))??base.animations.find(clip=>/\|Idle$/.test(clip.name));
 if(idle){const mixer=new AnimationMixer(scene);mixer.clipAction(idle).play();mixer.update(.3);const pose=[...bones.values()].map(bone=>({bone,position:bone.position.clone(),quaternion:bone.quaternion.clone(),scale:bone.scale.clone()}));mixer.stopAllAction();mixer.uncacheRoot(scene);for(const item of pose){item.bone.position.copy(item.position);item.bone.quaternion.copy(item.quaternion);item.bone.scale.copy(item.scale);}}
 scene.updateMatrixWorld(true);
 if(recipe.glasses||recipe.earrings||recipe.headphones){
  const head=bones.get('Head');let headPart:Group|undefined;scene.traverse(node=>{if(node.name.endsWith('_Head'))headPart=node as Group;});
  if(!head||!headPart)throw Error('Accesorio incompatible.');
  const box=new Box3(),vertex=new Vector3();headPart.traverse(node=>{if(!(node as SkinnedMesh).isSkinnedMesh)return;const mesh=node as SkinnedMesh,materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];for(const group of mesh.geometry.groups){if(!/skin/i.test(materials[group.materialIndex??0]?.name??''))continue;for(let offset=group.start;offset<group.start+group.count;offset++){const index=mesh.geometry.index?.getX(offset)??offset;mesh.getVertexPosition(index,vertex);box.expandByPoint(vertex.applyMatrix4(mesh.matrixWorld));}}});
  if(box.isEmpty())box.setFromObject(headPart);
  const size=box.getSize(new Vector3()),center=box.getCenter(new Vector3()),accessory=new Group(),radius=size.y*.095;
  const material=()=>new MeshStandardMaterial({color:recipe.accessoryColor,roughness:.65});
  const mount=(group:Group)=>{scene.add(group);scene.updateMatrixWorld(true);head.attach(group);};
  if(recipe.glasses){accessory.name='MentorIA_Gafas';accessory.position.set(center.x,box.min.y+size.y*.60,box.max.z-size.z*.08);
   for(const side of [-1,1]){if(recipe.glassesStyle==='round'){const lens=new Mesh(new TorusGeometry(radius,radius*.12,6,16),material());lens.position.x=side*radius*1.2;accessory.add(lens);}else{for(const direction of [-1,1]){const horizontal=new Mesh(new BoxGeometry(radius*2,radius*.14,radius*.14),material());horizontal.position.set(side*radius*1.2,direction*radius*.8,0);accessory.add(horizontal);const vertical=new Mesh(new BoxGeometry(radius*.14,radius*1.6,radius*.14),material());vertical.position.set(side*radius*1.2+direction*radius,0,0);accessory.add(vertical);}}}
   accessory.add(new Mesh(new BoxGeometry(radius*.6,radius*.15,radius*.15),material()));mount(accessory);
  }
  if(recipe.earrings){const group=new Group();group.name='MentorIA_Pendientes';group.position.copy(center);for(const side of [-1,1]){const ring=new Mesh(new TorusGeometry(size.y*.07,size.y*.012,6,12),material());ring.position.set(side*size.x*.48,-size.y*.02,size.z*.05);group.add(ring);}mount(group);}
  if(recipe.headphones){const group=new Group();group.name='MentorIA_Auriculares';group.position.copy(center);for(const side of [-1,1]){const cup=new Mesh(new BoxGeometry(size.x*.15,size.y*.27,size.z*.5),material());cup.position.set(side*size.x*.52,size.y*.06,0);group.add(cup);}const band=new Mesh(new TorusGeometry(size.x*.53,size.x*.035,6,20,Math.PI),material());band.position.y=size.y*.06;band.scale.y=size.y/size.x*.85;group.add(band);mount(group);}
 }
 const box=new Box3().setFromObject(scene),size=box.getSize(new Vector3()),center=box.getCenter(new Vector3());
 if(!Number.isFinite(size.y)||size.y<=0)throw Error('Geometría no disponible.');
 const root=new Group();root.name='MentorIA_Modular';root.add(scene);scene.position.sub(new Vector3(center.x,box.min.y,center.z));root.scale.setScalar(1.75/size.y);root.scale.y*=recipe.height;root.updateMatrixWorld(true);
 return root;
}
export function disposeStudioAvatar(root:Group){root.traverse(node=>{if((node as Mesh).isMesh){const mesh=node as Mesh;mesh.geometry.dispose();for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])material.dispose();if((mesh as SkinnedMesh).isSkinnedMesh)(mesh as SkinnedMesh).skeleton.dispose();}});}
