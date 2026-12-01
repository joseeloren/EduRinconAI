import {it,expect} from 'vitest';
import sharp from 'sharp';
import {avatarFixture,vrmFixture,sizedAvatarFixture} from '@/scripts/avatars/fixtures.mjs';
import {validateAvatar} from './validate';
function fixture(change:(doc:any)=>void,image?:Buffer){const b=vrmFixture(),source=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));return avatarFixture((d:any)=>{d.nodes=source.nodes;d.scenes=source.scenes;d.extensions=source.extensions;d.extensionsUsed=source.extensionsUsed;change(d);},image);}
it('acepta 64 texturas y 4096 píxeles por dimensión en VRM; conserva límites GLB y rechaza excesos',async()=>{
 const png=await sharp({create:{width:4096,height:1,channels:3,background:'blue'}}).png().toBuffer();
 const bytes=fixture(d=>{d.images=Array.from({length:64},()=>({mimeType:'image/png',bufferView:1}));d.textures=d.images.map((_:unknown,i:number)=>({source:i}));},png);
 expect((await validateAvatar(bytes,'expanded.vrm')).metadata.texturePixels).toBe(64*4096);
 await expect(validateAvatar(fixture(d=>{d.images=Array.from({length:65},()=>({mimeType:'image/png',bufferView:1}));},png),'excess.vrm')).rejects.toThrow('65 imágenes de textura; el máximo es 64');
 await expect(validateAvatar(avatarFixture(()=>{},png),'unchanged.glb')).rejects.toThrow('2048');
});
it('admite 300.000 triángulos y morphs mayores sin cambiar el original',async()=>{
 const bytes=sizedAvatarFixture(fixture(d=>{d.bufferViews=Array.from({length:4},(_,i)=>({buffer:0,byteOffset:i*10800000,byteLength:10800000}));d.accessors=Array.from({length:4},(_,i)=>({bufferView:i,componentType:5126,count:900000,type:'VEC3'}));d.meshes[0].primitives[0].targets=[{POSITION:1},{POSITION:2},{POSITION:3}];}),48*1024*1024);
 const result=await validateAvatar(bytes,'dense.vrm');expect(result.metadata).toMatchObject({triangles:300000,morphVertices:2700000});
});
it('admite física de pelo habitual y sigue bloqueando exceso y referencias externas',async()=>{
 const physics=fixture(d=>{d.extensions.VRMC_springBone={springs:Array.from({length:22},()=>({joints:[{node:3}]})),colliders:[],colliderGroups:[]};});expect((await validateAvatar(physics,'hair.vrm')).metadata.format).toBe('vrm');
 await expect(validateAvatar(fixture(d=>{d.extensions.VRMC_springBone={springs:Array.from({length:65},()=>({joints:[]}))};}),'over.vrm')).rejects.toThrow('física');
 await expect(validateAvatar(fixture(d=>{d.buffers[0].uri='https://invalid.example/model';}),'external.vrm')).rejects.toThrow('externos');
});
