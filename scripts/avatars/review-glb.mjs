/** Reviews the four archived GLB candidates as-is. --apply adds immutable evidence only. */
import fs from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
import postgres from 'postgres';
import {parse} from 'dotenv';
import sharp from 'sharp';
import {Box3,Vector3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import reviewer from '../../lib/avatars/review-glb.ts';
const env={...(fs.existsSync('.env.local')?parse(fs.readFileSync('.env.local','utf8')):{}),...process.env},sql=postgres(env.DATABASE_URL,{max:1,onnotice:()=>{}}),apply=process.argv.includes('--apply');
const sources=['avatar-1784576005886-507813201.glb','avatar-1784576391196-733603186.glb','avatar-1784577922806-88834158.glb','avatar-1784578238062-459527207.glb'],revision='glb-base-review-v1',reports=[];
const hash=b=>createHash('sha256').update(b).digest('hex');
globalThis.self=globalThis;
// Embedded raster decoder for the real headless GLTFLoader, not a WebGL rendering claim.
globalThis.createImageBitmap=async blob=>{const {data,info}=await sharp(Buffer.from(await blob.arrayBuffer())).raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data,close(){}};};
try{
 for(const source of sources){
  const [row]=await sql`SELECT id,original,sha256,candidate,candidate_sha256,review FROM avatar_legacy_imports WHERE source_name=${source}`;
  if(!row?.candidate||hash(row.original)!==row.sha256||!fs.readFileSync('public/models/uploads/'+source).equals(row.original)||hash(row.candidate)!==row.candidate_sha256)throw Error('Original o candidato no coincide: '+source);
  const validation=await reviewer.reviewGlbCandidate(row.original,row.candidate),bytes=row.candidate;
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');gltf.scene.updateMatrixWorld(true);
  const bounds=new Box3().setFromObject(gltf.scene),size=bounds.getSize(new Vector3());if(bounds.isEmpty()||!size.toArray().every(Number.isFinite)||size.y<=0||size.length()>100000)throw Error('Escena vacía o límites no válidos.');
  let meshes=0,skins=0;const textures=new Set();gltf.scene.traverse(o=>{if(!o.isMesh)return;meshes++;if(o.isSkinnedMesh)skins++;if(o.geometry.morphAttributes.position?.length)throw Error('Candidato GLB inesperado con morphs.');for(const material of Array.isArray(o.material)?o.material:[o.material])for(const value of Object.values(material))if(value?.isTexture)textures.add(value);});if(!meshes||gltf.animations.length)throw Error('Pose base no reabierta.');
  const report={summary:`GLB en pose base reabierto con GLTFLoader: ${validation.metadata.triangles.toLocaleString('es-ES')} triángulos; ${validation.comparedAccessors} accesores comparados sin pérdida. Materiales y esqueleto conservados; texturas de hasta 1024 px. Sin animaciones ni morphs faciales en esta copia.`,originalSha256:row.sha256,originalBytes:row.original.length,candidateBytes:bytes.length,comparedAccessors:validation.comparedAccessors,meshes,skinnedMeshes:skins,bounds:size.toArray(),textures:[...textures].map(t=>({width:t.image.width,height:t.image.height})),permission:'Pendiente de acreditar licencia, responsable y centro; no se incorpora ni publica automáticamente.',runtime:'GLTFLoader real con texturas decodificadas por Sharp; la comprobación WebGL se registra por separado.'};
  if(apply){
   await sql`INSERT INTO avatar_legacy_corrections(legacy_id,revision,candidate,sha256,metadata,report) VALUES(${row.id},${revision},${bytes},${validation.sha256},${sql.json(validation.metadata)},${sql.json(report)}) ON CONFLICT(legacy_id,revision) DO NOTHING`;
   const [saved]=await sql`SELECT sha256,encode(sha256(candidate),'hex') actual,report FROM avatar_legacy_corrections WHERE legacy_id=${row.id} AND revision=${revision}`;
   if(saved.sha256!==validation.sha256||saved.actual!==validation.sha256||!isDeepStrictEqual(saved.report,report))throw Error('La revisión existente difiere; no se sobrescribe.');
  }
  const [kept]=await sql`SELECT encode(sha256(original),'hex') original_hash,encode(sha256(candidate),'hex') candidate_hash FROM avatar_legacy_imports WHERE id=${row.id}`;if(kept.original_hash!==row.sha256||kept.candidate_hash!==row.candidate_sha256||hash(fs.readFileSync('public/models/uploads/'+source))!==row.sha256)throw Error('Archivo inicial alterado.');
  reports.push({source,revision,sha256:validation.sha256,metadata:validation.metadata,report});
  for(const texture of textures){texture.image?.close?.();texture.dispose();}gltf.scene.traverse(o=>{o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])m.dispose();});
  console.log(JSON.stringify({source,bytes:bytes.length,triangles:validation.metadata.triangles,accessors:validation.comparedAccessors,meshes,skins,originalPreserved:true,mode:apply?'revisión archivada sin sobrescribir':'solo revisión'}));
 }
 fs.mkdirSync('.local-inference',{recursive:true});fs.writeFileSync('.local-inference/glb-review.json',JSON.stringify(reports,null,2)+'\n');
}finally{await sql.end({timeout:2});}
