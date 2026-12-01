import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID,randomBytes} from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import {parse} from 'dotenv';
import {migrateVersioned} from '../db/migrate-versioned.mjs';
const config=parse(fs.readFileSync('.env.local','utf8')),source=new URL(config.DATABASE_URL);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(source.hostname));
const name='mentor_learning_'+Date.now()+'_'+process.pid,target=new URL(source);target.pathname='/'+name;
const admin=postgres(source.href,{max:1,onnotice:()=>{}}),cookies=new Map();
let sql,server,created=false,base,count=0;
const check=(label,ok)=>{assert.ok(ok,label);console.log('OK '+(++count)+': '+label);};
const json=(data,method='POST')=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
async function request(actor,path,options={}){
 const jar=cookies.get(actor)??new Map();cookies.set(actor,jar);
 const r=await fetch(base+path,{...options,redirect:'manual',signal:AbortSignal.timeout(25000),headers:{...options.headers,Cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')}});
 for(const line of r.headers.getSetCookie()){const p=line.split(';')[0],i=p.indexOf('=');jar.set(p.slice(0,i),p.slice(i+1));}return r;
}
const password=randomBytes(20).toString('hex'),ids={},centres={},courses={};
async function login(username){const csrf=await(await request(username,'/api/auth/csrf')).json();await request(username,'/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({username:username==='admin'?'josefranciscolorenzo':username,password,csrfToken:csrf.csrfToken,callbackUrl:base+'/es'})});assert.ok((await(await request(username,'/api/auth/session')).json())?.user,username);}
const instrument='perceived-help-v1',answers={usefulness:5,understanding:4,autonomy:null,satisfaction:3,achievement:'partly',comment:'SYNTHETIC_PRIVATE_FEEDBACK'};
const command=(revision,action,data)=>({commandId:randomUUID(),instrument,expectedRevision:revision,action,...(data?{answers:data}:{})});
try{
 await admin.unsafe('CREATE DATABASE "'+name+'"');created=true;await migrateVersioned(target.href);await migrateVersioned(target.href);sql=postgres(target.href,{max:3,onnotice:()=>{}});
 for(const side of ['a','b']){[centres[side]]=await sql`INSERT INTO centres(name) VALUES(${`Centro encuesta ${side}`}) RETURNING id`;[courses[side]]=await sql`INSERT INTO courses(centre_id,name) VALUES(${centres[side].id},'Curso') RETURNING id`;}
 const hash=await bcrypt.hash(password,10);
 for(const [username,role,side] of [['admin','ADMIN',null],['teacher_a','TEACHER','a'],['teacher_a2','TEACHER','a'],['teacher_b','TEACHER','b'],['student_a','STUDENT','a'],['student_a2','STUDENT','a'],['student_b','STUDENT','b'],...Array.from({length:12},(_,i)=>['load_'+i,'STUDENT','a'])]){
  const [u]=await sql`INSERT INTO users(username,email,name,role,centre_id,course_id,password_hash,approval_status) VALUES(${username==='admin'?'josefranciscolorenzo':username},${username+'@synthetic.invalid'},${username},${role},${side?centres[side].id:null},${role==='STUDENT'?courses[side].id:null},${hash},'APPROVED') RETURNING id`;ids[username]=u.id;
 }
 const [period]=await sql`INSERT INTO academic_periods(centre_id,name,starts_on,ends_on) VALUES(${centres.a.id},'Periodo','2026-09-01','2027-06-30') RETURNING id`;
 const [module]=await sql`INSERT INTO curricular_modules(course_id,name) VALUES(${courses.a.id},'Módulo') RETURNING id`;
 const [activity]=await sql`INSERT INTO academic_activities(module_id,period_id,created_by_id,name) VALUES(${module.id},${period.id},${ids.teacher_a},'Actividad') RETURNING id`;
 const [group]=await sql`INSERT INTO student_groups(name,centre_id,course_id,period_id,created_by_id,is_active) VALUES('Grupo',${centres.a.id},${courses.a.id},${period.id},${ids.teacher_a},true) RETURNING id`;
 await sql`INSERT INTO student_group_members(group_id,user_id) VALUES(${group.id},${ids.student_a})`;
 async function assistant(withActivity=true){
  const [a]=await sql`INSERT INTO assistants(name,system_prompt,created_by_id,centre_id,course_id,activity_id,is_public,is_enabled,workflow_status) VALUES('Asistente sintético','Prueba',${ids.teacher_a},${centres.a.id},${courses.a.id},${withActivity?activity.id:null},1,true,'PUBLISHED') RETURNING id`;
  const cfg={name:'Asistente sintético',description:null,systemPrompt:'Prueba',centreId:centres.a.id,courseId:courses.a.id,activityId:withActivity?activity.id:null,isPublic:true,temperature:.1,avatar:null,purpose:'Prueba',level:'Prueba',helpStyle:'Prueba',limitations:'Prueba',sourceNotes:'Sin fuentes',initialMessage:'Hola',providerId:'configured',modelId:'synthetic',modelRevision:null,retrievalMode:'required',retrievalPolicy:'extractive-v1',retrievalSources:[]};
  const [v]=await sql`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES(${a.id},1,${sql.json(cfg)},${ids.teacher_a}) RETURNING id`;
  await sql`UPDATE assistants SET latest_version_id=${v.id},published_version_id=${v.id} WHERE id=${a.id}`;
  await sql`INSERT INTO assistant_reviews(assistant_id,version_id,actor_id,action,note) VALUES(${a.id},${v.id},${ids.admin},'PUBLISH','Publicación sintética')`;
  return {...a,version:v.id};
 }
 const a=await assistant(),general=await assistant(false);
 await sql`INSERT INTO assistant_group_access(group_id,assistant_id,granted_by_id) VALUES(${group.id},${a.id},${ids.teacher_a})`;
 async function chat(user,asst=a,hasMessage=true){const [c]=await sql`INSERT INTO chats(user_id,assistant_id,assistant_version_id) VALUES(${ids[user]},${asst.id},${asst.version}) RETURNING id`;if(hasMessage)await sql`INSERT INTO messages(chat_id,role,content) VALUES(${c.id},'user','SYNTHETIC_CHAT_NOT_TELEMETRY')`;return c.id;}
 const c=await chat('student_a'),c2=await chat('student_a2'),noActivity=await chat('student_a',general),greeting=await chat('student_a',a,false);
 const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));base='http://127.0.0.1:'+port;
 const secret=randomBytes(32).toString('hex');
 server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{windowsHide:true,env:{...process.env,NODE_ENV:'production',DATABASE_URL:target.href,AUTH_URL:base,NEXTAUTH_URL:base,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true',ASSISTANT_PROVIDERS_JSON:JSON.stringify([{id:'configured',label:'Synthetic',baseURL:'http://127.0.0.1:9/v1',models:[{id:'synthetic',label:'Synthetic',revision:null}]}])},stdio:['ignore','pipe','pipe']});server.stdout.on('data',()=>{});let errors='';server.stderr.on('data',b=>{errors=(errors+b).slice(-8000);});
 for(let i=0;i<60;i++){try{if((await request('anon','/api/health')).ok)break;}catch{}if(i===59)throw Error('Servidor sintético no disponible');await new Promise(r=>setTimeout(r,500));}
 for(const username of Object.keys(ids))await login(username);
 const path='/api/chat/'+c+'/feedback';
 check('encuesta no pública',(await request('anon',path)).status===401);
 for(const user of ['teacher_a','teacher_a2','teacher_b','student_a2','student_b','admin'])check(user+' no lee respuesta individual ajena',[403,404].includes((await request(user,path)).status));
 check('saludo sin mensaje no es elegible',(await request('student_a','/api/chat/'+greeting+'/feedback')).status===409);
 const idle=await request('student_a','/api/chat/'+greeting+'/feedback',json({eventId:randomUUID(),kind:'active'},'PATCH'));
 check('observar antes del primer mensaje es válido y no crea sesión',idle.ok&&(await idle.json()).accepted===false
  &&(await sql`SELECT id FROM learning_sessions WHERE chat_id=${greeting}`).length===0);
 let r=await request('student_a',path),s=await r.json();check('sesión de actividad creada por servidor',r.ok&&s.context==='activity'&&s.status==='OPEN'&&s.revision===0);
 let [snapshot]=await sql`SELECT * FROM learning_sessions WHERE chat_id=${c}`;check('snapshot curricular y grupos no proceden del cliente',snapshot.activity_id===activity.id&&snapshot.module_id===module.id&&snapshot.period_id===period.id&&snapshot.course_id===courses.a.id&&snapshot.group_ids[0]===group.id&&snapshot.version_id===a.version);
 check('ámbito inyectado rechazado',(await request('student_a',path,json({...command(0,'finish'),centreId:centres.b.id}))).status===400);
 check('instrumento inventado rechazado',(await request('student_a',path,json({...command(0,'finish'),instrument:'v2'}))).status===400);
 const finish=command(0,'finish');const finishResults=await Promise.all([request('student_a',path,json(finish)),request('student_a',path,json(finish))]);check('doble clic de finalización idempotente',finishResults.every(r=>r.ok));s=await(await request('student_a',path)).json();check('fin explícito conserva chat abierto y revisión única',s.revision===1&&s.finishedAt&&s.status==='OPEN');
 const draft=command(1,'draft',answers);r=await request('student_a',path,json(draft));s=await r.json();check('borrador guardado sin contar respuesta',r.ok&&s.status==='DRAFT'&&s.revision===2&&s.answers.autonomy===null);
 const submit=command(2,'submit',answers);r=await request('student_a',path,json(submit));s=await r.json();check('envío confirmado',r.ok&&s.status==='SUBMITTED'&&s.revision===3);
 check('reintento de envío no duplica',(await request('student_a',path,json(submit))).ok);
 check('ID repetido con datos diferentes no altera respuesta',(await request('student_a',path,json({...submit,answers:{...answers,usefulness:1}}))).status===409);
 check('envío ordinario no pisa encuesta enviada',(await request('student_a',path,json(command(3,'submit',answers)))).status===409);
 const corrections=await Promise.all([request('student_a',path,json(command(3,'correct',{...answers,usefulness:2}))),request('student_a',path,json(command(3,'correct',{...answers,usefulness:3})))]);check('correcciones simultáneas detectan conflicto',corrections.map(r=>r.status).sort().join(',')==='200,409');
 s=await(await request('student_a',path)).json();check('corrección explícita genera una revisión adicional',s.revision===4&&s.status==='SUBMITTED');
 const revisions=await sql`SELECT * FROM learning_feedback_revisions WHERE session_id=${snapshot.id} ORDER BY revision`;check('historial conserva envío y borrador originales',revisions.length===4&&revisions[1].answers.usefulness===5&&revisions[2].answers.usefulness===5);
 await assert.rejects(sql`UPDATE learning_feedback_revisions SET action='skip' WHERE session_id=${snapshot.id}`);check('inmutabilidad de revisiones en SQL',true);
 let gs=await(await request('student_a','/api/chat/'+noActivity+'/feedback')).json();check('sesión sin actividad no inventa entrega',gs.context==='session');
 r=await request('student_a','/api/chat/'+noActivity+'/feedback',json(command(0,'skip')));check('omitir es voluntario y no respuesta',(await r.json()).status==='SKIPPED');
 r=await request('student_a','/api/chat/'+noActivity+'/feedback',json(command(1,'submit',{...answers,usefulness:null,understanding:null,autonomy:null,satisfaction:null,achievement:'unable',comment:''})));check('puede responder después de omitir con no valoración explícita',r.ok);
 let absent=await(await request('student_a2','/api/chat/'+c2+'/feedback')).json();check('ausencia permanece pendiente',absent.status==='OPEN'&&!absent.answers&&!absent.finishedAt);
 const obs={eventId:randomUUID(),kind:'active'};await request('student_a2','/api/chat/'+c2+'/feedback',json(obs,'PATCH'));
 await sql`UPDATE learning_sessions SET last_seen_at=now()-interval '15 seconds' WHERE chat_id=${c2}`;
 const obs2={eventId:randomUUID(),kind:'active'};await request('student_a2','/api/chat/'+c2+'/feedback',json(obs2,'PATCH'));await request('student_a2','/api/chat/'+c2+'/feedback',json(obs2,'PATCH'));
 let [clock]=await sql`SELECT observed_seconds FROM learning_sessions WHERE chat_id=${c2}`;check('heartbeat contabiliza intervalo y deduplica',clock.observed_seconds>=15&&clock.observed_seconds<=16);
 await sql`UPDATE learning_sessions SET last_seen_at=now()-interval '1 hour' WHERE chat_id=${c2}`;
 await request('student_a2','/api/chat/'+c2+'/feedback',json({eventId:randomUUID(),kind:'active'},'PATCH'));let [clock2]=await sql`SELECT observed_seconds FROM learning_sessions WHERE chat_id=${c2}`;check('ausencia no se convierte en tiempo de estudio',clock2.observed_seconds===clock.observed_seconds);
 await request('student_a2','/api/chat/'+c2+'/feedback',json({eventId:randomUUID(),kind:'pause'},'PATCH'));check('pausa limpia el reloj',(await sql`SELECT last_seen_at FROM learning_sessions WHERE chat_id=${c2}`)[0].last_seen_at===null);
 const summaryPath='/api/assistants/'+a.id+'/feedback';
 for(const u of ['student_a','teacher_a2','teacher_b'])check('resumen restringido para '+u,[403,404].includes((await request(u,summaryPath)).status));
 for(const u of ['teacher_a','admin']){r=await request(u,summaryPath);const result=await r.json(),row=result.instruments[0];check('denominadores vigentes para '+u,r.ok&&row.eligible===2&&row.responded===1&&row.pending===1&&row.skipped===0&&row.finished===1&&!JSON.stringify(result).includes('SYNTHETIC_PRIVATE'));}
 await sql`UPDATE learning_sessions SET instrument='historical-instrument-v0' WHERE chat_id=${c2}`;r=await request('student_a2','/api/chat/'+c2+'/feedback',json(command(0,'submit',answers)));check('cambio de instrumento no reinterpreta respuesta',r.status===409);r=await request('teacher_a',summaryPath);check('resumen separa instrumentos',(await r.json()).instruments.length===2);await sql`UPDATE learning_sessions SET instrument=${instrument} WHERE chat_id=${c2}`;
 const loadChats=await Promise.all(Array.from({length:12},(_,i)=>chat('load_'+i)));const loadResults=await Promise.all(loadChats.map((id,i)=>request('load_'+i,'/api/chat/'+id+'/feedback')));check('12 sesiones concurrentes sin bloqueo del pool',loadResults.every(r=>r.ok));
 r=await request('student_a','/api/chat',json({assistantId:a.id,chatId:c,messages:[{role:'user',content:'Consulta sintética sin fuente'}]}));await r.text();check('finalizar/valorar no bloquea conversación',r.ok);
 const events=await sql`SELECT kind,result,duration_ms FROM learning_events WHERE session_id=${snapshot.id}`;check('eventos de mensaje y resultado RAG sin evidencia',events.some(e=>e.kind==='STUDENT_MESSAGE')&&events.some(e=>e.kind==='RAG_RESULT'&&e.result==='no_sources')&&events.some(e=>e.kind==='ASSISTANT_RESPONSE'&&e.duration_ms>=0));
 const [privacy]=await sql`SELECT string_agg(row_to_json(e)::text,'') AS text FROM learning_events e`;check('telemetría no copia chat ni comentarios',!privacy.text.includes('SYNTHETIC_PRIVATE')&&!privacy.text.includes('SYNTHETIC_CHAT_NOT_TELEMETRY'));
 for(const locale of ['es','en']){r=await request('student_a','/'+locale+'/chat/'+a.id+'?chatId='+c);const html=await r.text();check('botón alumno '+locale,r.ok&&html.includes(locale==='es'?'valorar la ayuda':'rate session help'));r=await request('teacher_a','/'+locale+'/teacher/assistants/'+a.id);check('resumen docente '+locale,r.ok&&(await r.text()).includes(locale==='es'?'Cuestionario voluntario':'Voluntary help'));}
 await sql`UPDATE assistants SET is_enabled=false WHERE id=${a.id}`;check('asistente desactivado bloquea lectura y escritura',(await request('student_a',path)).status===404&&(await request('student_a',path,json(command(4,'correct',answers)))).status===404);await sql`UPDATE assistants SET is_enabled=true WHERE id=${a.id}`;
 await sql`UPDATE users SET approval_status='PENDING' WHERE id=${ids.student_a}`;check('revocación invalida sesión existente',(await request('student_a',path)).status===401);await sql`UPDATE users SET approval_status='APPROVED' WHERE id=${ids.student_a}`;await login('student_a');
 await sql`UPDATE users SET centre_id=${centres.b.id},course_id=${courses.b.id} WHERE id=${ids.student_a}`;check('traslado de centro bloquea histórico y encuesta',(await request('student_a',path)).status===404);await sql`UPDATE users SET centre_id=${centres.a.id},course_id=${courses.a.id} WHERE id=${ids.student_a}`;
 await sql`UPDATE users SET approval_status='PENDING' WHERE id=${ids.teacher_a}`;check('docente revocado no consulta resumen',(await request('teacher_a',summaryPath)).status===401);
 console.log('S-A: '+count+' comprobaciones HTTP/SQL con datos exclusivamente sintéticos.');
}finally{
 if(server&&server.exitCode===null){const done=new Promise(r=>server.once('exit',r));server.kill();await done;}
 if(sql)await sql.end({timeout:2});
 if(created&&/^mentor_learning_\d+_\d+$/.test(name)&&name!==source.pathname.slice(1)){await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[name]);await admin.unsafe('DROP DATABASE "'+name+'"');console.log('Base sintética eliminada.');}
 await admin.end({timeout:2});
}
