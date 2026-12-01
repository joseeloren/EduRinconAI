import {describe,it,expect} from 'vitest';
import sharp from 'sharp';
import {validateAvatar} from './validate';
import {avatarFixture,vrmFixture} from '@/scripts/avatars/fixtures.mjs';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {VRMLoaderPlugin} from '@pixiv/three-vrm';
describe('validación de modelos privados',()=>{
 it('identifica la cantidad que supera cada presupuesto en lugar de un error genérico',async()=>{
  for(const [key,count,label,max] of [['textures',18,'texturas',16],['images',19,'imágenes de textura',16],['materials',33,'materiales',32],['nodes',513,'nodos',512]] as const){const bytes=avatarFixture((d:any)=>{d[key]=Array.from({length:count},()=>({}));});await expect(validateAvatar(bytes,'limits.glb')).rejects.toThrow(`El modelo contiene ${count} ${label}; el máximo es ${max}.`);}
 });
 it('valida GLB autocontenido y registra su huella y recursos',async()=>{const result=await validateAvatar(avatarFixture(),'triangle.glb');expect(result.metadata.triangles).toBe(1);expect(result.metadata.texturePixels).toBe(0);expect(result.sha256).toHaveLength(64);});
 it('reabre el GLB con el cargador real sin WebGL ni red',async()=>{const bytes=avatarFixture();const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,'');expect(gltf.scene.children).toHaveLength(1);});
 it('valida y reabre un VRM 1 sintético con el runtime real',async()=>{const bytes=vrmFixture();expect((await validateAvatar(bytes,'fixture.vrm')).metadata.format).toBe('vrm');const loader=new GLTFLoader();loader.register(p=>new VRMLoaderPlugin(p));const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,'');expect(gltf.userData.vrm.humanoid.getRawBoneNode('head')).toBeTruthy();});
 for(const [label,change] of [
  ['referencias externas',(d:any)=>{d.buffers[0].uri='https://evil.invalid/model.bin';}],
  ['URI incrustada',(d:any)=>{d.extras={uri:'data:image/svg+xml,attack'};}],
  ['varios escenarios',(d:any)=>{d.scenes.push({nodes:[0]});}],
  ['restricción VRM circular',(d:any)=>{d.nodes[0].extensions={VRMC_node_constraint:{constraint:{rotation:{source:0}}}};}],
  ['física VRM excesiva',(d:any)=>{d.extensions={VRMC_springBone:{springs:Array.from({length:9},()=>({joints:[]}))}};}],
  ['matriz inválida',(d:any)=>{d.nodes[0].matrix=[1,2];}],
  ['Draco',(d:any)=>{d.extensionsUsed=['KHR_draco_mesh_compression'];}],
  ['ciclo',(d:any)=>{d.nodes[0].children=[0];}],
  ['instancias excesivas',(d:any)=>{d.nodes=Array.from({length:129},()=>({mesh:0}));}],
  ['vista fuera del binario',(d:any)=>{d.bufferViews[0].byteLength=10000;}],
  ['geometría expandida',(d:any)=>{d.accessors=Array.from({length:2048},()=>({...d.accessors[0],count:300000}));}],
  ['números infinitos',(d:any)=>{d.nodes[0].scale=[Infinity,1,1];}],
 ] as const)it('rechaza '+label,async()=>{await expect(validateAvatar(avatarFixture(change),'bad.glb')).rejects.toThrow();});
 it('comprueba bytes, extensión, versión, tamaño y VRM real',async()=>{await expect(validateAvatar(Buffer.from('fake'),'fake.glb')).rejects.toThrow();await expect(validateAvatar(avatarFixture(),'fake.vrm')).rejects.toThrow();await expect(validateAvatar(avatarFixture(),'fake.gltf')).rejects.toThrow();await expect(validateAvatar(Buffer.alloc(10*1024*1024+1),'big.glb')).rejects.toThrow();});
 it('rechaza texturas que exceden resolución y SVG disfrazado',async()=>{const big=await sharp({create:{width:2049,height:1,channels:3,background:'red'}}).png().toBuffer();await expect(validateAvatar(avatarFixture(()=>{},big),'big.glb')).rejects.toThrow();await expect(validateAvatar(avatarFixture(()=>{},Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')),'svg.glb')).rejects.toThrow();});
 it('acepta una textura local pequeña',async()=>{const png=await sharp({create:{width:2,height:2,channels:3,background:'blue'}}).png().toBuffer();expect((await validateAvatar(avatarFixture(()=>{},png),'ok.glb')).metadata.texturePixels).toBe(4);});
 it('admite 16 imágenes pequeñas sin ampliar el presupuesto total y rechaza 17',async()=>{const png=await sharp({create:{width:2,height:2,channels:3,background:'blue'}}).png().toBuffer();const fixture=(count:number)=>avatarFixture((doc:any)=>{doc.images=Array.from({length:count},()=>({mimeType:'image/png',bufferView:1}));},png);expect((await validateAvatar(fixture(16),'human.glb')).metadata.texturePixels).toBe(64);await expect(validateAvatar(fixture(17),'excess.glb')).rejects.toThrow();});
});
