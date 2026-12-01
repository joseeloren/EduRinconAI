import {avatarFixture} from './avatars/fixtures.mjs';
import assert from 'node:assert/strict';

import { randomBytes,createHash } from 'node:crypto';

import fs from 'node:fs/promises';

import path from 'node:path';

import os from 'node:os';

import postgres from 'postgres';

import { parse } from 'dotenv';

import { migrateVersioned } from '../db/migrate-versioned.mjs';

import { createBackup, restoreDrill, verifyBackup, safeChild } from './operations/backup.mjs';



const local=await fs.readFile('.env.local','utf8').then(parse).catch(()=>({}));

const env={...local,...process.env};

const source=new URL(env.DATABASE_URL);

if(!['localhost','127.0.0.1','[::1]'].includes(source.hostname))throw Error('Solo se admite PostgreSQL local en las pruebas.');

const database=`mentor_ops_${Date.now()}_${randomBytes(6).toString('hex')}`;

const target=new URL(source);target.pathname='/'+database;

const admin=postgres(source.href,{max:1,connect_timeout:5,onnotice:()=>{}});

const folder=await fs.mkdtemp(path.join(os.tmpdir(),'mentor-ops-'));

const assetsDirectory=path.join(folder,'uploads'),directory=path.join(folder,'backups');

const driver=env.BACKUP_PG_DRIVER || 'docker';

const container=env.BACKUP_PG_CONTAINER || 'edurinconai-postgres';

let created=false,db,count=0;

const check=(name,value)=>{assert.ok(value,name);console.log(`OK ${++count}: ${name}`);};

