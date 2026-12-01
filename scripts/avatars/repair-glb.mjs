/** Explicit additive repair of the four archived base-pose GLBs, never a public upload converter. */
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import postgres from 'postgres';
import {parse} from 'dotenv';
import sharp from 'sharp';
import {Box3,Vector3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import repair from '../../lib/avatars/repair-bind-pose.ts';
import reviewer from '../../lib/avatars/review-glb.ts';
const env={...(fs.existsSync('.env.local')?parse(fs.readFileSync('.env.local','utf8')):{}),...process.env},sql=postgres(env.DATABASE_URL,{max:1,onnotice:()=>{}}),apply=process.argv.includes('--apply');
const sources=['avatar-1784576005886-507813201.glb','avatar-1784576391196-733603186.glb','avatar-1784577922806-88834158.glb','avatar-1784578238062-459527207.glb'],revision='glb-bind-pose-v1',reports=[];
const hash=b=>createHash('sha256').update(b).digest('hex');
globalThis.self=globalThis;globalThis.createImageBitmap=async blob=>{const {data,info}=await sharp(Buffer.from(await blob.arrayBuffer())).raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data,close(){}};};
try{
 for(const source of sources){
  const [row]=await sql`SELECT id,original,sha256,candidate,candidate_sha256 FROM avatar_legacy_imports WHERE source_name=${source}`;
  if(!row?.candidate||hash(row.original)!==row.sha256||!fs.readFileSync('public/models/uploads/'+source).equals(row.original)||hash(row.candidate)!==row.candidate_sha256)throw Error('Original o candidato no coincide: '+source);
  await reviewer.reviewGlbCandidate(row.original,row.candidate);const result=await repair.repairBindPose(row.candidate),bytes=result.candidate;
  const bin=b=>b.subarray(28+b.readUInt32LE(12));if(!bin(row.candidate).equals(bin(bytes).subarray(0,bin(row.candidate).length)))throw Error('Los datos binarios previos han cambiado.');
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');gltf.scene.updateMatrixWorld(true);
  let checkedVertices=0,maxVertexError=0;gltf.scene.traverse(o=>{if(!o.isSkinnedMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){const original=new Vector3().fromBufferAttribute(p,i),posed=o.getVertexPosition(i,new Vector3());const error=original.distanceTo(posed);if(!Number.isFinite(error))throw Error('Vértice no finito.');maxVertexError=Math.max(maxVertexError,error);checkedVertices++;}});
  if(!checkedVertices||maxVertexError>1e-5)throw Error('La geometría no mantiene su pose base.');
  const bounds=new Box3().setFromObject(gltf.scene).getSize(new Vector3()).toArray();
  const report={summary:'Matrices de piel reconstruidas para la pose base; geometría, pesos, materiales y datos binarios anteriores intactos. Vértices comprobados con GLTFLoader real. Requiere inspección visual y permiso de uso; no se publica automáticamente.',originalSha256:row.sha256,sourceSha256:result.sourceSha256,candidateBytes:bytes.length,repairs:result.repairs,checkedVertices,maxVertexError,bounds,permission:'Pendiente de licencia, responsable y centro.',limitations:'Copia estática sin morphs ni animaciones; no es retargeting ni corrección artística de geometría.'};
  if(apply){
   await sql`INSERT INTO avatar_legacy_corrections(legacy_id,revision,candidate,sha256,metadata,report) VALUES(${row.id},${revision},${bytes},${result.sha256},${sql.json(result.metadata)},${sql.json(report)}) ON CONFLICT(legacy_id,revision) DO NOTHING`;
   const [saved]=await sql`SELECT sha256,encode(sha256(candidate),'hex') actual FROM avatar_legacy_corrections WHERE legacy_id=${row.id} AND revision=${revision}`;if(saved.sha256!==result.sha256||saved.actual!==result.sha256)throw Error('Revisión existente diferente; no se sobrescribe.');
  }
  const [kept]=await sql`SELECT encode(sha256(original),'hex') original_hash,encode(sha256(candidate),'hex') candidate_hash FROM avatar_legacy_imports WHERE id=${row.id}`;if(kept.original_hash!==row.sha256||kept.candidate_hash!==row.candidate_sha256||hash(fs.readFileSync('public/models/uploads/'+source))!==row.sha256)throw Error('Archivo inicial alterado.');
  reports.push({source,revision,sha256:result.sha256,metadata:result.metadata,report});
  gltf.scene.traverse(o=>{o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){for(const v of Object.values(m))if(v?.isTexture){v.image?.close?.();v.dispose();}m.dispose();}});
  console.log(JSON.stringify({source,sha256:result.sha256,checkedVertices,maxVertexError,bounds,originalPreserved:true,mode:apply?'archivado sin sobrescribir':'solo revisión'}));
 }
 fs.mkdirSync('.local-inference',{recursive:true});fs.writeFileSync('.local-inference/glb-bind-repair.json',JSON.stringify(reports,null,2)+'\n');
}finally{await sql.end({timeout:2});}
