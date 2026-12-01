/** Private, additive repair. Default is read-only; --apply archives an immutable revision.
 * The original import and on-disk file are never written or reclassified as licensed.
 */
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import postgres from 'postgres';
import {parse} from 'dotenv';
import sharp from 'sharp';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {VRMLoaderPlugin} from '@pixiv/three-vrm';
import optimizer from '../../lib/avatars/legacy-optimize.ts';
import accessor from '../../lib/avatars/accessor.ts';
const env={...(fs.existsSync('.env.local')?parse(fs.readFileSync('.env.local','utf8')):{}),...process.env};
const sql=postgres(env.DATABASE_URL,{max:1,onnotice:()=>{}}),apply=process.argv.includes('--apply');
const source='avatar-1784579001965-308530818.vrm',revision='vrm-sparse-v1';
const hash=b=>createHash('sha256').update(b).digest('hex');
function container(b){const length=b.readUInt32LE(12);return {doc:JSON.parse(b.toString('utf8',20,20+length)),bin:b.subarray(28+length)};}
try{
 const [row]=await sql`SELECT id,original,sha256,candidate_sha256 FROM avatar_legacy_imports WHERE source_name=${source}`;
 if(!row||hash(row.original)!==row.sha256||!fs.readFileSync('public/models/uploads/'+source).equals(row.original))throw Error('El original archivado y el fichero deben coincidir antes de revisar.');
 const result=await optimizer.legacyCandidate(row.original,source,512),before=container(row.original),after=container(result.candidate);
 if(JSON.stringify(before.doc.extensions.VRM.meta)!==JSON.stringify(after.doc.extensions.VRM.meta)||JSON.stringify(before.doc.extensions.VRM.blendShapeMaster)!==JSON.stringify(after.doc.extensions.VRM.blendShapeMaster))throw Error('Los metadatos y expresiones deben conservarse.');
 // Compare the decoded bytes of every attribute, index, skin matrix and morph.
 if(before.doc.accessors.length!==after.doc.accessors.length)throw Error('Se ha perdido un accesor.');
 for(let i=0;i<before.doc.accessors.length;i++){
  const a=before.doc.accessors[i],b=after.doc.accessors[i],width=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16})[a.type],sizes={5121:1,5123:2,5125:4,5126:4};
  const old=accessor.decodeAccessor(a,before.doc.bufferViews,before.bin,width,sizes[a.componentType]),next=accessor.decodeAccessor(b,after.doc.bufferViews,after.bin,width,sizes[b.componentType]);
  if(a.componentType===b.componentType){if(!old.equals(next))throw Error('La geometría o los deltas han cambiado.');}
  else {if(a.componentType!==5125||b.componentType!==5123)throw Error('Conversión no prevista.');for(let k=0;k<a.count*width;k++)if(old.readUInt32LE(k*4)!==next.readUInt16LE(k*2))throw Error('Un índice ha cambiado.');}
 }
 // Real VRM runtime; Sharp decodes embedded textures in this headless test.
 // This checks loading and expressions, not browser WebGL appearance/performance.
 globalThis.self=globalThis;
 globalThis.createImageBitmap=async blob=>{const {data,info}=await sharp(Buffer.from(await blob.arrayBuffer())).raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data,close(){}};};
 const loader=new GLTFLoader();loader.register(p=>new VRMLoaderPlugin(p));
 const bytes=result.candidate,gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 const vrm=gltf.userData.vrm;if(!vrm?.humanoid.getRawBoneNode('head'))throw Error('No se reabre la estructura VRM.');
 const names=['aa','ih','ou','ee','oh','blink','happy','angry','sad','relaxed','lookUp','lookDown','lookLeft','lookRight','blinkLeft','blinkRight'];
 for(const name of names){if(!vrm.expressionManager.getExpression(name))throw Error('Expresión no reabierta: '+name);vrm.expressionManager.setValue(name,1);vrm.update(0);let applied=false;gltf.scene.traverse(o=>{if(o.morphTargetInfluences?.some(n=>n>0))applied=true;});if(!applied)throw Error('Expresión no aplicada: '+name);vrm.expressionManager.setValue(name,0);vrm.update(0);}
 const report={summary:'Morphs dispersos conservados y validados; 16 expresiones reabiertas y aplicadas. Índices uint16 sin pérdida; texturas de hasta 512 px; anclaje de primera persona corregido a la cabeza.',originalSha256:row.sha256,originalBytes:row.original.length,candidateBytes:bytes.length,...result.corrections,declaredLicense:result.declaredLicense,permission:'Pendiente: Redistribution_Prohibited requiere revisar y documentar autorización adicional.',runtime:'GLTFLoader y VRMLoaderPlugin reales sin WebGL; texturas decodificadas con Sharp; 39 accesores comparados sin pérdida.'};
 if(apply){
  const inserted=await sql`INSERT INTO avatar_legacy_corrections(legacy_id,revision,candidate,sha256,metadata,report) VALUES(${row.id},${revision},${bytes},${result.sha256},${sql.json(result.metadata)},${sql.json(report)}) ON CONFLICT(legacy_id,revision) DO NOTHING RETURNING id`;
  const [saved]=await sql`SELECT sha256,encode(sha256(candidate),'hex') actual FROM avatar_legacy_corrections WHERE legacy_id=${row.id} AND revision=${revision}`;
  if(saved.sha256!==result.sha256||saved.actual!==result.sha256)throw Error('La revisión existente no coincide; no se sobrescribe.');
  console.log(inserted.length?'Revisión privada archivada.':'Revisión ya archivada; sin duplicar ni sobrescribir.');
 }
 const [original]=await sql`SELECT encode(sha256(original),'hex') actual,candidate_sha256 FROM avatar_legacy_imports WHERE id=${row.id}`;
 if(original.actual!==row.sha256||original.candidate_sha256!==row.candidate_sha256||hash(fs.readFileSync('public/models/uploads/'+source))!==row.sha256)throw Error('Original alterado.');
 fs.mkdirSync('.local-inference',{recursive:true});fs.writeFileSync('.local-inference/vrm-review.json',JSON.stringify({revision,mode:apply?'archivado':'solo revisión',sha256:result.sha256,metadata:result.metadata,report},null,2)+'\n');
 console.log(JSON.stringify({revision,originalPreserved:true,bytes:bytes.length,sha256:result.sha256,expressions:names.length,permission:'pending',mode:apply?'archivado':'solo revisión'},null,2));
}finally{await sql.end({timeout:2});}