try {

    await admin.unsafe(`CREATE DATABASE "${database}"`);created=true;

    await migrateVersioned(target.href);

    await migrateVersioned(target.href);

    db=postgres(target.href,{max:1,connect_timeout:5,onnotice:()=>{}});

    const journal=await db`SELECT name,mode FROM _app_migrations ORDER BY name`;

    check('instalación vacía con dieciséis migraciones versionadas e idempotencia',journal.length===16&&journal.every(r=>r.mode==='applied'));

    // Simulate the pre-avatar legacy schema: the new empty table did not exist then.
    await db`DROP TABLE avatar_legacy_corrections`;
    await db`DROP TABLE avatar_legacy_adoptions`;
    await db`DROP TABLE avatar_legacy_imports`;
    await db`DROP TABLE avatar_assets`;
    // Remove only the synthetic journal; migration adoption must preserve legacy tables.

    await db`DROP TABLE _app_migrations`;

    await migrateVersioned(target.href);

    const [adopted]=await db`SELECT mode FROM _app_migrations WHERE name='0000_baseline.sql'`;

    check('adopción del esquema heredado sin reconstruir tablas',adopted.mode==='legacy-adopted');

    const [centre]=await db`INSERT INTO centres (name) VALUES ('Centro de restauración sintético') RETURNING id`;

    const [user]=await db`INSERT INTO users (username,email,name,role,password_hash,approval_status,centre_id) VALUES ('restore_fixture','restore@synthetic.invalid','Restauración','TEACHER','synthetic-not-a-login','APPROVED',${centre.id}) RETURNING id`;

    const [assistant]=await db`INSERT INTO assistants (name,system_prompt,created_by_id,centre_id) VALUES ('Restauración sintética','SYNTHETIC_PROMPT',${user.id},${centre.id}) RETURNING id`;

    const privateAvatarBytes=avatarFixture();
    const [privateAvatar]=await db`INSERT INTO avatar_assets(owner_id,centre_id,name,bytes,sha256,metadata,provenance,license) VALUES(${user.id},${centre.id},'Private synthetic avatar',${privateAvatarBytes},${createHash('sha256').update(privateAvatarBytes).digest('hex')},${db.json({revision:'asset-v1',format:'glb',triangles:1})},'Synthetic backup fixture','CC0') RETURNING id`;

    const [legacyOriginal]=await db`INSERT INTO avatar_legacy_imports(source_name,original,sha256,review) VALUES('avatar-100-200.glb',${privateAvatarBytes},${createHash('sha256').update(privateAvatarBytes).digest('hex')},${db.json({permission:'Pending synthetic review'})}) RETURNING id`;

    const [legacyCorrection]=await db`INSERT INTO avatar_legacy_corrections(legacy_id,revision,candidate,sha256,metadata,report) VALUES(${legacyOriginal.id},'synthetic-v1',${privateAvatarBytes},${createHash('sha256').update(privateAvatarBytes).digest('hex')},'{}'::jsonb,${db.json({summary:'Synthetic correction backup'})}) RETURNING id`;

    const [family]=await db`INSERT INTO professional_families (name) VALUES ('Familia de restauración') RETURNING id`;

    const [cycle]=await db`INSERT INTO training_cycles (family_id,name) VALUES (${family.id},'Ciclo de restauración') RETURNING id`;

    const [course]=await db`INSERT INTO courses (centre_id,cycle_id,name) VALUES (${centre.id},${cycle.id},'Curso de restauración') RETURNING id`;

    const [period]=await db`INSERT INTO academic_periods (centre_id,name,starts_on,ends_on) VALUES (${centre.id},'Periodo sintético','2026-09-01','2027-06-30') RETURNING id`;

    const [module]=await db`INSERT INTO curricular_modules (course_id,name) VALUES (${course.id},'Módulo sintético') RETURNING id`;

    const [activity]=await db`INSERT INTO academic_activities (module_id,period_id,created_by_id,name) VALUES (${module.id},${period.id},${user.id},'Actividad sintética') RETURNING id`;

    await db`UPDATE assistants SET course_id=${course.id},activity_id=${activity.id} WHERE id=${assistant.id}`;

    const [student]=await db`INSERT INTO users (username,email,name,role,password_hash,approval_status,centre_id,course_id) VALUES ('restore_student','student@synthetic.invalid','Alumno sintético','STUDENT','synthetic-not-a-login','APPROVED',${centre.id},${course.id}) RETURNING id`;

    const [group]=await db`INSERT INTO student_groups (name,centre_id,course_id,period_id,created_by_id,is_active) VALUES ('Grupo restaurable',${centre.id},${course.id},${period.id},${user.id},true) RETURNING id`;

    await db`INSERT INTO student_group_members (group_id,user_id) VALUES (${group.id},${student.id})`;

    await db`INSERT INTO assistant_group_access (group_id,assistant_id,granted_by_id) VALUES (${group.id},${assistant.id},${user.id})`;

    const versionConfig={name:'Restauración sintética',description:null,systemPrompt:'SYNTHETIC_PROMPT',centreId:centre.id,courseId:course.id,activityId:activity.id,isPublic:false,temperature:0.7,avatar:null,purpose:'Restauración',level:'Prueba',helpStyle:'Pistas',limitations:'Sin notas oficiales',sourceNotes:'Sin RAG',initialMessage:'Saludo de restauración',providerId:'configured',modelId:'synthetic',modelRevision:null,retrievalMode:'disabled'};

    const [version]=await db`INSERT INTO assistant_versions (assistant_id,number,config,created_by_id) VALUES (${assistant.id},1,${db.json(versionConfig)},${user.id}) RETURNING id`;

    await db`UPDATE assistants SET latest_version_id=${version.id},published_version_id=${version.id},is_enabled=true,workflow_status='PUBLISHED' WHERE id=${assistant.id}`;

    await db`INSERT INTO assistant_reviews (assistant_id,version_id,actor_id,action,note) VALUES (${assistant.id},${version.id},${user.id},'PUBLISH','Validación sintética para restauración')`;

    const [chat]=await db`INSERT INTO chats (user_id,assistant_id) VALUES (${user.id},${assistant.id}) RETURNING id`;

    await db`UPDATE chats SET assistant_version_id=${version.id} WHERE id=${chat.id}`;

    const [learningChat]=await db`INSERT INTO chats(user_id,assistant_id,assistant_version_id) VALUES(${student.id},${assistant.id},${version.id}) RETURNING id`;

    const feedback={usefulness:4,understanding:3,autonomy:null,satisfaction:5,achievement:'partly',comment:'SYNTHETIC_FEEDBACK_RESTORE'};

    const [learning]=await db`INSERT INTO learning_sessions(chat_id,student_id,assistant_id,version_id,centre_id,course_id,activity_id,module_id,period_id,group_ids,instrument,status,revision,answers,finished_at) VALUES(${learningChat.id},${student.id},${assistant.id},${version.id},${centre.id},${course.id},${activity.id},${module.id},${period.id},${db.json([group.id])},'perceived-help-v1','SUBMITTED',1,${db.json(feedback)},now()) RETURNING id`;

    await db`INSERT INTO learning_feedback_revisions(session_id,revision,command_id,action,answers) VALUES(${learning.id},1,gen_random_uuid(),'submit',${db.json(feedback)})`;

    await db`INSERT INTO learning_events(session_id,event_key,kind) VALUES(${learning.id},'start','SESSION_STARTED')`;

    const analyticsPayload={appVersion:'synthetic',reviewedTerms:['ayuda'],cells:[]};

    const [analytics]=await db`INSERT INTO analytics_releases(month,policy,payload,created_by_id) VALUES('2020-01','monthly-cohorts-v1',${db.json(analyticsPayload)},${user.id}) RETURNING id`;

    await db`UPDATE users SET analytics_excluded=true WHERE id=${student.id}`;

    await db`UPDATE assistants SET analytics_excluded=true WHERE id=${assistant.id}`;

    const [ragRun]=await db`INSERT INTO assistant_runs (chat_id,version_id,kind,status,finished_at,retrieval) VALUES (${chat.id},${version.id},'CHAT','COMPLETE',now(),${db.json({policy:{version:'extractive-v1',threshold:0.65,topK:4,maxQuote:1000},status:'no_match',sources:[]})}) RETURNING id`;

    await db`INSERT INTO messages (chat_id,role,content,attachments) VALUES (${chat.id},'user','SYNTHETIC_RESTORE_MESSAGE',${db.json([{type:'synthetic',data:'fixture'}])})`;

    await db`UPDATE messages SET run_id=${ragRun.id} WHERE chat_id=${chat.id}`;

    const [doc]=await db`INSERT INTO assistant_documents (assistant_id,name,type,status) VALUES (${assistant.id},'synthetic.txt','txt','ready') RETURNING id`;

    const vector='['+Array.from({length:768},(_,i)=>i===0?1:0).join(',')+']';

    await db`INSERT INTO document_chunks (document_id,assistant_id,content,embedding) VALUES (${doc.id},${assistant.id},'SYNTHETIC_VECTOR_CONTENT',${vector}::vector)`;

    const originalSource=Buffer.from('SYNTHETIC_ORIGINAL_FOR_RESTORE');

    const [documentVersion]=await db`INSERT INTO document_versions (document_id,number,file_name,sha256,original,file_type,size,provenance,authorized_by_id,model_id,profile_hash,status,extraction_complete,total_chunks) VALUES (${doc.id},1,'synthetic.txt',${createHash('sha256').update(originalSource).digest('hex')},${originalSource},'txt',${originalSource.length},'Procedencia sintética autorizada',${user.id},'synthetic-embedding',${'a'.repeat(64)},'processing',true,1) RETURNING id`;

    await db`UPDATE assistant_documents SET current_version_id=${documentVersion.id},status='processing' WHERE id=${doc.id}`;

    await db`UPDATE document_chunks SET version_id=${documentVersion.id},ordinal=0,section='Líneas 1–1',content_hash=${createHash('sha256').update('SYNTHETIC_VECTOR_CONTENT').digest('hex')},embedding_status='ready' WHERE document_id=${doc.id}`;

    await db`INSERT INTO ingestion_jobs (version_id,status,attempts,lease_token,lease_until) VALUES (${documentVersion.id},'processing',1,gen_random_uuid(),now()-interval '1 second')`;

    await db`INSERT INTO operational_incidents (created_by_id,title,description) VALUES (${user.id},'Incidencia sintética','Comprobación de restauración')`;

    await db`UPDATE inference_control SET capacity=3,paused=true,ingestion_paused=true WHERE id=1`;

    await db`INSERT INTO inference_requests(id,user_id,assistant_id,version_id,chat_id,run_id,kind,state,token,route_key,route_capacity,wait_until,lease_until,provider_id,model_id) VALUES(gen_random_uuid(),${user.id},${assistant.id},${version.id},${chat.id},${ragRun.id},'CHAT','ORPHANED',gen_random_uuid(),${'f'.repeat(64)},1,now(),now()-interval '1 second','configured','synthetic')`;

    await db`INSERT INTO inference_audit(actor_id,action,settings) VALUES(${user.id},'CONFIGURE','{"capacity":3}'::jsonb)`;

    await db`INSERT INTO chat_images(chat_id,run_id,bytes,original_hash,normalized_hash,width,height,ocr) VALUES(${chat.id},${ragRun.id},${Buffer.from('SYNTHETIC_PRIVATE_IMAGE')},${'c'.repeat(64)},${'d'.repeat(64)},10,20,'{"engine":"synthetic","text":"SYNTHETIC_OCR_RESTORE","words":[]}'::jsonb)`;
    await db`UPDATE document_versions SET ocr_data='{"reviewedBy":"synthetic","pages":[]}'::jsonb WHERE id=${documentVersion.id}`;
    await fs.mkdir(assetsDirectory);

    const avatar=Buffer.from('synthetic-avatar-not-a-real-model');

    await fs.writeFile(path.join(assetsDirectory,'fixture.glb'),avatar);

    const result=await createBackup({url:target.href,directory,assetsDirectory,version:'synthetic',driver,container});

    const manifest=await verifyBackup(result.folder);

    check('copia con inventario de tablas y avatar',manifest.tables.messages==='1'&&manifest.files.some(f=>f.path==='assets/fixture.glb'));

    const checks=async sql=>{
        const [image]=await sql`SELECT bytes,original_hash,ocr,width,height FROM chat_images`;
        check('restauración conserva imagen privada, huella y transcripción OCR',Buffer.from(image.bytes).toString()==='SYNTHETIC_PRIVATE_IMAGE'&&image.ocr.text==='SYNTHETIC_OCR_RESTORE'&&image.original_hash==='c'.repeat(64)&&image.width===10&&image.height===20);
        await assert.rejects(sql`UPDATE document_versions SET ocr_data='{}'::jsonb WHERE id=${documentVersion.id}`);check('revisión OCR permanece inmutable tras restaurar',true);


        const [control]=await sql`SELECT * FROM inference_control WHERE id=1`;

        const [reservation]=await sql`SELECT state,route_capacity FROM inference_requests`;

        const [audit]=await sql`SELECT settings FROM inference_audit`;

        check('restauración conserva drenaje, pausa, reserva huérfana y auditoría',control.capacity===3&&control.paused&&control.ingestion_paused&&reservation.state==='ORPHANED'&&reservation.route_capacity===1&&audit.settings.capacity===3);



        const [published]=await sql`SELECT payload FROM analytics_releases WHERE id=${analytics.id}`;

        check('se restaura la publicación de indicadores y su vocabulario',published.payload.reviewedTerms[0]==='ayuda');

        const [exclusions]=await sql`SELECT u.analytics_excluded AS user_excluded,a.analytics_excluded AS assistant_excluded FROM users u CROSS JOIN assistants a WHERE u.id=${student.id} AND a.id=${assistant.id}`;

        check('se restauran las exclusiones de prueba de cuentas y asistentes',exclusions.user_excluded&&exclusions.assistant_excluded);

        await assert.rejects(sql`UPDATE analytics_releases SET payload='{}'::jsonb WHERE id=${analytics.id}`);check('la inmutabilidad de indicadores se conserva tras restaurar',true);

        const [survey]=await sql`SELECT s.answers,s.group_ids,s.version_id,r.revision,(SELECT count(*)::int FROM learning_events WHERE session_id=s.id) AS events FROM learning_sessions s JOIN learning_feedback_revisions r ON r.session_id=s.id WHERE s.id=${learning.id}`;

        check('se restauran encuesta, revisión, contexto e indicadores mínimos',survey.answers.comment==='SYNTHETIC_FEEDBACK_RESTORE'&&survey.group_ids[0]===group.id&&survey.version_id===version.id&&survey.revision===1&&survey.events===1);

        await assert.rejects(sql`UPDATE learning_feedback_revisions SET answers='{}'::jsonb WHERE session_id=${learning.id}`);check('historial de encuesta sigue inmutable tras restaurar',true);

        const [message]=await sql`SELECT content,attachments,run_id FROM messages`;

        const [ragEvidence]=await sql`SELECT id,retrieval FROM assistant_runs WHERE id=${ragRun.id}`;

        check('se restauran evidencia documental y vínculo con el mensaje',ragEvidence.retrieval.policy.version==='extractive-v1'&&ragEvidence.retrieval.status==='no_match'&&message.run_id===ragEvidence.id);

        await assert.rejects(sql`UPDATE assistant_runs SET retrieval='{}'::jsonb WHERE id=${ragRun.id}`);check('evidencia documental sigue inmutable tras restaurar',true);

        const [chunk]=await sql`SELECT content,embedding::text AS embedding FROM document_chunks`;

        const [account]=await sql`SELECT username,password_hash FROM users WHERE username='restore_fixture'`;

        check('se restauran mensajes y adjuntos completos',message.content==='SYNTHETIC_RESTORE_MESSAGE'&&message.attachments[0].data==='fixture');

        check('se restauran los vectores y su contenido',chunk.content==='SYNTHETIC_VECTOR_CONTENT'&&chunk.embedding===vector);

        const [curriculum]=await sql`SELECT a.activity_id,g.is_active,g.course_id,(SELECT count(*)::int FROM student_group_members WHERE group_id=g.id) AS members FROM assistant_group_access ga JOIN student_groups g ON g.id=ga.group_id JOIN assistants a ON a.id=ga.assistant_id`;

        check('se restauran contexto curricular, grupo y matrícula',curriculum.activity_id===activity.id&&curriculum.course_id===course.id&&curriculum.is_active&&curriculum.members===1);

        const [history]=await sql`SELECT v.config,c.assistant_version_id,(SELECT count(*)::int FROM assistant_reviews WHERE version_id=v.id) AS reviews,(SELECT count(*)::int FROM assistant_runs WHERE version_id=v.id) AS runs FROM assistant_versions v JOIN chats c ON c.assistant_version_id=v.id`;

        check('se restauran versiones, configuración, revisiones y ejecuciones',history.config.initialMessage==='Saludo de restauración'&&history.assistant_version_id===version.id&&history.reviews===1&&history.runs===1);

        await assert.rejects(sql`UPDATE assistant_versions SET config='{}'::jsonb WHERE id=${version.id}`);check('la inmutabilidad se conserva tras restaurar',true);

        const [source]=await sql`SELECT v.original,v.sha256,v.provenance,j.status,j.attempts,j.lease_until,(SELECT count(*)::int FROM document_chunks WHERE version_id=v.id AND embedding_status='ready') AS checkpoints FROM document_versions v JOIN ingestion_jobs j ON j.version_id=v.id`;

        check('se restauran originales privados, procedencia y trabajo recuperable',Buffer.from(source.original).equals(originalSource)&&source.sha256===createHash('sha256').update(originalSource).digest('hex')&&source.status==='processing'&&source.attempts===1&&source.checkpoints===1&&new Date(source.lease_until)<new Date());

        await assert.rejects(sql`UPDATE document_versions SET original='forged'::bytea WHERE id=${documentVersion.id}`);check('la procedencia documental permanece protegida tras restaurar',true);

        const [avatar]=await sql`SELECT bytes,sha256,license FROM avatar_assets WHERE id=${privateAvatar.id}`;
        check('restauración conserva modelo privado y licencia',Buffer.from(avatar.bytes).equals(privateAvatarBytes)&&avatar.sha256===createHash('sha256').update(privateAvatarBytes).digest('hex')&&avatar.license==='CC0');
        await assert.rejects(sql`UPDATE avatar_assets SET bytes='forged'::bytea WHERE id=${privateAvatar.id}`);check('modelo restaurado mantiene inmutabilidad',true);
        const [legacy]=await sql`SELECT original,sha256 FROM avatar_legacy_imports WHERE id=${legacyOriginal.id}`;
        check('restauración conserva original legado privado',Buffer.from(legacy.original).equals(privateAvatarBytes)&&legacy.sha256===createHash('sha256').update(privateAvatarBytes).digest('hex'));
        const [correction]=await sql`SELECT candidate,sha256,report FROM avatar_legacy_corrections WHERE id=${legacyCorrection.id}`;
        check('restauración conserva revisión técnica y su informe',correction.candidate.equals(privateAvatarBytes)&&correction.sha256===createHash('sha256').update(privateAvatarBytes).digest('hex')&&correction.report.summary==='Synthetic correction backup');
        await assert.rejects(sql`DELETE FROM avatar_legacy_corrections WHERE id=${legacyCorrection.id}`);check('revisión restaurada sigue inmutable',true);
        await assert.rejects(sql`UPDATE avatar_legacy_imports SET original='changed'::bytea WHERE id=${legacyOriginal.id}`);check('original legado restaurado sigue inmutable',true);
        check('se conserva la cuenta y su hash',account.username==='restore_fixture'&&account.password_hash==='synthetic-not-a-login');

    };

    const report=await restoreDrill({url:target.href,folder:result.folder,directory,driver,container,verifyRestored:checks});

    check('restauración verificada y medida',report.status==='ok'&&report.assets===1&&report.tables===Object.keys(manifest.tables).length&&report.durationMs>0);

    await fs.writeFile(path.join(result.folder,'assets','fixture.glb'),'corrupt');

    await assert.rejects(restoreDrill({url:target.href,folder:result.folder,directory,driver,container}),/integridad/);

    check('copia dañada rechazada antes de restaurar',true);

    await fs.writeFile(path.join(result.folder,'assets','fixture.glb'),avatar);

    assert.throws(()=>safeChild(result.folder,'../outside'));

    assert.throws(()=>safeChild(result.folder,'C:/outside'));

    assert.throws(()=>safeChild(result.folder,'assets\\..\\outside'));

    check('rutas externas y recorridos de directorio rechazados',true);

    const altered=structuredClone(manifest);altered.files[1].path='../outside';

    await fs.writeFile(path.join(result.folder,'manifest.json'),JSON.stringify(altered));

    await assert.rejects(verifyBackup(result.folder));

    await fs.writeFile(path.join(result.folder,'manifest.json'),JSON.stringify(manifest));

    check('manifiestos manipulados rechazados',true);

    await assert.rejects(restoreDrill({url:target.href,folder:result.folder,directory,driver,container,verifyRestored:()=>{throw Error('simulated verification failure');}}),/simulated/);

    const status=JSON.parse(await fs.readFile(path.join(directory,'status.json'),'utf8'));

    check('fallo de verificación registrado como error',status.restore.status==='error');

    const [original]=await db`SELECT count(*)::int AS count FROM messages`;

    check('la base original conserva sus datos tras éxito y fallo',original.count===1);

    const leftovers=await admin`SELECT datname FROM pg_database WHERE datname LIKE 'mentor_restore_%'`;

    check('ninguna base temporal de restauración queda activa',leftovers.length===0);

    check('los directorios de ensayo se eliminan',!(await fs.readdir(directory)).some(n=>n.startsWith('mentor_restore_')));

    console.log(`Prueba operativa completada: ${count} comprobaciones, sin datos reales ni inferencia.`);

} finally {

    if(db)await db.end({timeout:2});

    if(created&&/^mentor_ops_\d+_[a-f0-9]{12}$/.test(database)&&database!==source.pathname.slice(1)) {

        await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[database]);

        await admin.unsafe(`DROP DATABASE "${database}"`);

    }

    await admin.end({timeout:2});

    const resolved=path.resolve(folder);

    if(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('mentor-ops-'))await fs.rm(resolved,{recursive:true,force:true});

}

