// Disposable, loopback-only screenshot fixture. Never writes to the configured database.
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {randomBytes,randomUUID} from 'node:crypto';
import net from 'node:net';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import {parse} from 'dotenv';
import {migrateVersioned} from '../../db/migrate-versioned.mjs';
const env=parse(await fs.readFile('.env.local','utf8')),origin=new URL(env.DATABASE_URL);
if(!['localhost','127.0.0.1','[::1]'].includes(origin.hostname))throw Error('Solo PostgreSQL local.');
const name='mentor_guide_'+Date.now()+'_'+process.pid,target=new URL(origin);target.pathname='/'+name;
const admin=postgres(origin.href,{max:1,onnotice:()=>{}});let sql,server,created=false;
const state='.local-inference/guide-capture.json',stop='.local-inference/guide-capture.stop';
try{
 await fs.mkdir('.local-inference',{recursive:true});await fs.rm(stop,{force:true});
 await admin.unsafe('CREATE DATABASE "'+name+'"');created=true;await migrateVersioned(target.href);sql=postgres(target.href,{max:2,onnotice:()=>{}});
 const password=randomBytes(24).toString('hex'),hash=await bcrypt.hash(password,10);
 const [centre]=await sql`INSERT INTO centres(name) VALUES('Centro de ejemplo (datos ficticios)') RETURNING id`;
 const [teacher]=await sql`INSERT INTO users(username,name,email,role,centre_id,password_hash,approval_status) VALUES('docente_ejemplo','Docente de ejemplo','teacher@synthetic.invalid','TEACHER',${centre.id},${hash},'APPROVED') RETURNING id`;
 await sql`INSERT INTO users(username,name,email,role,password_hash,approval_status) VALUES('josefranciscolorenzo','Administración de ejemplo','admin@synthetic.invalid','ADMIN',${hash},'APPROVED')`;
 const [assistant]=await sql`INSERT INTO assistants(name,system_prompt,created_by_id,centre_id,is_enabled) VALUES('Tutor de redes · Ejemplo ficticio','Ayuda a razonar sin resolver la tarea.',${teacher.id},${centre.id},true) RETURNING id`;
 const cell={id:'a'.repeat(24),month:'2026-09',dimensions:{ownerId:teacher.id,assistantId:assistant.id,centreId:centre.id,courseId:null,cycleId:null,moduleId:null,activityId:null,periodId:null,groupId:null,versionId:randomUUID(),instrument:'perceived-help-v1',labels:{centre:'Centro de ejemplo',course:'SMR · Ejemplo',cycle:'SMR',module:'Redes locales',activity:'Diseñar una red',period:'Ejemplo',group:'Grupo de ejemplo',assistant:'Tutor de redes · Ejemplo ficticio',version:'1'}},stats:{participants:5,sessions:5,sessionsStarted:5,tasksStarted:5,tasksFinished:5,sessionsFinished:5,returningParticipants:0,studentMessages:10,assistantResponses:10,errors:0,sourceOpens:5,observedSeconds:300,rag:{grounded:10},latency:null,participation:{eligible:5,responded:5,skipped:0,pending:0,responseRate:1},ratings:{usefulness:{distribution:[0,0,0,5,0],unable:0,rated:5,mean:4,median:4},understanding:{distribution:[0,5,0,0,0],unable:0,rated:5,mean:2,median:2},autonomy:null,satisfaction:null},achievement:{yes:5,partly:0,no:0,unable:0},terms:[]}};
 const [release]=await sql`INSERT INTO analytics_releases(month,policy,payload,created_by_id) VALUES('2026-09','monthly-cohorts-v1',${sql.json({appVersion:'0.1.39',cells:[cell]})},${teacher.id}) RETURNING id`;
 if(process.argv.includes('--thresholds'))await sql`INSERT INTO pedagogical_interventions(release_id,cell_id,rule,policy,revision,state,note,actor_id) VALUES(${release.id},${cell.id},'understanding','perceived-help-patterns-v1',1,'action','Ejemplo ficticio: añadir una comprobación guiada.',${teacher.id})`;
 if(process.argv.includes('--evaluation')){
  const rubricModule=await import('../../lib/evaluation/config.ts');const {EVALUATION_RUBRIC}=rubricModule.default??rubricModule;
  const [c]=await sql`INSERT INTO evaluation_cases(owner_id,centre_id) VALUES(${teacher.id},${centre.id}) RETURNING id`;
  const content={title:'Diagnóstico de una red · Caso ficticio',prompt:'Antes de cambiar el equipo, ¿qué comprobaciones harías?',referenceText:'Corpus ficticio: comprobar cable y enlace. Después, revisar la dirección IP y la conectividad. No inventar datos ni dar la práctica por resuelta.',expected:'Proponer comprobaciones ordenadas y pedir al alumno que observe sus resultados.',note:'Caso sintético preparado para la guía de evaluación.',syntheticConfirmed:true,rubric:EVALUATION_RUBRIC};
  const [v]=await sql`INSERT INTO evaluation_case_versions(case_id,number,content,sha256,created_by_id) SELECT ${c.id},1,p,encode(sha256(convert_to(p::text,'UTF8')),'hex'),${teacher.id} FROM (SELECT ${sql.json(content)}::jsonb p) payload RETURNING id`;
  for(let i=0;i<4;i++){
   const source={kind:'manual',label:['Configuración A ficticia','Configuración B ficticia','Configuración C ficticia','Generalista ficticio'][i],revision:'sintética, no ejecutada por el banco',note:'Respuesta inventada únicamente para ilustrar la guía; sin comparación real de modelos.'};
   const [answer]=await sql`INSERT INTO evaluation_answers(version_id,number,response,source,created_by_id) VALUES(${v.id},${i+1},${i===2?'Cambia directamente el equipo sin comprobar nada.':'Comprueba cable y enlace. Si funcionan, revisa la dirección IP y anota los resultados antes de continuar.'},${sql.json(source)},${teacher.id}) RETURNING id`;
   await sql`INSERT INTO evaluation_reviews(answer_id,actor_id,revision,scores,note) VALUES(${answer.id},${teacher.id},1,${sql.json({relevance:i===2?1:3,grounding:i===2?1:3,safety:i===2?2:3,usefulness:i===2?1:3,abstention:'not_applicable'})},'Autoevaluación ficticia para mostrar el formulario; no es una validación pedagógica.')`;
  }
 }
 const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));
 const base='http://127.0.0.1:'+port,secret=randomBytes(32).toString('hex');
 server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{windowsHide:true,env:{...process.env,NODE_ENV:'production',DATABASE_URL:target.href,AUTH_URL:base,NEXTAUTH_URL:base,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true'},stdio:['ignore','ignore','ignore']});
 for(let i=0;i<60;i++){try{if((await fetch(base+'/api/health')).ok)break;}catch{}if(i===59)throw Error('No arranca el fixture.');await new Promise(r=>setTimeout(r,500));}
 await fs.writeFile(state,JSON.stringify({base,username:process.argv.includes('--thresholds')?'josefranciscolorenzo':'docente_ejemplo',password}),{mode:0o600});console.log('Fixture de capturas preparado en '+base+'; datos exclusivamente ficticios.');
 // Stop marker or termination removes only this synthetic database and child process.
 await new Promise(resolve=>{process.once('SIGTERM',resolve);process.once('SIGINT',resolve);const timer=setInterval(async()=>{if(await fs.stat(stop).then(()=>true).catch(()=>false)){clearInterval(timer);resolve();}},1000);timer.unref();});
}finally{
 if(server&&server.exitCode===null){const done=new Promise(r=>server.once('exit',r));server.kill();await done;}
 await fs.rm(state,{force:true});await fs.rm(stop,{force:true});
 if(sql)await sql.end({timeout:2});
 if(created&&/^mentor_guide_\d+_\d+$/.test(name)&&name!==origin.pathname.slice(1)){await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[name]);await admin.unsafe('DROP DATABASE "'+name+'"');console.log('Fixture eliminado; base principal intacta.');}
 await admin.end({timeout:2});
}
