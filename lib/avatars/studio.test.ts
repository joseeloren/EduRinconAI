import {createHash} from 'node:crypto';
import {describe,it,expect} from 'vitest';
import {avatarFixture,vrmFixture,sizedAvatarFixture} from '@/scripts/avatars/fixtures.mjs';
import {compactAvatar} from './compact';
import {studioExport} from './studio-message';
import {legacyCandidate} from './legacy-optimize';
import {validateAvatar} from './validate';
import {studioFile} from './studio-files';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
describe('CharacterStudio y migración privada',()=>{
 it('el puente admite un VRM exportado de más de 10 MiB, sin ampliar el límite GLB',()=>{
  const base=vrmFixture(),doc=JSON.parse(base.toString('utf8',20,20+base.readUInt32LE(12)));
  const bytes=sizedAvatarFixture(avatarFixture(d=>{d.nodes=doc.nodes;d.scenes=doc.scenes;d.extensions=doc.extensions;d.extensionsUsed=doc.extensionsUsed;d.bufferViews=Array.from({length:4},(_,i)=>({buffer:0,byteOffset:i*3600000,byteLength:3600000}));d.accessors=Array.from({length:4},(_,i)=>({bufferView:i,componentType:5126,count:300000,type:'VEC3'}));d.meshes[0].primitives[0].targets=[{POSITION:1},{POSITION:2},{POSITION:3}];}),15*1024*1024);
  const source={} as Window,origin='http://localhost',buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),event={origin,source,data:{type:'AVATAR_DOWNLOADED',buffer,filename:'large.vrm'}} as MessageEvent;
  expect(studioExport(event,source,origin)!.size).toBeGreaterThan(10*1024*1024);expect(studioExport({...event,data:{...event.data,filename:'large.glb'}} as MessageEvent,source,origin)).toBeNull();
 });
 it('compacta extras grandes sin cambiar el original y revalida la copia',async()=>{const bytes=avatarFixture(d=>{d.extras={editor:'x'.repeat(1200000)};});const hash=Buffer.from(bytes);const candidate=compactAvatar(bytes);expect(candidate.length).toBeLessThan(10000);expect(bytes.equals(hash)).toBe(true);expect((await validateAvatar(Buffer.from(candidate),'local.glb')).metadata.triangles).toBe(1);});
 it('conserva VRM y prepara su copia autocontenida',async()=>{const original=vrmFixture();const result=await legacyCandidate(original,'local.vrm');expect(result.originalSha256).toBe(createHash('sha256').update(original).digest('hex'));expect(result.metadata.format).toBe('vrm');expect(result.candidate.length).toBeLessThan(10000);});
 it('rechaza referencias externas y contenedores falsos antes de compactar',()=>{expect(()=>compactAvatar(avatarFixture(d=>{d.buffers[0].uri='https://evil.invalid/file';}))).toThrow();expect(()=>compactAvatar(Buffer.from('fake'))).toThrow();});
 it('elimina solo los UV secundarios inválidos que no usa un material',async()=>{const bytes=avatarFixture(d=>{d.accessors.push({...d.accessors[0],count:1});d.meshes[0].primitives[0].attributes.TEXCOORD_1=d.accessors.length-1;});expect((await validateAvatar(Buffer.from(compactAvatar(bytes)),'fixed.glb')).metadata.triangles).toBe(1);const used=avatarFixture(d=>{d.materials=[{normalTexture:{index:0,texCoord:1}}];d.accessors.push({...d.accessors[0],count:1});d.meshes[0].primitives[0].attributes.TEXCOORD_1=d.accessors.length-1;});await expect(validateAvatar(Buffer.from(compactAvatar(used)),'invalid.glb')).rejects.toThrow();});
 it('acepta únicamente una exportación binaria del iframe abierto y del mismo origen',()=>{const source={} as Window,origin='http://localhost:3301',bytes=avatarFixture();const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length);const event={origin,source,data:{type:'AVATAR_DOWNLOADED',buffer,filename:'nuevo.glb'}} as MessageEvent;expect(studioExport(event,source,origin)?.name).toBe('nuevo.glb');expect(studioExport({...event,origin:'https://evil.invalid'} as MessageEvent,source,origin)).toBeNull();expect(studioExport({...event,source:{} as Window} as MessageEvent,source,origin)).toBeNull();expect(studioExport(event,null,origin)).toBeNull();expect(studioExport({...event,data:{type:'AVATAR_DOWNLOADED',buffer:'https://evil.invalid/x',filename:'nuevo.glb'}} as MessageEvent,source,origin)).toBeNull();});
 it('sirve solo archivos del editor bajo su raíz real',async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'studio-path-'));try{await fs.writeFile(path.join(root,'test.js'),'synthetic');expect((await studioFile(['test.js'],root))?.size).toBe(9);for(const parts of [['..','file'],['C:','file'],['bad\\file'],['.'],['missing']])expect(await studioFile(parts,root)).toBeNull();}finally{await fs.rm(root,{recursive:true});}});
});
