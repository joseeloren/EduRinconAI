import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import {parse} from 'dotenv';
import {migrateVersioned} from '../db/migrate-versioned.mjs';
import {interventionCases} from './pedagogy/intervention-cases.mjs';
import {guideHttpCases} from './guide/http-cases.mjs';
import {evaluationCases} from './pedagogy/evaluation-cases.mjs';
const config=parse(fs.readFileSync('.env.local','utf8')),origin=new URL(config.DATABASE_URL);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const name='mentor_analytics_'+Date.now()+'_'+process.pid,target=new URL(origin);target.pathname='/'+name;
const admin=postgres(origin.href,{max:1,onnotice:()=>{}}),jars=new Map(),ids={};let sql,server,created=false,base,count=0;
const check=(label,ok)=>{assert.ok(ok,label);console.log('OK '+(++count)+': '+label);};
const json=data=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
const now=new Date(),month=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1)).toISOString().slice(0,7),current=now.toISOString().slice(0,7);
const at=month+'-15T12:00:00Z',late=now.toISOString(),password=randomBytes(24).toString('hex');
async function request(actor,path,options={}){const jar=jars.get(actor)??new Map();jars.set(actor,jar);const r=await fetch(base+path,{...options,redirect:'manual',signal:AbortSignal.timeout(30000),headers:{...options.headers,Cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')}});for(const line of r.headers.getSetCookie()){const p=line.split(';')[0],i=p.indexOf('=');jar.set(p.slice(0,i),p.slice(i+1));}return r;}
async function login(actor){const csrf=await(await request(actor,'/api/auth/csrf')).json();await request(actor,'/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({username:actor==='admin'?'josefranciscolorenzo':actor,password,csrfToken:csrf.csrfToken,callbackUrl:base+'/es'})});assert.ok((await(await request(actor,'/api/auth/session')).json())?.user);}
try{
 await admin.unsafe('CREATE DATABASE "'+name+'"');created=true;await migrateVersioned(target.href);await migrateVersioned(target.href);sql=postgres(target.href,{max:3,onnotice:()=>{}});
 const [centreA]=await sql`INSERT INTO centres(name) VALUES('ANALYTICS_CENTRE_A') RETURNING id`,[centreB]=await sql`INSERT INTO centres(name) VALUES('ANALYTICS_CENTRE_B') RETURNING id`;
 const [family]=await sql`INSERT INTO professional_families(name) VALUES('Familia') RETURNING id`,[cycle]=await sql`INSERT INTO training_cycles(family_id,name) VALUES(${family.id},'Ciclo') RETURNING id`;
 const [courseA]=await sql`INSERT INTO courses(centre_id,cycle_id,name) VALUES(${centreA.id},${cycle.id},'Curso A') RETURNING id`,[courseB]=await sql`INSERT INTO courses(centre_id,name) VALUES(${centreB.id},'Curso B') RETURNING id`;
 const hash=await bcrypt.hash(password,10);
 for(const [user,role,centre,course] of [['admin','ADMIN',null,null],['teacher_a','TEACHER',centreA.id,null],['teacher_a2','TEACHER',centreA.id,null],['teacher_b','TEACHER',centreB.id,null],...Array.from({length:11},(_,i)=>['student_a'+i,'STUDENT',centreA.id,courseA.id]),...Array.from({length:5},(_,i)=>['student_b'+i,'STUDENT',centreB.id,courseB.id])]){
  const [row]=await sql`INSERT INTO users(username,email,name,role,centre_id,course_id,password_hash,approval_status) VALUES(${user==='admin'?'josefranciscolorenzo':user},${user+'@synthetic.invalid'},${user},${role},${centre},${course},${hash},'APPROVED') RETURNING id`;ids[user]=row.id;
 }
 await sql`UPDATE users SET analytics_excluded=true WHERE id=${ids.student_a10}`;
 const [period]=await sql`INSERT INTO academic_periods(centre_id,name,starts_on,ends_on) VALUES(${centreA.id},'Periodo','2020-01-01','2099-12-31') RETURNING id`;
 const [module]=await sql`INSERT INTO curricular_modules(course_id,name) VALUES(${courseA.id},'Módulo') RETURNING id`,[activity]=await sql`INSERT INTO academic_activities(module_id,period_id,created_by_id,name) VALUES(${module.id},${period.id},${ids.teacher_a},'Actividad') RETURNING id`;
 const group='00000000-0000-4000-8000-000000000001',extraGroup='00000000-0000-4000-8000-000000000002',smallGroup='00000000-0000-4000-8000-000000000003';
 for(const [id,label] of [[group,'Grupo principal'],[extraGroup,'Grupo secundario'],[smallGroup,'HIDDEN_SMALL_GROUP']])await sql`INSERT INTO student_groups(id,name,centre_id,course_id,period_id,created_by_id,is_active) VALUES(${id},${label},${centreA.id},${courseA.id},${period.id},${ids.teacher_a},true)`;
 async function assistant(owner,centre,course,synthetic=false){const [a]=await sql`INSERT INTO assistants(name,system_prompt,created_by_id,centre_id,course_id,is_enabled) VALUES(${owner+'_ASSISTANT'+(synthetic?'_SYNTHETIC':'')},'SYNTHETIC_PROMPT',${ids[owner]},${centre},${course},true) RETURNING id`;const cfg={name:'Example',description:null,systemPrompt:'SYNTHETIC_PROMPT',centreId:centre,courseId:course,activityId:owner==='teacher_a'?activity.id:null,isPublic:true,temperature:.1,avatar:null,purpose:'Prueba',level:'Prueba',helpStyle:'Prueba',limitations:synthetic?'PRUEBA SINTÉTICA. Fixture':'Prueba',sourceNotes:'Prueba',initialMessage:'Hola',providerId:'configured',modelId:'synthetic',modelRevision:null,retrievalMode:'disabled'};const [v]=await sql`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES(${a.id},1,${sql.json(cfg)},${ids[owner]}) RETURNING id`;await sql`UPDATE assistants SET latest_version_id=${v.id},published_version_id=${v.id} WHERE id=${a.id}`;return {...a,version:v.id,owner,centre,course};}
 const a=await assistant('teacher_a',centreA.id,courseA.id),a2=await assistant('teacher_a2',centreA.id,courseA.id),b=await assistant('teacher_b',centreB.id,courseB.id),synthetic=await assistant('teacher_a',centreA.id,courseA.id,true);
 // Simulate an upgraded legacy installation only inside this disposable fixture.
 await sql`DELETE FROM _app_migrations WHERE name='0010_educational_analytics.sql'`;await migrateVersioned(target.href);
 check('migración identifica material sintético sin alterar la ficha',(await sql`SELECT analytics_excluded FROM assistants WHERE id=${synthetic.id}`)[0].analytics_excluded&&(await sql`SELECT config FROM assistant_versions WHERE id=${synthetic.version}`)[0].config.limitations.startsWith('PRUEBA SINTÉTICA.'));
 const original={usefulness:5,understanding:5,autonomy:null,satisfaction:5,achievement:'yes',comment:'ayuda AYUDA ayuda útil usuario@correo.invalid https://claridad.invalid 612345678 PRIVATE_COMMENT',wordCloudConsent:true};
 async function session(asst,user,index,{groups=[],action='submit',time=at,consent=true,error=false,startedAt=time}={}){
  const [chat]=await sql`INSERT INTO chats(user_id,assistant_id,assistant_version_id) VALUES(${ids[user]},${asst.id},${asst.version}) RETURNING id`;
  const answers={...original,wordCloudConsent:consent};
  const [s]=await sql`INSERT INTO learning_sessions(chat_id,student_id,assistant_id,version_id,centre_id,course_id,activity_id,module_id,period_id,group_ids,instrument,status,revision,answers,started_at,finished_at) VALUES(${chat.id},${ids[user]},${asst.id},${asst.version},${asst.centre},${asst.course},${asst.owner==='teacher_a'?activity.id:null},${asst.owner==='teacher_a'?module.id:null},${asst.owner==='teacher_a'?period.id:null},${sql.json(groups)},'perceived-help-v1',${action==='submit'?'SUBMITTED':'OPEN'},${action==='submit'?1:0},${action==='submit'?sql.json(answers):null},${startedAt}::timestamp,${action==='submit'?time:null}::timestamp) RETURNING id`;
  if(action==='submit')await sql`INSERT INTO learning_feedback_revisions(session_id,revision,command_id,action,answers,created_at) VALUES(${s.id},1,gen_random_uuid(),'submit',${sql.json(answers)},${time}::timestamp)`;
  for(const [key,kind,result,duration,seconds] of [['m','STUDENT_MESSAGE',null,null,0],['r',error?'ERROR':'ASSISTANT_RESPONSE',error?'ERROR':'COMPLETE',(index+1)*100,0],['rag','RAG_RESULT',error?'model_unavailable':'grounded',null,0],['active','ACTIVE_OBSERVED',null,null,15],['source','SOURCE_OPENED',null,null,0]])await sql`INSERT INTO learning_events(session_id,event_key,kind,result,duration_ms,observed_seconds,created_at) VALUES(${s.id},${key},${kind},${result},${duration},${seconds},${time}::timestamp)`;
  return s;
 }
 const main=[];for(let i=0;i<10;i++)main.push(await session(a,'student_a'+i,i,{groups:[extraGroup,group],action:i<5?'submit':'none',error:i===9}));main.push(await session(a,'student_a0',10,{groups:[group,extraGroup]}));
 for(let i=0;i<4;i++)await session(a,'student_a'+i,i,{groups:[smallGroup]});
 for(let i=0;i<5;i++){await session(a2,'student_a'+i,i,{startedAt:'2020-01-01T00:00:00Z'});await session(b,'student_b'+i,i);await session(synthetic,'student_a'+i,i,{groups:[group]});}
 await session(a,'student_a10',99,{groups:[group]});await session(a,'teacher_a',99,{groups:[group]});await session(a,'student_a0',99,{groups:[group],time:late});
 // A correction after the monthly cutoff must not rewrite the previous month's scores.
 await sql`INSERT INTO learning_feedback_revisions(session_id,revision,command_id,action,answers,created_at) VALUES(${main[0].id},2,gen_random_uuid(),'correct',${sql.json({...original,satisfaction:1,wordCloudConsent:false})},${late}::timestamp)`;
 await sql`UPDATE learning_sessions SET revision=2,answers=${sql.json({...original,satisfaction:1})} WHERE id=${main[0].id}`;
 const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));base='http://127.0.0.1:'+port;
 const secret=randomBytes(32).toString('hex');server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{windowsHide:true,env:{...process.env,NODE_ENV:'production',DATABASE_URL:target.href,AUTH_URL:base,NEXTAUTH_URL:base,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true'},stdio:['ignore','pipe','pipe']});server.stdout.on('data',()=>{});server.stderr.on('data',()=>{});
 for(let i=0;i<60;i++){try{if((await request('anon','/api/health')).ok)break;}catch{}if(i===59)throw Error('No se inició el servidor sintético');await new Promise(r=>setTimeout(r,500));}
 for(const actor of ['admin','teacher_a','teacher_a2','teacher_b','student_a0'])await login(actor);
 const params='?from='+month+'&to='+month,path='/api/analytics'+params;
 check('panel API no es público',(await request('anon',path)).status===401);check('alumno no consulta analítica',(await request('student_a0',path)).status===403);
 check('docente no administra exclusiones',(await request('teacher_a','/api/analytics/control')).status===403);
 for(const data of [{action:'publish',month:current,reviewedTerms:[],reviewConfirmed:true},{action:'publish',month,reviewedTerms:['PRIVATE_COMMENT'],reviewConfirmed:true},{action:'publish',month,reviewedTerms:['ayuda'],reviewConfirmed:false}])check('publicación exige mes cerrado y revisión válida',(await request('admin','/api/analytics',json(data))).status===400);
 const publication={action:'publish',month,reviewedTerms:['ayuda','útil'],reviewConfirmed:true};
 check('docente no publica informes',(await request('teacher_a','/api/analytics',json(publication))).status===403);
 const results=await Promise.all([request('admin','/api/analytics',json(publication)),request('admin','/api/analytics',json(publication))]);check('publicación concurrente idempotente',results.every(r=>r.ok)&&(await sql`SELECT count(*)::int n FROM analytics_releases`)[0].n===1);
 let r=await request('teacher_a',path),report=await r.json();check('docente recibe solo su cohorte publicable',r.ok&&report.cells.length===1&&report.cells[0].dimensions.assistantId===a.id);
 const cell=report.cells[0],stats=cell.stats;
 check('totales exactos y exclusiones aplicadas',stats.participants===10&&stats.sessions===11&&stats.tasksStarted===11&&stats.tasksFinished===6&&stats.returningParticipants===1&&stats.studentMessages===11&&stats.assistantResponses===10&&stats.errors===1&&stats.sourceOpens===11&&stats.observedSeconds===165);
 check('percentiles y estados RAG exactos',stats.latency.p50===600&&stats.latency.p95===1050&&stats.rag.grounded===10&&stats.rag.model_unavailable===1);
 check('denominador de sesiones y correcciones sin duplicar',stats.participation.eligible===11&&stats.participation.responded===6&&stats.participation.pending===5&&stats.participation.responseRate===6/11);
 check('cierre usa la revisión anterior al corte mensual',stats.ratings.satisfaction.mean===5&&stats.ratings.satisfaction.rated===6&&stats.ratings.autonomy.unable===6);
 check('nube cuenta presencia por participante, no repetición',stats.terms.some(t=>t.term==='ayuda'&&t.participants===5)&&stats.terms.every(t=>['ayuda','útil'].includes(t.term)));
 const text=JSON.stringify(report);check('sin comentarios, identidad de alumnos ni cohortes ocultas',!text.includes('PRIVATE_COMMENT')&&!text.includes(ids.student_a0)&&!text.includes('HIDDEN_SMALL_GROUP')&&!text.includes('student_a0')&&!text.includes('ownerId'));
 const broad=cell.stats;for(const suffix of ['&groupId='+smallGroup,'&groupId='+extraGroup,'&assistantId='+a2.id,'&centreId='+centreB.id]){const hidden=await(await request('teacher_a',path+suffix)).json();check('filtro solapado o ajeno no revela resto oculto',hidden.state==='insufficient_data'&&hidden.cells.length===0);}
 const narrowed=await(await request('teacher_a',path+'&courseId='+courseA.id+'&cycleId='+cycle.id+'&moduleId='+module.id+'&activityId='+activity.id+'&groupId='+group+'&versionId='+a.version)).json();check('intersección conserva exactamente la celda atómica',JSON.stringify(narrowed.cells[0].stats)===JSON.stringify(broad));
 for(const actor of ['teacher_a2','teacher_b']){const other=await(await request(actor,path)).json();check('aislamiento efectivo '+actor,other.cells.length===1&&other.cells[0].dimensions.assistantId===(actor==='teacher_a2'?a2.id:b.id));}
 const continued=await(await request('teacher_a2',path)).json();check('chats antiguos activos cuentan sin fingir sesiones nuevas',continued.cells[0].stats.sessions===5&&continued.cells[0].stats.sessionsStarted===0&&continued.cells[0].stats.studentMessages===5);
 const all=await(await request('admin',path)).json();check('administración consulta entre centros sin sumar grupos ocultos',all.cells.length===3&&!JSON.stringify(all).includes(smallGroup));
 check('no permite división diaria ni agrupación alternativa',(await request('teacher_a',path+'&day=15')).status===400&&(await request('teacher_a',path+'&groupBy=student')).status===400);
 check('filtros repetidos y UUID inválidos rechazados',(await request('teacher_a',path+'&groupId=x')).status===400&&(await request('teacher_a',path+'&from='+month)).status===400);
 r=await request('teacher_a',path+'&download=json');const exported=await r.json();check('exportación protegida y reproducible',r.ok&&r.headers.get('content-disposition').includes('attachment')&&exported.dictionary.words&&exported.schema==='monthly-cohorts-v1'&&!exported.options&&exported.cells.length===1&&!JSON.stringify(exported).includes('PRIVATE_COMMENT'));
 check('alumno tampoco exporta',(await request('student_a0',path+'&download=json')).status===403);
 const [release]=await sql`SELECT id,payload FROM analytics_releases WHERE month=${month}`;await assert.rejects(sql`UPDATE analytics_releases SET payload='{}'::jsonb WHERE id=${release.id}`);check('inmutabilidad de la publicación protegida en SQL',true);
 await session(a,'student_a9',50,{groups:[group],time:at});await request('admin','/api/analytics',json(publication));report=await(await request('teacher_a',path)).json();check('consultas posteriores no reconstruyen ni filtran cambios individuales',JSON.stringify(report.cells[0].stats)===JSON.stringify(broad));
 check('excluir cuenta es administrativo',(await request('teacher_a','/api/analytics/control',json({resource:'user',id:ids.student_a0,excluded:true}))).status===403);
 r=await request('admin','/api/analytics/control',json({resource:'assistant',id:a.id,excluded:true}));check('exclusión de asistente oculta la cohorte completa',r.ok&&(await(await request('teacher_a',path)).json()).cells.length===0);
 await request('admin','/api/analytics/control',json({resource:'assistant',id:a.id,excluded:false}));check('reinclusión conserva la publicación original',JSON.stringify((await(await request('teacher_a',path)).json()).cells[0].stats)===JSON.stringify(broad));
 for(const locale of ['es','en']){r=await request('teacher_a','/'+locale+'/teacher/analytics');check('pantalla docente '+locale,r.ok&&(await r.text()).includes(locale==='es'?'Indicadores educativos':'Educational indicators'));r=await request('teacher_a','/'+locale+'/admin/analytics');check('página administrativa bloqueada '+locale,[302,303,307,308].includes(r.status));r=await request('admin','/'+locale+'/admin/analytics');check('pantalla administrativa '+locale,r.ok&&(await r.text()).includes(locale==='es'?'Indicadores educativos':'Educational indicators'));}
 await sql`UPDATE users SET approval_status='PENDING' WHERE id=${ids.teacher_a}`;check('revocación bloquea sesión existente',(await request('teacher_a',path)).status===401);await sql`UPDATE users SET approval_status='APPROVED' WHERE id=${ids.teacher_a}`;await login('teacher_a');
 await sql`UPDATE users SET centre_id=${centreB.id} WHERE id=${ids.teacher_a}`;check('traslado de centro revoca los agregados anteriores',(await(await request('teacher_a',path)).json()).cells.length===0);await sql`UPDATE users SET centre_id=${centreA.id} WHERE id=${ids.teacher_a}`;
 await request('admin','/api/analytics',json({action:'withdraw',month}));check('retirada elimina consulta y exportación',(await(await request('admin',path)).json()).cells.length===0&&(await(await request('teacher_a',path+'&download=json')).json()).cells.length===0);
 check('mes retirado no se puede republicar',(await request('admin','/api/analytics',json(publication))).status===409);
 await assert.rejects(sql`UPDATE analytics_releases SET withdrawn_at=NULL WHERE id=${release.id}`);check('retirada no reversible por UPDATE',true);
 await interventionCases({sql,request,json,check,cell,ids,centreA,centreB});
 await login('teacher_a');await evaluationCases({sql,request,json,check,ids,centreA,centreB,a,a2});await login('teacher_a');await guideHttpCases({request,check});
 console.log('S-B: '+count+' comprobaciones de indicadores, privacidad y autorización; solo datos sintéticos.');
}finally{
 if(server&&server.exitCode===null){const done=new Promise(r=>server.once('exit',r));server.kill();await done;}
 if(sql)await sql.end({timeout:2});if(created&&/^mentor_analytics_\d+_\d+$/.test(name)&&name!==origin.pathname.slice(1)){await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[name]);await admin.unsafe('DROP DATABASE "'+name+'"');console.log('Base sintética eliminada.');}await admin.end({timeout:2});
}
