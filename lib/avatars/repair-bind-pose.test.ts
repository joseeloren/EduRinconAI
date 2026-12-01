import {it,expect} from 'vitest';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {Vector3} from 'three';
import {repairBindPose} from './repair-bind-pose';
function fixture(change:(d:any)=>void=()=>{}){
 const bin=Buffer.alloc(160);[0,0,0,1,0,0,0,1,0].forEach((n,i)=>bin.writeFloatLE(n,i*4));for(let i=0;i<3;i++)bin.writeFloatLE(1,48+i*16);
 [1,0,0,0,0,1,0,0,0,0,1,0,5,0,0,1].forEach((n,i)=>bin.writeFloatLE(n,96+i*4));
 const doc:any={asset:{version:'2.0'},buffers:[{byteLength:160}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:12},{buffer:0,byteOffset:48,byteLength:48},{buffer:0,byteOffset:96,byteLength:64}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},{bufferView:1,componentType:5121,count:3,type:'VEC4'},{bufferView:2,componentType:5126,count:3,type:'VEC4'},{bufferView:3,componentType:5126,count:1,type:'MAT4'}],meshes:[{primitives:[{attributes:{POSITION:0,JOINTS_0:1,WEIGHTS_0:2}}]}],nodes:[{mesh:0,skin:0,translation:[2,0,0]},{name:'bone',translation:[1,0,0]}],skins:[{joints:[1],inverseBindMatrices:3}],scenes:[{nodes:[0,1]}],scene:0};change(doc);
 const raw=Buffer.from(JSON.stringify(doc)),json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),head=Buffer.alloc(20),chunk=Buffer.alloc(8);head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+bin.length,8);head.writeUInt32LE(json.length,12);head.writeUInt32LE(0x4e4f534a,16);chunk.writeUInt32LE(bin.length);chunk.writeUInt32LE(0x004e4942,4);return Buffer.concat([head,json,chunk,bin]);
}
async function posed(bytes:Buffer){const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length) as ArrayBuffer,'');gltf.scene.updateMatrixWorld(true);return (gltf.scene.children[0] as any).getVertexPosition(1,new Vector3());}
it('corrige el desplazamiento real de piel con malla y hueso en sistemas de coordenadas distintos',async()=>{
 const original=fixture(),kept=Buffer.from(original),result=await repairBindPose(original);expect((await posed(original)).x).toBeCloseTo(5);expect((await posed(result.candidate)).x).toBeCloseTo(1);expect(result.repairs).toHaveLength(1);expect(result.repairs[0].after).toBeLessThan(1e-5);expect(original.equals(kept)).toBe(true);
 const oldBin=original.subarray(28+original.readUInt32LE(12)),newBin=result.candidate.subarray(28+result.candidate.readUInt32LE(12));expect(newBin.subarray(0,oldBin.length).equals(oldBin)).toBe(true);
});
it('la segunda reconstrucción es idempotente y no aumenta el fichero',async()=>{const first=await repairBindPose(fixture()),second=await repairBindPose(first.candidate);expect(second.repairs).toHaveLength(0);expect(second.sha256).toBe(first.sha256);expect(second.candidate.equals(first.candidate)).toBe(true);});
it('mantiene la pose con rotación y escala del hueso',async()=>{const result=await repairBindPose(fixture(d=>{d.nodes[1].rotation=[0,0,Math.sin(.3),Math.cos(.3)];d.nodes[1].scale=[2,2,2];}));expect((await posed(result.candidate)).distanceTo(new Vector3(1,0,0))).toBeLessThan(1e-5);});
for(const [name,change] of [
 ['escala singular',(d:any)=>{d.nodes[1].scale=[0,1,1];}],
 ['morphs',(d:any)=>{d.meshes[0].primitives[0].targets=[{POSITION:0}];}],
 ['animación',(d:any)=>{d.animations=[{channels:[],samplers:[]}];}],
 ['escena solapada',(d:any)=>{d.nodes[0].children=[1];}],
 ['piel compartida con transformaciones diferentes',(d:any)=>{d.nodes.push({mesh:0,skin:0,translation:[3,0,0]});d.scenes[0].nodes.push(2);}],
 ['matrices ausentes',(d:any)=>{delete d.skins[0].inverseBindMatrices;}],
] as const)it('rechaza '+name,async()=>{await expect(repairBindPose(fixture(change))).rejects.toThrow();});
