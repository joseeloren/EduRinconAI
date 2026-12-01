import {beforeAll,expect,it} from 'vitest';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Box3,Mesh,SkinnedMesh,Vector3} from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {humanAssets,humanHair,humanFiles,humanRecipeSchema,initialHumanRecipe,type HumanRecipe} from './human-catalogue';
import {composeHuman} from './human-compose';
import {disposeStudioAvatar} from './studio-compose';
import {createBodyMotion} from './body-motion';
import {compactAvatar} from './compact';
import {validateAvatar} from './validate';
import {bindAvatarMouth} from '@/components/chat/avatar-lip-sync';
const models=new Map<string,GLTF>(),joints=JSON.parse(fs.readFileSync('public/character-studio/humans/base_body.joints.json','utf8'));
beforeAll(async()=>{for(const [file,entry] of Object.entries(humanAssets.files)){const bytes=fs.readFileSync('public/character-studio/humans/'+file);expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);if(!file.endsWith('.glb'))continue;const loader=new GLTFLoader();loader.register(()=>({name:'TEST_GEOMETRY_ONLY',loadTexture:()=>Promise.resolve(null as never)}));models.set(file,await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),''));}});
it('limita las recetas a prendas y rasgos compatibles, sin rutas ni valores fuera de rango',()=>{const recipe=initialHumanRecipe();expect(humanRecipeSchema.safeParse(recipe).success).toBe(true);for(const change of [{hair:'../../secret'},{top:'none'},{jaw:1},{skin:'url(x)'},{sex:'child'}])expect(humanRecipeSchema.safeParse({...recipe,...change}).success).toBe(false);});
it('crea otro cuerpo vestido con seis articulaciones, sin cambiar los originales ni conservar morphs pesados',()=>{
 const source=models.get('base_body.glb')!.scene.getObjectByName('Body') as SkinnedMesh,original=Array.from(source.geometry.getAttribute('position').array),inverses=source.skeleton.boneInverses.map(matrix=>matrix.toArray());
 for(const sex of ['male','female'] as const){const root=composeHuman(models,joints,{...initialHumanRecipe(),sex,nose:.5,jaw:-.5});expect(createBodyMotion(root).jointCount).toBe(6);const box=new Box3().setFromObject(root);expect(box.getSize(new Vector3()).y).toBeCloseTo(1.75,2);let meshes=0;root.traverse(node=>{if(!(node as Mesh).isMesh)return;meshes++;const mesh=node as SkinnedMesh;expect(Object.keys(mesh.geometry.morphAttributes)).toHaveLength(0);expect(Object.keys(mesh.geometry.attributes).some(name=>name.startsWith('_'))).toBe(false);expect(Array.from(mesh.geometry.getAttribute('position').array).every(Number.isFinite)).toBe(true);if(mesh.isSkinnedMesh)for(const bone of mesh.skeleton.bones)expect(root.getObjectById(bone.id)).toBe(bone);expect(mesh.geometry.groups.length).toBeGreaterThan(8);});expect(meshes).toBe(1);disposeStudioAvatar(root);}
 expect(Array.from(source.geometry.getAttribute('position').array)).toEqual(original);
 expect(source.skeleton.boneInverses.map(matrix=>matrix.toArray())).toEqual(inverses);
});
it('los rasgos faciales cambian geometría y el cambio de cuerpo desplaza articulaciones',()=>{
 const a=composeHuman(models,joints,initialHumanRecipe()),b=composeHuman(models,joints,{...initialHumanRecipe(),nose:.5,jaw:.5,sex:'female'});
 const pa=(a.getObjectByName('Body') as Mesh).geometry.getAttribute('position'),pb=(b.getObjectByName('Body') as Mesh).geometry.getAttribute('position');expect(Array.from(pa.array)).not.toEqual(Array.from(pb.array));expect(a.getObjectByName('head')!.position.toArray()).not.toEqual(b.getObjectByName('head')!.position.toArray());disposeStudioAvatar(a);disposeStudioAvatar(b);
});
it('exporta los 15 visemas y mueve la boca al abrir el GLB que admite el catálogo privado',async()=>{
 class Reader {result:unknown;onloadend?:()=>void;readAsArrayBuffer(blob:Blob){void blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}}
 const previous=globalThis.FileReader;
 Object.assign(globalThis,{FileReader:Reader});
 try{
  const root=composeHuman(models,joints,{...initialHumanRecipe(),sex:'female',lips:.5,jaw:-.5},true);
  const binary=await new GLTFExporter().parseAsync(root,{binary:true}) as ArrayBuffer;
  const bytes=Buffer.from(compactAvatar(new Uint8Array(binary),true));
  expect((await validateAvatar(bytes,'visemas.glb')).metadata.morphVertices).toBe(14517*15);
  const reopened=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const skin=reopened.scene.getObjectByName('Skin') as SkinnedMesh;
  expect(Object.keys(skin.morphTargetDictionary??{})).toHaveLength(15);
  const mouth=bindAvatarMouth(reopened.scene,false)!;
  const index=skin.morphTargetDictionary!.viseme_aa;
  const deltas=skin.geometry.morphAttributes.position![index];
  const vertex=Array.from({length:deltas.count},(_,i)=>i).find(i=>Math.abs(deltas.getY(i))>.005)!;
  expect(vertex).toBeDefined();
  const rest=skin.getVertexPosition(vertex,new Vector3());
  mouth({viseme_aa:.65});
  expect(skin.getVertexPosition(vertex,new Vector3()).distanceTo(rest)).toBeGreaterThan(.003);
  mouth(null);
  expect(skin.getVertexPosition(vertex,new Vector3()).distanceTo(rest)).toBe(0);
  disposeStudioAvatar(root);
  disposeStudioAvatar(reopened.scene);
 }finally{Object.assign(globalThis,{FileReader:previous});}
});
it('exporta y reabre ambos cuerpos y los ocho peinados con los límites privados actuales (geometría sin texturas en Node)',async()=>{
 class Reader {result:unknown;onloadend?:()=>void;readAsArrayBuffer(blob:Blob){void blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}}
 const previous=globalThis.FileReader;Object.assign(globalThis,{FileReader:Reader});
 try{for(const sex of ['male','female'] as const)for(const [index,[hair]] of humanHair.entries()){
  const recipe={...initialHumanRecipe(),sex,hair,top:(['shirt','hoodie','tshirt'] as const)[index%3],bottom:index%2?'shorts' as const:'jeans' as const,footwear:index%2?'boots' as const:'shoes' as const,jaw:index%2?.5:-.5},root=composeHuman(models,joints,recipe),buffer=await new GLTFExporter().parseAsync(root,{binary:true}),bytes=Buffer.from(compactAvatar(new Uint8Array(buffer as ArrayBuffer))),checked=await validateAvatar(bytes,'human.glb');expect(checked.metadata.triangles).toBeGreaterThan(15000);expect(checked.metadata.triangles).toBeLessThan(100000);expect(checked.metadata.morphVertices).toBe(0);const reopened=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');expect(createBodyMotion(reopened.scene).jointCount).toBe(6);disposeStudioAvatar(root);disposeStudioAvatar(reopened.scene);
 }}finally{Object.assign(globalThis,{FileReader:previous});}
},30000);
it('los borradores antiguos mantienen el aspecto sin accesorios y rechaza opciones manipuladas',()=>{
 const {glasses,glassesStyle,glassesColor,earrings,earringsColor,headphones,headphonesColor,...old}=initialHumanRecipe();
 expect(humanRecipeSchema.parse(old)).toMatchObject({glasses:false,earrings:false,headphones:false,glassesStyle:'round'});
 for(const patch of [{glasses:'true'},{glassesStyle:'remote'},{headphonesColor:'url(x)'},{earringsColor:'../../file'}])expect(humanRecipeSchema.safeParse({...old,...patch}).success).toBe(false);
});
it('exporta accesorios en ambos cuerpos, todas las cabelleras y dos gafas; siguen la cabeza y respetan los límites',async()=>{
 class Reader {result:unknown;onloadend?:()=>void;readAsArrayBuffer(blob:Blob){void blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}}
 const previous=globalThis.FileReader;Object.assign(globalThis,{FileReader:Reader});
 try{for(const sex of ['male','female'] as const)for(const glassesStyle of ['round','square'] as const)for(const hair of ['none',...humanHair.map(row=>row[0])] as const){
  const root=composeHuman(models,joints,{...initialHumanRecipe(),sex,hair,glassesStyle,glasses:true,earrings:true,headphones:true,eyes:.5,jaw:-.5});
  for(const name of ['Glasses','Earrings','Headphones']){const group=root.getObjectByName('MentorIA_Human_'+name)!;expect(group.parent?.name).toBe('head');const local=group.position.clone(),before=group.getWorldPosition(new Vector3()),motion=createBodyMotion(root);motion.apply(3,1,true);root.updateMatrixWorld(true);expect(group.position.distanceTo(local)).toBe(0);expect(group.getWorldPosition(new Vector3()).distanceTo(before)).toBeGreaterThan(.00001);motion.restore();}
  const buffer=await new GLTFExporter().parseAsync(root,{binary:true}),bytes=Buffer.from(compactAvatar(new Uint8Array(buffer as ArrayBuffer))),checked=await validateAvatar(bytes,'accesorios-humanos.glb');expect(checked.metadata.triangles).toBeLessThan(100000);expect(checked.metadata.draws).toBeLessThan(128);
  const reopened=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');for(const name of ['Glasses','Earrings','Headphones'])expect(reopened.scene.getObjectByName('MentorIA_Human_'+name)?.parent?.name).toBe('head');expect(createBodyMotion(reopened.scene).jointCount).toBe(6);disposeStudioAvatar(root);disposeStudioAvatar(reopened.scene);
 }}finally{Object.assign(globalThis,{FileReader:previous});}
},60000);
it('recupera borradores antiguos y rechaza capas incompatibles sin rutas nuevas',()=>{
 const {outerwear,outerwearColor,...old}=initialHumanRecipe();expect(humanRecipeSchema.parse(old).outerwear).toBe('none');
 for(const top of ['dress','hoodie'])expect(humanRecipeSchema.safeParse({...initialHumanRecipe(),top,outerwear:'jacket'}).success).toBe(false);
 const dress={...initialHumanRecipe(),top:'dress' as const};expect(humanFiles(dress)).toContain('clothing_dress.glb');expect(humanFiles(dress)).not.toContain('clothing_jeans.glb');
});
it('exporta las nuevas prendas y capas en ambos cuerpos dentro de los límites privados',async()=>{
 class Reader {result:unknown;onloadend?:()=>void;readAsArrayBuffer(blob:Blob){void blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}}
 const previous=globalThis.FileReader;Object.assign(globalThis,{FileReader:Reader});
 const outfits:Partial<HumanRecipe>[]=[{top:'dress'},{top:'shirt',bottom:'skirt'},{top:'tshirt',bottom:'jeans',outerwear:'jacket'},{top:'shirt',bottom:'skirt',outerwear:'trenchcoat'},{top:'shirt',bottom:'shorts',outerwear:'jacket'}];
 try{for(const sex of ['male','female'] as const)for(const outfit of outfits){const root=composeHuman(models,joints,{...initialHumanRecipe(),sex,...outfit}),buffer=await new GLTFExporter().parseAsync(root,{binary:true}),bytes=Buffer.from(compactAvatar(new Uint8Array(buffer as ArrayBuffer)));const checked=await validateAvatar(bytes,'vestuario.glb');expect(checked.metadata.triangles).toBeGreaterThan(15000);const reopened=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');expect(createBodyMotion(reopened.scene).jointCount).toBe(6);disposeStudioAvatar(root);disposeStudioAvatar(reopened.scene);}}finally{Object.assign(globalThis,{FileReader:previous});}
},30000);
