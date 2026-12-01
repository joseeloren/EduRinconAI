// Explicit, backed-up administrative reset. Never called by the web application.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import postgres from 'postgres';
import {verifyBackup,safeChild} from '../operations/backup.mjs';
import configModule from '../../lib/assistants/config.ts';
import avatarModule from '../../lib/avatars/config.ts';
import providersModule from '../../lib/llm/providers.ts';
import management from '../../lib/assistants/manage.ts';
import ingestion from '../../lib/ingestion/store.ts';
import workerModule from '../../lib/ingestion/worker.ts';
import admissionModule from '../../lib/inference/admission.ts';
const {assistantConfigSchema}=configModule,{defaultPresentation}=avatarModule,{modelOptions}=providersModule;
const {updateAssistant}=management,{enqueueDocument,listDocuments}=ingestion,{runIngestionOnce}=workerModule,{admissionStatus,updateAdmission}=admissionModule;
const sql=postgres(process.env.DATABASE_URL,{max:2,onnotice:()=>{}});
const apply=process.argv.includes('--apply'),arg=name=>process.argv.find(a=>a.startsWith(name+'='))?.slice(name.length+1);
const expected=Number(arg('--expected-count')),backup=arg('--backup');
const reportFile=process.env.HARDWARE_TUTOR_REPORT||'/app/backups/hardware-tutor-reset-0155.json';
const tables=['assistant_access','assistant_documents','assistant_group_access','assistant_reviews','assistant_runs','assistant_versions','assistants','chat_images','chats','document_chunks','document_versions','evaluation_answers','evaluation_reviews','inference_requests','ingestion_jobs','learning_events','learning_feedback_revisions','learning_sessions','messages'];
const preserved=['users','centres','courses','curricular_modules','academic_periods','academic_activities','student_groups','student_group_members','teacher_group_access','avatar_assets','avatar_legacy_imports','avatar_legacy_adoptions','avatar_legacy_corrections','pedagogical_templates','pedagogical_template_versions','pedagogical_template_reviews','evaluation_cases','evaluation_case_versions'];
async function fingerprints(tx){const result={};for(const table of preserved){const [row]=await tx.unsafe('SELECT count(*)::int AS n,md5(COALESCE(string_agg(md5(to_jsonb(t)::text),\'\' ORDER BY md5(to_jsonb(t)::text)),\'\')) AS hash FROM '+table+' t');result[table]=row;}return result;}
async function main(){
 const [u]=await sql`SELECT id,role,centre_id FROM users WHERE username='josefranciscolorenzo' AND role='ADMIN' AND approval_status='APPROVED'`;assert.ok(u,'Administrador aprobado requerido');const actor={id:u.id,role:u.role,centreId:u.centre_id};
 const [count]=await sql`SELECT count(*)::int AS n FROM assistants`;
 if(!apply){console.log('Previsión: sustituir '+count.n+' asistentes y sus conversaciones/documentos dependientes por un tutor privado de hardware. Usuarios, centros, biblioteca y avatares se conservan. Requiere --apply --expected-count=N --backup=ID y mantenimiento pausado.');return;}
 assert.ok(/^backup-\d+-[a-f0-9]{12}$/.test(backup??'')&&Number.isInteger(expected)&&expected>0,'Copia y cantidad esperada requeridas');
 const manifest=await verifyBackup(safeChild(process.env.BACKUP_DIR||'backups',backup));assert.equal(Number(manifest.tables.assistants),expected,'La copia no contiene la cantidad esperada');
 let report=fs.existsSync(reportFile)?JSON.parse(fs.readFileSync(reportFile)):null;
 if(!report){
  assert.equal(count.n,expected,'El catálogo ha cambiado; revisar antes del borrado');
  const state=await admissionStatus(actor);assert.ok(state.config.paused&&state.config.ingestionPaused,'Pausa de chat e ingesta requerida');assert.ok(!state.counts.some(r=>['WAITING','RUNNING','STOPPING','ORPHANED'].includes(r.state)&&r.n),'Hay peticiones activas');
  const [processing]=await sql`SELECT count(*)::int AS n FROM ingestion_jobs WHERE status='processing' AND lease_until>now()`;assert.equal(processing.n,0,'Hay ingesta activa');
  const [centre]=await sql`SELECT id FROM centres WHERE name='Laboratorio local MentorIA-FP · datos sintéticos'`;assert.ok(centre,'Centro de laboratorio existente requerido');
  const model=modelOptions().find(m=>m.providerId==='llamacpp'&&m.modelId==='mentoria-qwen35-4b-q4km');assert.ok(model,'Ruta local Qwen de 8192 tokens requerida');
  const config=assistantConfigSchema.parse({name:'Hardware · Tutor socrático',description:'Tutor de práctica con preguntas adaptadas a tu razonamiento y al historial de esta conversación. Materiales didácticos propios y casos ficticios, sin solucionario.',systemPrompt:'Tutor socrático de hardware: una pregunta contextual por turno, sin resolver la tarea. Usa las observaciones del alumno y los materiales autorizados.',centreId:centre.id,courseId:null,activityId:null,isPublic:false,temperature:.2,avatar:null,avatarPresentation:{...defaultPresentation,model:'legacy-robot',expression:'neutral',gesture:'none',voiceSource:'piper'},purpose:'Aprender a distinguir funciones, compatibilidad y diagnóstico seguro de hardware, justificando cada hipótesis con observaciones.',level:'FP · Iniciación · SMR/ASIR/DAM/DAW',helpStyle:'Lee el intento más reciente y el historial. No repitas una comprobación ya contestada. Ajusta la dificultad, acepta cambios de tema y plantea una sola pregunta o pista breve. No proporciones la solución final.',limitations:'Práctica educativa, no diagnóstico ni reparación certificada. No abrir fuentes de alimentación ni trabajar con tensión. Ante riesgo, detener la práctica y pedir ayuda docente. La memoria es del chat actual, hasta 40 mensajes y 10000 caracteres; no recuerda otras conversaciones.',sourceNotes:'Siete materiales conceptuales originales con casos ficticios, sin solucionario. No se han copiado manuales de fabricante. Pendiente de revisión docente antes de publicar al alumnado.',initialMessage:'Soy tu tutor de hardware. Te ayudaré con preguntas y pistas, sin hacer la tarea por ti. Tendré en cuenta lo que vayamos hablando en este chat. ¿Qué problema quieres trabajar y qué has probado ya?',providerId:model.providerId,modelId:model.modelId,modelRevision:model.modelRevision,retrievalMode:'required',retrievalPolicy:'socratic-context-v2',retrievalSources:[],imageMode:'ocr',imagePolicy:'image-input-v1'});
  report=await sql.begin(async tx=>{
   // Lock before rechecking, so another assistant cannot appear between count and reset.
   await tx`LOCK TABLE assistants IN ACCESS EXCLUSIVE MODE`;const [current]=await tx`SELECT count(*)::int AS n FROM assistants`;assert.equal(current.n,expected);
   const closure=await tx`WITH RECURSIVE deps AS (SELECT 'assistants'::regclass::oid AS id UNION SELECT c.conrelid FROM pg_constraint c JOIN deps d ON c.confrelid=d.id WHERE c.contype='f') SELECT id::regclass::text AS name FROM deps ORDER BY name`;
   assert.deepEqual(closure.map(r=>r.name).sort(),[...tables].sort(),'Dependencias nuevas: no se ampliará el borrado automáticamente');
   console.log('Comprobando integridad de usuarios, centros, biblioteca y avatares en el destino.');const before=await fingerprints(tx);
   // Keep unrelated manual evaluations; no CASCADE or disabled integrity triggers.
   await tx`CREATE TEMP TABLE keep_manual_answers ON COMMIT DROP AS SELECT * FROM evaluation_answers WHERE assistant_version_id IS NULL`;
   await tx`CREATE TEMP TABLE keep_manual_reviews ON COMMIT DROP AS SELECT r.* FROM evaluation_reviews r JOIN keep_manual_answers a ON a.id=r.answer_id`;
   await tx.unsafe('TRUNCATE TABLE '+tables.join(','));
   await tx`INSERT INTO evaluation_answers SELECT * FROM keep_manual_answers`;await tx`INSERT INTO evaluation_reviews SELECT * FROM keep_manual_reviews`;
   const [a]=await tx`INSERT INTO assistants(name,description,system_prompt,created_by_id,centre_id,is_public,is_enabled,workflow_status,analytics_excluded,temperature) VALUES(${config.name},${config.description},${config.systemPrompt},${u.id},${centre.id},0,false,'DRAFT',true,20) RETURNING id`;
   const [v]=await tx`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES(${a.id},1,${tx.json(config)},${u.id}) RETURNING id`;
   await tx`UPDATE assistants SET latest_version_id=${v.id} WHERE id=${a.id}`;
   assert.deepEqual(await fingerprints(tx),before,'Se ha alterado un recurso ajeno al reset');
   await tx`INSERT INTO inference_audit(actor_id,action,settings) VALUES(${u.id},'RESET_ASSISTANTS',${tx.json({backup,removed:expected,created:a.id,preserved:Object.keys(before),manualEvaluationsRetained:true})})`;
   return {backup,removed:expected,id:a.id,phase:'created',preserved:before,manualEvaluationsRetained:true};
  });
  fs.writeFileSync(reportFile,JSON.stringify(report,null,2),{mode:0o600});
 }
 assert.equal(report.backup,backup);assert.equal((await sql`SELECT count(*)::int AS n FROM assistants`)[0].n,1);
 const state=await admissionStatus(actor);assert.ok(state.config.paused,'Mantén la admisión pausada durante la preparación');
 await updateAdmission(actor,{...state.config,ingestionPaused:false});
 try{
  const existing=await listDocuments(actor,report.id);
  for(const name of fs.readdirSync('data/hardware-tutor').filter(n=>n.endsWith('.txt')).sort())if(!existing.some(d=>d.name===name))await enqueueDocument(actor,report.id,{name,bytes:fs.readFileSync('data/hardware-tutor/'+name),authorized:true,provenance:'Material conceptual original de MentorIA-FP para tutoría contextual, con equipos y casos ficticios, sin solucionario.'});
  for(let n=0;n<90;n++){const documents=await listDocuments(actor,report.id);if(documents.every(d=>d.status==='ready'))break;assert.ok(!documents.some(d=>['error','partial'].includes(d.status)),'Ingesta pendiente de corrección');await runIngestionOnce();await new Promise(r=>setTimeout(r,250));}
  const docs=await listDocuments(actor,report.id);assert.equal(docs.length,7);assert.ok(docs.every(d=>d.status==='ready'&&d.readyChunks>0&&!d.warning),'Materiales no listos');
  const [v]=await sql`SELECT v.id,v.config FROM assistant_versions v JOIN assistants a ON a.latest_version_id=v.id WHERE a.id=${report.id}`;
  if(v.config.retrievalSources.length!==7)await updateAssistant(actor,report.id,{...v.config,baseVersionId:v.id});
  const [latest]=await sql`SELECT v.number,v.config FROM assistant_versions v JOIN assistants a ON a.latest_version_id=v.id WHERE a.id=${report.id}`;
  assert.equal(latest.config.retrievalSources.length,7);report.phase='ready';report.version=latest.number;report.documents=docs.length;fs.writeFileSync(reportFile,JSON.stringify(report,null,2),{mode:0o600});
  console.log('Eliminados '+report.removed+' asistentes; queda uno de hardware, versión '+report.version+', con siete materiales listos. Usuarios, centros, biblioteca, avatares y evaluaciones manuales conservados.');
 }finally{await updateAdmission(actor,{...state.config,ingestionPaused:true});}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(async()=>{await sql.end({timeout:2});process.exit(process.exitCode??0);});
