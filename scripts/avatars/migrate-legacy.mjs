import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import postgres from 'postgres';
import {parse} from 'dotenv';
import optimizer from '../../lib/avatars/legacy-optimize.ts';
const env={...(fs.existsSync('.env.local')?parse(fs.readFileSync('.env.local','utf8')):{}),...process.env};
const sql=postgres(env.DATABASE_URL,{max:1,onnotice:()=>{}}),apply=process.argv.includes('--apply');const report=[];
try{
 const root=fs.realpathSync('public/models/uploads');
 for(const name of fs.readdirSync(root).sort()){
  if(!/^avatar-[\d-]+\.(glb|vrm)$/.test(name))continue;const file=path.join(root,name);if(fs.lstatSync(file).isSymbolicLink()||!fs.statSync(file).isFile())throw Error('No se importan enlaces ni directorios.');
  const bytes=fs.readFileSync(file),sha=createHash('sha256').update(bytes).digest('hex');
  const owners=await sql`SELECT DISTINCT t.teacher_id,u.centre_id FROM teacher_avatars t JOIN users u ON u.id=t.teacher_id WHERE t.url=${'/models/uploads/'+name}`;
  const owner=owners.length===1?owners[0]:null;
  let candidate=null,review={bytes:bytes.length,ownership:owner?'Propietario histórico registrado; revisar aprobación y centro.':'Sin propietario unívoco; requiere asignación explícita.',declaredLicense:null,technical:'',permission:'Pendiente de comprobar licencia y autorización del responsable; no disponible para asistentes.'};
  try{const json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));review.declaredLicense=json.extensions?.VRM?.meta?.licenseName??json.extensions?.VRMC_vrm?.meta?.licenseUrl??null;}catch{}
  try{candidate=await optimizer.legacyCandidate(bytes,name);review.technical='Copia con texturas PNG de hasta 1024×1024; validación completa superada.';}catch(e){review.technical=e.message;}
  if(apply){await sql.begin(async tx=>{const [old]=await tx`SELECT sha256 FROM avatar_legacy_imports WHERE source_name=${name}`;if(old){if(old.sha256!==sha)throw Error('Original modificado después de su migración.');return;}await tx`INSERT INTO avatar_legacy_imports(source_name,original,sha256,original_owner_id,centre_id,review,candidate,candidate_sha256,candidate_metadata) VALUES(${name},${bytes},${sha},${owner?.teacher_id??null},${owner?.centre_id??null},${tx.json(review)},${candidate?.candidate??null},${candidate?.sha256??null},${candidate?tx.json(candidate.metadata):null})`;});const [saved]=await sql`SELECT sha256,octet_length(original)::int bytes,encode(sha256(original),'hex') actual FROM avatar_legacy_imports WHERE source_name=${name}`;if(saved.actual!==sha||saved.bytes!==bytes.length)throw Error('La copia privada no coincide con el original.');}
  report.push({name,sha256:sha,originalBytes:bytes.length,candidateBytes:candidate?.candidate.length??0,review,mode:apply?'migrado sin borrar el original':'revisión sin cambios'});
 }
 fs.mkdirSync('.local-inference',{recursive:true});fs.writeFileSync('.local-inference/legacy-avatar-migration.json',JSON.stringify({at:new Date().toISOString(),report},null,2)+'\n');console.log(JSON.stringify(report.map(r=>({name:r.name,originalBytes:r.originalBytes,candidateBytes:r.candidateBytes,license:r.review.declaredLicense,technical:r.review.technical,mode:r.mode})),null,2));
}finally{await sql.end({timeout:2});}
