import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import net from 'node:net';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import {migrateVersioned} from '../db/migrate-versioned.mjs';
const source=new URL(process.env.DATABASE_URL);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(source.hostname),'Solo PostgreSQL local');
const database=`mentor_assignments_${Date.now()}_${process.pid}`;
assert.match(database,/^mentor_assignments_\d+_\d+$/);
const target=new URL(source);target.pathname='/'+database;
const admin=postgres(source.href,{max:1,onnotice:()=>{}});
let db,server,created=false,count=0;
const check=(value,label)=>{assert.ok(value,label);console.log(`OK ${++count}: ${label}`);};
const original=randomBytes(20).toString('hex'),replacement=randomBytes(20).toString('hex');
const clients=new Map();let base;
async function request(client,path,options={}){
 const jar=clients.get(client)??new Map();clients.set(client,jar);
 const response=await fetch(base+path,{...options,redirect:'manual',headers:{...options.headers,Cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')},signal:AbortSignal.timeout(20000)});
 for(const line of response.headers.getSetCookie()){const pair=line.split(';')[0],at=pair.indexOf('=');jar.set(pair.slice(0,at),pair.slice(at+1));}
 return response;
}
async function login(client,username,password){
 clients.delete(client);
 const csrf=await(await request(client,'/api/auth/csrf')).json();
 await request(client,'/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken:csrf.csrfToken,username,password,callbackUrl:base+'/es'})});
 return Boolean((await(await request(client,'/api/auth/session')).json())?.user);
}
const change=(who,data,origin=base)=>request(who,'/api/account/password',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
try{
 await admin.unsafe(`CREATE DATABASE "${database}"`);created=true;db=postgres(target.href,{max:2,onnotice:()=>{}});await db`CREATE EXTENSION IF NOT EXISTS vector`;await migrateVersioned(target.href);
 const [a]=await db`INSERT INTO centres(name) VALUES ('Centro sintético A') RETURNING id`,[b]=await db`INSERT INTO centres(name) VALUES ('Centro sintético B') RETURNING id`;
 const [ca]=await db`INSERT INTO courses(centre_id,name) VALUES (${a.id},'Curso A') RETURNING id`,[ca2]=await db`INSERT INTO courses(centre_id,name) VALUES (${a.id},'Curso A2') RETURNING id`,[cb]=await db`INSERT INTO courses(centre_id,name) VALUES (${b.id},'Curso B') RETURNING id`;
 const [pa]=await db`INSERT INTO academic_periods(centre_id,name,starts_on,ends_on) VALUES (${a.id},'Periodo A','2026-01-01','2026-12-31') RETURNING id`,[pa2]=await db`INSERT INTO academic_periods(centre_id,name,starts_on,ends_on) VALUES (${a.id},'Otro periodo','2027-01-01','2027-12-31') RETURNING id`,[pb]=await db`INSERT INTO academic_periods(centre_id,name,starts_on,ends_on) VALUES (${b.id},'Periodo B','2026-01-01','2026-12-31') RETURNING id`;
 const ids={},hash=await bcrypt.hash(original,12);
 for(const [username,role,centre,course,status] of [['josefranciscolorenzo','ADMIN',null,null,'APPROVED'],['teacher_a','TEACHER',a.id,ca.id,'APPROVED'],['teacher_other','TEACHER',a.id,ca.id,'APPROVED'],['teacher_b','TEACHER',b.id,cb.id,'APPROVED'],['student_a','STUDENT',a.id,ca.id,'APPROVED'],['student_b','STUDENT',b.id,cb.id,'APPROVED'],['student_other_course','STUDENT',a.id,ca2.id,'APPROVED'],['student_pending','STUDENT',a.id,ca.id,'PENDING']]){const [u]=await db`INSERT INTO users(username,email,name,role,centre_id,course_id,approval_status,password_hash) VALUES (${username},${username+'@synthetic.invalid'},${username},${role},${centre},${course},${status},${hash}) RETURNING id`;ids[username]=u.id;}
 const [module]=await db`INSERT INTO curricular_modules(course_id,name) VALUES (${ca.id},'Módulo sintético') RETURNING id`;
 const [activity]=await db`INSERT INTO academic_activities(module_id,period_id,created_by_id,name) VALUES (${module.id},${pa.id},${ids.teacher_a},'Actividad sintética') RETURNING id`;
 const groups={};
 for(const [key,centre,course,period,owner,active] of [['normal',a.id,ca.id,pa.id,ids.teacher_a,true],['other_teacher',a.id,ca.id,pa.id,ids.teacher_other,true],['other_course',a.id,ca2.id,pa.id,ids.teacher_a,true],['other_period',a.id,ca.id,pa2.id,ids.teacher_a,true],['archived',a.id,ca.id,pa.id,ids.teacher_a,false],['foreign',b.id,cb.id,pb.id,ids.teacher_b,true]]){const [g]=await db`INSERT INTO student_groups(name,centre_id,course_id,period_id,created_by_id,is_active) VALUES (${key},${centre},${course},${period},${owner},${active}) RETURNING id`;groups[key]=g.id;}
 await db`INSERT INTO student_group_members(group_id,user_id) VALUES (${groups.normal},${ids.student_a}),(${groups.foreign},${ids.student_b})`;
 const assistants={};
 for(const [key,owner,isPublic] of [['private',ids.teacher_a,false],['public',ids.teacher_a,true],['admin_owned',ids.josefranciscolorenzo,false]]){
  const [asst]=await db`INSERT INTO assistants(name,system_prompt,created_by_id,centre_id,course_id,activity_id,is_public) VALUES (${key},'Instrucción sintética',${owner},${a.id},${ca.id},${key==='private'?activity.id:null},${isPublic?1:0}) RETURNING id`;
  const config={name:key,description:'Sintético',systemPrompt:'Instrucción sintética',centreId:a.id,courseId:ca.id,activityId:key==='private'?activity.id:null,isPublic,temperature:0.2,avatar:null,purpose:'Sintético',level:'Sintético',helpStyle:'Pistas',limitations:'Sintético',sourceNotes:'Sintético',initialMessage:'Hola',providerId:'configured',modelId:'synthetic',modelRevision:null,retrievalMode:'disabled'};
  const [v]=await db`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES (${asst.id},1,${db.json(config)},${ids.josefranciscolorenzo}) RETURNING id`;
  await db`INSERT INTO assistant_reviews(assistant_id,version_id,actor_id,action,note) VALUES (${asst.id},${v.id},${ids.josefranciscolorenzo},'PUBLISH','Publicación sintética')`;
  await db`UPDATE assistants SET latest_version_id=${v.id},published_version_id=${v.id},workflow_status='PUBLISHED',is_enabled=true WHERE id=${asst.id}`;assistants[key]=asst.id;
 }
 const [chat]=await db`INSERT INTO chats(user_id,assistant_id,title) VALUES (${ids.student_a},${assistants.private},'Conversación sintética') RETURNING id`;
 await db`INSERT INTO messages(chat_id,role,content) VALUES (${chat.id},'user','Mensaje sintético conservado')`;
 const sock=net.createServer();await new Promise(r=>sock.listen(0,'127.0.0.1',r));const port=sock.address().port;await new Promise(r=>sock.close(r));base='http://127.0.0.1:'+port;const secret=randomBytes(32).toString('hex');
 server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,DATABASE_URL:target.href,AUTH_URL:base,NEXTAUTH_URL:base,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true'},stdio:'ignore',windowsHide:true});
 let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/health')).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,300));}assert.ok(ready);
 for(const name of ['teacher_a','teacher_other','teacher_b','student_a','student_b','josefranciscolorenzo'])check(await login(name,name,original),'Login sintético '+name);
 const endpoint=(key,type='groups')=>'/api/assistants/'+assistants[key]+'/'+type;
 const operation=async(actor,key,type,method,value,expected)=>{const r=await request(actor,endpoint(key,type),{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});check(r.status===expected,`${actor} ${method} ${type} ${key}: HTTP ${r.status}, esperado ${expected}`);return r;};
 const listed=async(actor,key)=>((await(await request(actor,'/api/assistants')).json()).assistants).some(s=>s.id===assistants[key]);
 check((await request('anon',endpoint('private'))).status===401,'Anónimo no ve grupos');
 for(const actor of ['teacher_other','teacher_b','student_a']){check((await request(actor,endpoint('private'))).status===404,'No lee grupos de asistente ajeno '+actor);await operation(actor,'private','groups','POST',{groupId:groups.normal},actor==='student_a'?403:404);}
 const options=await(await request('teacher_a',endpoint('private'))).json();
 check(options.some(g=>g.id===groups.normal&&g.canAssign),'Grupo compatible seleccionable');check(!options.some(g=>[groups.foreign,groups.other_teacher].includes(g.id)),'No revela grupos de otro centro o docente');
 for(const key of ['other_course','other_period','archived'])check(options.some(g=>g.id===groups[key]&&!g.canAssign&&g.reason),'Motivo de incompatibilidad '+key);
 for(const key of ['foreign','other_course','other_period','archived','other_teacher'])await operation('teacher_a','private','groups','POST',{groupId:groups[key]},key==='archived'?409:['foreign','other_teacher'].includes(key)?404:400);
 await operation('josefranciscolorenzo','private','groups','POST',{groupId:groups.other_teacher},400);
 check(!await listed('student_a','private'),'Privado no disponible antes de asignar');
 for(const key of ['student_b','student_other_course','student_pending'])await operation('teacher_a','private','assign','POST',{studentId:ids[key]},403);
 await operation('teacher_a','private','assign','POST',{studentId:ids.student_a},201);check(await listed('student_a','private'),'Asignación individual concede acceso');
 await operation('teacher_a','private','groups','POST',{groupId:groups.normal},200);
 await operation('teacher_a','private','groups','POST',{groupId:groups.normal},200);
 const [linkCount]=await db`SELECT count(*)::int n FROM assistant_group_access WHERE assistant_id=${assistants.private} AND group_id=${groups.normal}`;check(linkCount.n===1,'Repetir asignación no duplica vínculo');
 let r=await request('teacher_a',endpoint('private','assign')+'?studentId='+ids.student_a,{method:'DELETE'});check(r.status===200,'Retira asignación individual');check(await listed('student_a','private'),'Conserva acceso por grupo independiente');
 await operation('teacher_a','private','groups','DELETE',{groupId:groups.normal},200);check(!await listed('student_a','private'),'Retirar último grupo revoca acceso');
 check(!await listed('student_b','private'),'Ningún acceso desde otro centro');
 await operation('teacher_a','private','groups','POST',{groupId:groups.normal},200);await db`UPDATE student_groups SET is_active=false WHERE id=${groups.normal}`;check(!await listed('student_a','private'),'Archivar grupo revoca acceso');await operation('teacher_a','private','groups','DELETE',{groupId:groups.normal},200);await db`UPDATE student_groups SET is_active=true WHERE id=${groups.normal}`;
 await operation('josefranciscolorenzo','admin_owned','groups','POST',{groupId:groups.normal},200);check(await listed('student_a','admin_owned'),'Asistente del administrador funciona mediante grupo');await operation('josefranciscolorenzo','admin_owned','groups','DELETE',{groupId:groups.normal},200);check(!await listed('student_a','admin_owned'),'Revoca asistente del administrador sin borrar');
 check(await listed('student_a','public'),'Publicación pública disponible');await operation('teacher_a','public','assign','POST',{studentId:ids.student_a},201);r=await request('teacher_a',endpoint('public','assign')+'?studentId='+ids.student_a,{method:'DELETE'});check(r.status===200&&await listed('student_a','public'),'Desasignar no elimina acceso público');
 await operation('teacher_a','private','assign','POST',{studentId:ids.student_a},201);await db`UPDATE users SET course_id=${ca2.id} WHERE id=${ids.student_a}`;
 const stale=await(await request('teacher_a',endpoint('private','assign'))).json();check(stale.some(s=>s.user.id===ids.student_a&&s.active===false&&s.user.name==='Asignación fuera del ámbito actual'&&!s.user.username),'Permite ver vínculo inactivo sin datos fuera de ámbito');r=await request('teacher_a',endpoint('private','assign')+'?studentId='+ids.student_a,{method:'DELETE'});check(r.status===200,'Puede retirar vínculo individual inactivo');
 const [kept]=await db`SELECT (SELECT count(*)::int FROM chats WHERE id=${chat.id}) chats,(SELECT count(*)::int FROM messages WHERE chat_id=${chat.id}) messages,(SELECT count(*)::int FROM assistant_versions) versions`;check(kept.chats===1&&kept.messages===1&&kept.versions===3,'Desasignar conserva chats, mensajes y versiones');
 console.log(`Integración de asignaciones completada: ${count} comprobaciones; solo datos sintéticos.`);
}finally{
 if(server&&server.exitCode===null){const stopped=new Promise(r=>server.once('exit',r));server.kill();await stopped;}
 if(db)await db.end({timeout:2});if(created){await admin`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=${database} AND pid<>pg_backend_pid()`;await admin.unsafe(`DROP DATABASE "${database}"`);console.log('Base sintética eliminada.');}await admin.end({timeout:2});
}
