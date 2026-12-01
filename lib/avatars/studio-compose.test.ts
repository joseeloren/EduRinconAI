import {beforeAll,expect,it} from 'vitest';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Box3,SkinnedMesh,Vector3} from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {studioModels,studioHairstyles,studioHairMaterials,initialStudioRecipe,studioRecipeSchema,studioCredits} from './studio-catalogue';
import {composeStudioAvatar,disposeStudioAvatar} from './studio-compose';
import {createBodyMotion} from './body-motion';
import {compactAvatar} from './compact';
import {validateAvatar} from './validate';
const models=new Map<string,GLTF>();
beforeAll(async()=>{
 for(const entry of studioModels){const buffer=fs.readFileSync('public/character-studio/mentoria/'+entry.file);expect(createHash('sha256').update(buffer).digest('hex')).toBe(entry.sha256);models.set(entry.id,await new GLTFLoader().parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),''));}
});
it('no mezcla familias ni acepta rutas o colores arbitrarios',()=>{
 const recipe=initialStudioRecipe();expect(studioRecipeSchema.safeParse({...recipe,head:initialStudioRecipe('female').head}).success).toBe(false);expect(studioRecipeSchema.safeParse({...recipe,body:'../../file'}).success).toBe(false);expect(studioRecipeSchema.safeParse({...recipe,hair:'url(remote)'}).success).toBe(false);
});
it('cada peinado responde al color incluso con nombres de material diferentes',()=>{
 for(const entry of studioModels){const root=composeStudioAvatar(models,{...initialStudioRecipe(entry.family as 'male'|'female'),head:entry.id,hairstyle:undefined,hair:'#113355'});let matched=0;const head=root.children[0].children.find(node=>node.name.endsWith('_Head'))!;head.traverse(node=>{const mesh=node as SkinnedMesh;if(!mesh.isSkinnedMesh)return;for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])if(studioHairMaterials[entry.id].includes(material.name)){expect((material as any).color.getHexString()).toBe('113355');matched++;}});if(studioHairMaterials[entry.id].length)expect(matched,entry.id).toBeGreaterThan(0);disposeStudioAvatar(root);}
});
it('recupera borradores anteriores sin modificar su acabado ni unir familias',()=>{
 const {hairstyle,face,finish,trousers,shoes,...legacy}=initialStudioRecipe();const parsed=studioRecipeSchema.parse(legacy);expect(parsed.hairstyle).toBeUndefined();expect(parsed.face).toBe('original');expect(parsed.finish).toBe('original');expect(studioRecipeSchema.safeParse({...initialStudioRecipe(),hairstyle:initialStudioRecipe('female').head}).success).toBe(false);
});
it('separa el pelo del rostro y mantiene los colores y normales finitos',()=>{
 for(const family of ['male','female'] as const){const recipe=initialStudioRecipe(family);for(const face of ['slim','wide'] as const){const root=composeStudioAvatar(models,{...recipe,face,hair:'#123456',trousers:'#345678',shoes:'#56789a'});expect(root.getObjectByName('MentorIA_Hair')).toBeTruthy();root.traverse(node=>{const mesh=node as SkinnedMesh;if(!mesh.isSkinnedMesh)return;const normal=mesh.geometry.getAttribute('normal');expect([...normal.array].every(Number.isFinite)).toBe(true);});disposeStudioAvatar(root);}const bald=composeStudioAvatar(models,{...recipe,hairstyle:'none'});expect(bald.getObjectByName('MentorIA_Hair')).toBeUndefined();disposeStudioAvatar(bald);}
});
it('combina todos los peinados con cada rostro compatible sin duplicar el pelo original',()=>{
 for(const head of studioModels)for(const hair of studioHairstyles.filter(entry=>entry.family===head.family)){
  const recipe={...initialStudioRecipe(head.family as 'male'|'female'),head:head.id,hairstyle:hair.id},root=composeStudioAvatar(models,recipe);let hairs=0,headHair=0;
  root.getObjectByName('MentorIA_Hair')!.traverse(node=>{if((node as SkinnedMesh).isSkinnedMesh)hairs++;});
  const face=root.children[0].children.find(node=>node.name.endsWith('_Head'))!;face.traverse(node=>{const mesh=node as SkinnedMesh;if(!mesh.isSkinnedMesh)return;for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])if(studioHairMaterials[head.id].includes(material.name)&&!/eyebrow|moustache/i.test(material.name))headHair++;});
  expect(hairs).toBeGreaterThan(0);expect(headHair).toBe(0);const box=new Box3().setFromObject(root);expect(box.getSize(new Vector3()).y).toBeCloseTo(1.75,2);disposeStudioAvatar(root);
 }
},30000);
for(const family of ['male','female'] as const)it('combina todas las piezas '+family+' con esqueleto común, materiales propios y gestos',()=>{
 const entries=studioModels.filter(entry=>entry.family===family),original=models.get(entries[0].id)!;const before=new Box3().setFromObject(original.scene).getSize(new Vector3());
 for(let index=0;index<entries.length;index++){
  const recipe={...initialStudioRecipe(family),head:entries[index].id,body:entries[(index+1)%entries.length].id,legs:entries[(index+2)%entries.length].id,feet:entries[(index+3)%entries.length].id};
  const result=composeStudioAvatar(models,recipe),size=new Box3().setFromObject(result).getSize(new Vector3());expect(size.y).toBeCloseTo(1.75,2);expect(size.x).toBeLessThan(1.5);let count=0;result.traverse(node=>{if((node as SkinnedMesh).isSkinnedMesh){count++;for(const bone of (node as SkinnedMesh).skeleton.bones)expect(result.getObjectById(bone.id)).toBe(bone);}});expect(count).toBeGreaterThan(3);const motion=createBodyMotion(result);expect(motion.jointCount).toBe(6);motion.apply(2,1,true);motion.restore();expect(studioCredits(recipe).provenance).toContain('https://poly.pizza/');disposeStudioAvatar(result);
 }
 expect(new Box3().setFromObject(original.scene).getSize(new Vector3()).toArray()).toEqual(before.toArray());
});
it('exporta y reabre una combinación real compatible con el validador privado',async()=>{
 class Reader {result:unknown;onloadend?:()=>void;readAsArrayBuffer(blob:Blob){void blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}}
 const previous=globalThis.FileReader;Object.assign(globalThis,{FileReader:Reader});
 try{
  for(const family of ['male','female'] as const)for(const [index,entry] of studioModels.filter(model=>model.family===family).entries()){const entries=studioModels.filter(model=>model.family===family),root=composeStudioAvatar(models,{...initialStudioRecipe(family),head:entry.id,body:entries[(index+1)%entries.length].id,legs:entries[(index+2)%entries.length].id,feet:entries[(index+3)%entries.length].id,glasses:true,glassesStyle:'square',earrings:true,headphones:true});const exported=await new GLTFExporter().parseAsync(root,{binary:true});expect(exported).toBeInstanceOf(ArrayBuffer);const bytes=Buffer.from(compactAvatar(new Uint8Array(exported as ArrayBuffer)));const document=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));for(const [key,limit] of Object.entries({nodes:512,meshes:64,materials:32,skins:8,accessors:2048,bufferViews:2048}))expect(document[key]?.length??0,entry.id+' '+key).toBeLessThanOrEqual(limit);const checked=await validateAvatar(bytes,'modular.glb');expect(checked.metadata.triangles).toBeGreaterThan(100);const loaded=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');expect(createBodyMotion(loaded.scene).jointCount).toBe(6);for(const name of ['MentorIA_Gafas','MentorIA_Pendientes','MentorIA_Auriculares'])expect(loaded.scene.getObjectByName(name)?.parent?.name).toBe('Head');disposeStudioAvatar(root);disposeStudioAvatar(loaded.scene);}
 }finally{Object.assign(globalThis,{FileReader:previous});}
});
