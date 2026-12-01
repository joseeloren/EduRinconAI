import {Matrix4,Quaternion,Vector3} from 'three';
import {createHash} from 'node:crypto';
import {validateAvatar} from './validate';
import {decodeAccessor} from './accessor';
/** Offline, explicit rest-pose reconstruction for static GLB copies only.
 * glTF skin matrix = inverse(meshWorld) * jointWorld * inverseBind.
 * Rebuild inverseBind = inverse(jointWorld) * meshWorld, keeping geometry,
 * materials, hierarchy and weights untouched. This is not an animation retargeter.
 */
export async function repairBindPose(input:Buffer){
 const initial=await validateAvatar(input,'base.glb');if(initial.metadata.format!=='glb')throw Error('Solo GLB, no VRM.');
 const length=input.readUInt32LE(12),doc=JSON.parse(input.toString('utf8',20,20+length)),bin=input.subarray(28+length);
 if(!doc.skins?.length||doc.animations?.length||doc.meshes?.some((m:any)=>m.weights?.some((w:number)=>w!==0)||m.primitives?.some((p:any)=>p.targets?.length))||doc.nodes.some((n:any)=>n.weights?.some((w:number)=>w!==0)))throw Error('Se requiere una copia estática sin morphs ni animaciones.');
 const worlds=new Map<number,Matrix4>();
 const visit=(id:number,parent:Matrix4)=>{if(worlds.has(id))throw Error('Escena solapada.');const n=doc.nodes[id],local=n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(new Vector3().fromArray(n.translation??[0,0,0]),new Quaternion().fromArray(n.rotation??[0,0,0,1]),new Vector3().fromArray(n.scale??[1,1,1]));const world=parent.clone().multiply(local);if(Math.abs(world.determinant())<1e-8)throw Error('Transformación singular.');worlds.set(id,world);for(const child of n.children??[])visit(child,world);};
 for(const id of doc.scenes[0].nodes)visit(id,new Matrix4());
 const parts:Buffer[]=[bin],repairs:{skin:number;before:number;after:number}[]=[];let offset=bin.length;
 const identity=new Matrix4(),residual=(m:Matrix4)=>Math.max(...m.elements.map((n,i)=>Math.abs(n-identity.elements[i])));
 for(let s=0;s<doc.skins.length;s++){
  const skin=doc.skins[s],meshIds=doc.nodes.flatMap((n:any,i:number)=>n.skin===s&&n.mesh!==undefined?[i]:[]);if(!meshIds.length)throw Error('Piel sin malla.');
  const meshWorld=worlds.get(meshIds[0]);if(!meshWorld||meshIds.some((id:number)=>!worlds.get(id)?.equals(meshWorld)))throw Error('Una piel compartida necesita transformaciones de malla iguales.');
  const accessor=doc.accessors[skin.inverseBindMatrices];if(!skin.joints.length||!accessor||accessor.normalized===true||accessor.type!=='MAT4'||accessor.componentType!==5126||accessor.count!==skin.joints.length)throw Error('Matrices de enlace no compatibles.');
  const old=decodeAccessor(accessor,doc.bufferViews,bin,16,4),next=Buffer.alloc(skin.joints.length*64),meshInverse=meshWorld.clone().invert();let before=0,after=0;
  skin.joints.forEach((id:number,i:number)=>{const world=worlds.get(id);if(!world)throw Error('Hueso fuera de la escena.');const oldMatrix=new Matrix4().fromArray(Array.from({length:16},(_,k)=>old.readFloatLE(i*64+k*4)));before=Math.max(before,residual(meshInverse.clone().multiply(world).multiply(oldMatrix)));
   const repaired=world.clone().invert().multiply(meshWorld);repaired.elements.forEach((n,k)=>next.writeFloatLE(n,i*64+k*4));const rounded=new Matrix4().fromArray(Array.from({length:16},(_,k)=>next.readFloatLE(i*64+k*4)));after=Math.max(after,residual(meshInverse.clone().multiply(world).multiply(rounded)));
  });
  if(after>1e-5||!Number.isFinite(after))throw Error('No se alcanza una pose base coherente.');
  if(before<=1e-5)continue;
  // Append rather than overwrite: preserve the earlier binary data byte-for-byte.
  doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:next.length});doc.accessors.push({bufferView:doc.bufferViews.length-1,componentType:5126,count:skin.joints.length,type:'MAT4'});skin.inverseBindMatrices=doc.accessors.length-1;parts.push(next);offset+=next.length;repairs.push({skin:s,before,after});
 }
 const sourceSha256=createHash('sha256').update(input).digest('hex');if(!repairs.length)return {candidate:Buffer.from(input),...initial,sourceSha256,repairs};
 doc.buffers[0].byteLength=offset;const raw=Buffer.from(JSON.stringify(doc)),json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),header=Buffer.alloc(20),chunk=Buffer.alloc(8);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+offset,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);chunk.writeUInt32LE(offset);chunk.writeUInt32LE(0x004e4942,4);const candidate=Buffer.concat([header,json,chunk,...parts]);
 return {candidate,...await validateAvatar(candidate,'repaired.glb'),sourceSha256,repairs};
}
