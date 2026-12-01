import {describe,it,expect} from 'vitest';
import {decodeAccessor} from './accessor';
import {compactAvatar} from './compact';
import {validateAvatar} from './validate';
import {legacyCandidate} from './legacy-optimize';
import {vrmFixture} from '@/scripts/avatars/fixtures.mjs';
function sparseFixture(change:(d:any,b:Buffer)=>void=()=>{}){
 const base=vrmFixture(),length=base.readUInt32LE(12),doc=JSON.parse(base.toString('utf8',20,20+length)),bin=Buffer.alloc(68);base.subarray(28+length).copy(bin);
 bin.writeUInt32LE(0,36);bin.writeUInt32LE(2,40);[0.1,0.2,0.3,0.4,0.5,0.6].forEach((n,i)=>bin.writeFloatLE(n,44+i*4));
 // 68 bytes including two sparse VEC3 replacements.
 const binary=bin;
 doc.buffers[0].byteLength=68;doc.bufferViews.push({buffer:0,byteOffset:36,byteLength:8},{buffer:0,byteOffset:44,byteLength:24});
 doc.accessors.push({componentType:5126,type:'VEC3',count:3,sparse:{count:2,indices:{bufferView:1,componentType:5125},values:{bufferView:2}}});doc.meshes[0].primitives[0].targets=[{POSITION:1}];doc.meshes[0].weights=[0];
 change(doc,binary);const raw=Buffer.from(JSON.stringify(doc)),json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),header=Buffer.from(base.subarray(0,20)),chunk=Buffer.alloc(8);header.writeUInt32LE(28+json.length+binary.length,8);header.writeUInt32LE(json.length,12);chunk.writeUInt32LE(binary.length);chunk.writeUInt32LE(0x004e4942,4);return Buffer.concat([header,json,chunk,binary]);
}
describe('VRM disperso autocontenido',()=>{
 it('conserva referencias dispersas al compactar y no altera los bytes del original',async()=>{
  const original=sparseFixture(),copy=Buffer.from(original),candidate=Buffer.from(compactAvatar(original));expect((await validateAvatar(candidate,'sparse.vrm')).metadata.morphVertices).toBe(3);expect(original.equals(copy)).toBe(true);
 });
 it('prepara índices uint16 sin perder deltas, targets ni licencia',async()=>{
  const original=sparseFixture(),result=await legacyCandidate(original,'sparse.vrm',512);expect(result.corrections.narrowedIndices).toBe(1);expect(result.corrections.preservedMorphTargets).toBe(1);
  const doc=JSON.parse(result.candidate.toString('utf8',20,20+result.candidate.readUInt32LE(12)));expect(doc.accessors[1].sparse.indices.componentType).toBe(5123);expect(doc.extensions.VRMC_vrm.meta.licenseUrl).toBe('https://vrm.dev/licenses/1.0/');
 });
 for(const [name,mutate] of [
  ['duplicados',(_d:any,b:Buffer)=>b.writeUInt32LE(0,40)],
  ['desorden',(_d:any,b:Buffer)=>{b.writeUInt32LE(2,36);b.writeUInt32LE(0,40);}],
  ['fuera de rango',(_d:any,b:Buffer)=>b.writeUInt32LE(3,40)],
  ['componente numérico escrito como texto',(d:any)=>{d.accessors[1].componentType='5126';}],
  ['índice numérico escrito como texto',(d:any)=>{d.accessors[1].sparse.indices.componentType='5125';}],
  ['tipo de índice',(d:any)=>{d.accessors[1].sparse.indices.componentType=5126;}],
  ['índices truncados',(d:any)=>{d.bufferViews[1].byteLength=4;}],
  ['valores truncados',(d:any)=>{d.bufferViews[2].byteLength=12;}],
  ['cantidad excesiva',(d:any)=>{d.accessors[1].sparse.count=4;}],
  ['stride disperso',(d:any)=>{d.bufferViews[2].byteStride=12;}],
  ['offset desalineado',(d:any)=>{d.accessors[1].sparse.values.byteOffset=1;}],
  ['vista no entera',(d:any)=>{d.accessors[1].sparse.values.bufferView='2';}],
  ['NaN',(_d:any,b:Buffer)=>b.writeFloatLE(NaN,44)],
 ] as const)it('rechaza '+name,async()=>{await expect(validateAvatar(sparseFixture(mutate),'bad.vrm')).rejects.toThrow();});
 it('sustituye sobre base y sobre ceros con las mismas reglas que glTF',()=>{
  const bin=Buffer.alloc(20);bin.writeFloatLE(10,0);bin.writeFloatLE(20,4);bin.writeUInt8(1,8);bin.writeFloatLE(99,12);
  const views=[{byteOffset:0,byteLength:8},{byteOffset:8,byteLength:1},{byteOffset:12,byteLength:4}];const a={bufferView:0,count:2,sparse:{count:1,indices:{bufferView:1,componentType:5121},values:{bufferView:2}}};
  const dense=decodeAccessor(a,views,bin,1,4);expect([dense.readFloatLE(0),dense.readFloatLE(4)]).toEqual([10,99]);const zeros=decodeAccessor({...a,bufferView:undefined},views,bin,1,4);expect([zeros.readFloatLE(0),zeros.readFloatLE(4)]).toEqual([0,99]);
 });
});
