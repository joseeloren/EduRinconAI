import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inferenceSpecs} from './config.mjs';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import {parse} from 'dotenv';
import {migrateVersioned} from '../../db/migrate-versioned.mjs';
const config={...parse(fs.readFileSync('.env.local','utf8'))};
const manifest=JSON.parse(fs.readFileSync('.local-inference/manifest.json','utf8'));
const key=fs.readFileSync('.local-inference/api-key','utf8').trim();
for(const {port} of inferenceSpecs(process.cwd())){
 assert.equal((await fetch('http://127.0.0.1:'+port+'/health')).status,200);
 assert.equal((await fetch('http://127.0.0.1:'+port+'/v1/models')).status,401);
}
const source=new URL(config.DATABASE_URL);assert.ok(['localhost','127.0.0.1','[::1]'].includes(source.hostname));
const database='mentor_local_rag_'+Date.now()+'_'+process.pid;
const target=new URL(source);target.pathname='/'+database;
const admin=postgres(source.href,{max:1});let sql,server,created=false;
let count=0;const check=(name,pass)=>{assert.ok(pass,name);console.log('OK '+(++count)+': '+name);};
const password=randomBytes(24).toString('base64url');
const env={...process.env,...config,NODE_ENV:'production',DATABASE_URL:target.href,LOCAL_INFERENCE_ENABLED:'0',LLM_API_BASE_URL:'http://127.0.0.1:8081/v1',LLM_API_KEY:key,EMBEDDING_API_BASE_URL:'http://127.0.0.1:8082/v1',EMBEDDING_API_KEY:key,LLM_EMBEDDING_MODEL:manifest.embedding.modelId,LLM_EMBEDDING_REVISION:manifest.embedding.sha256,LLM_EMBEDDING_PREFIX_MODE:'nomic-v1.5',LLM_EMBEDDING_DIMENSIONS:'768',INGESTION_CONCURRENCY:'1'};
try{
 await admin.unsafe('CREATE DATABASE "'+database+'"');created=true;await migrateVersioned(target.href);sql=postgres(target.href,{max:2,onnotice:()=>{}});
 const [user]=await sql`INSERT INTO users(username,email,name,role,password_hash,approval_status) VALUES('josefranciscolorenzo','local-rag@synthetic.invalid','Prueba local','ADMIN',${await bcrypt.hash(password,10)},'APPROVED') RETURNING id`;
 const [centre]=await sql`INSERT INTO centres(name) VALUES('Centro sintético RAG real') RETURNING id`;
 const [course]=await sql`INSERT INTO courses(centre_id,name) VALUES(${centre.id},'Curso sintético RAG') RETURNING id`;
 const [period]=await sql`INSERT INTO academic_periods(centre_id,name,starts_on,ends_on) VALUES(${centre.id},'Prueba sintética','2026-10-01','2026-10-31') RETURNING id`;
 const [module]=await sql`INSERT INTO curricular_modules(course_id,name) VALUES(${course.id},'Módulo sintético') RETURNING id`;
 const [activity]=await sql`INSERT INTO academic_activities(module_id,period_id,created_by_id,name) VALUES(${module.id},${period.id},${user.id},'Actividad sintética') RETURNING id`;
 const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));const base='http://127.0.0.1:'+port;const secret=randomBytes(32).toString('hex');
 server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...env,AUTH_URL:base,NEXTAUTH_URL:base,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true'},stdio:['ignore','pipe','pipe'],windowsHide:true});server.stdout.on('data',()=>{});server.stderr.on('data',()=>{});
 const cookies=new Map();
 async function request(path,options={}){const r=await fetch(base+path,{...options,redirect:'manual',signal:AbortSignal.timeout(360000),headers:{...options.headers,Cookie:[...cookies].map(([k,v])=>k+'='+v).join('; ')}});for(const line of r.headers.getSetCookie()){const pair=line.split(';')[0],i=pair.indexOf('=');cookies.set(pair.slice(0,i),pair.slice(i+1));}return r;}
 const json=(method,body)=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 let ready=false;for(let i=0;i<60;i++){try{if((await request('/api/health')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,500));}assert.ok(ready,'Servidor temporal disponible');
 const csrf=await(await request('/api/auth/csrf')).json();await request('/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken:csrf.csrfToken,username:'josefranciscolorenzo',password,callbackUrl:base+'/es/admin'})});check('sesión administrativa sintética',(await(await request('/api/auth/session')).json()).user?.id===user.id);
 const data={name:'PRUEBA SINTÉTICA · llama.cpp RAG',description:'Datos ficticios para verificación técnica',systemPrompt:'Ayuda a estudiar con fuentes verificadas.',purpose:'Prueba sintética',level:'Prueba',helpStyle:'Extractos',limitations:'Sin evaluación educativa',sourceNotes:'Solo material sintético',initialMessage:'Esta es una prueba sintética.',centreId:centre.id,courseId:course.id,activityId:activity.id,isPublic:false,temperature:0,providerId:'llamacpp',modelId:manifest.chat.modelId,modelRevision:manifest.chat.sha256,retrievalMode:'disabled'};
 const made=await request('/api/assistants',json('POST',data));check('crear asistente con proveedor llama.cpp',made.ok);const a=(await made.json()).assistant;
 const text='PROTOCOLO SINTÉTICO DE PRUEBAS MENTORIA. El código de autorización de la práctica de redes es LIMA-731. Para iniciar la práctica de redes se utiliza el código LIMA-731. Este documento contiene solo datos ficticios.';
 const form=new FormData();form.set('file',new File([text],'protocolo-sintetico.txt'));form.set('authorized','true');form.set('provenance','Corpus ficticio autorizado para prueba técnica local');
 const upload=await request('/api/assistants/'+a.id+'/documents',{method:'POST',body:form});check('guardar fuente sintética y encolarla',upload.status===202);const doc=await upload.json();
 const worker=spawn(process.execPath,['--max-old-space-size=384','--import','tsx','scripts/ingestion-worker.mjs','--once'],{env,stdio:['ignore','pipe','pipe'],windowsHide:true});worker.stdout.on('data',()=>{});worker.stderr.on('data',()=>{});const exit=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{worker.kill();reject(Error('Tiempo de ingesta agotado'));},120000);worker.on('exit',code=>{clearTimeout(timer);resolve(code);});worker.on('error',reject);});check('procesador termina con proveedor real',exit===0);
 const [ingested]=await sql`SELECT v.status,c.embedding::text AS embedding FROM document_versions v JOIN document_chunks c ON c.version_id=v.id WHERE v.id=${doc.versionId}`;check('fuente lista y vector de 768 dimensiones',ingested?.status==='ready'&&JSON.parse(ingested.embedding).length===768);
 const saved=await request('/api/assistants/'+a.id,json('PUT',{...data,retrievalMode:'required',baseVersionId:a.latestVersionId}));check('guardar ficha con fuentes obligatorias',saved.ok);const updated=await saved.json();
 for(const action of ['review','publish'])check('revisión '+action,(await request('/api/assistants/'+a.id+'/versions',json('POST',{action,versionId:updated.latestVersionId,note:'Validación técnica sintética con inferencia local real'}))).ok);
 async function ask(content){const started=Date.now();const r=await request('/api/chat',json('POST',{assistantId:a.id,locale:'es',messages:[{role:'user',content}]}));const body=await r.text();check('chat HTTP con inferencia real',r.ok);const chatId=r.headers.get('x-chat-id');const [run]=await sql`SELECT * FROM assistant_runs WHERE chat_id=${chatId} ORDER BY started_at DESC LIMIT 1`;return {run,chatId,body,durationMs:Date.now()-started};}
 const positive=await ask('PROTOCOLO SINTÉTICO DE PRUEBAS MENTORIA. El código de autorización de la práctica de redes es LIMA-731. ¿Qué código se utiliza para iniciar la práctica de redes?');
 check('RAG real recupera respaldo y valida extractos ('+positive.run.retrieval?.status+')',positive.run.retrieval?.status==='grounded'&&positive.run.retrieval.sources.some(s=>s.content.includes('LIMA-731')));
 const source=positive.run.retrieval.sources[0];const resolved=await request('/api/chat/'+positive.chatId+'/sources/'+source.chunkId+'?runId='+positive.run.id);check('cita protegida resuelve el extracto real',resolved.ok&&(await resolved.json()).source.content===source.content);
 const negative=await ask('Describe la composición atmosférica de Neptuno y la masa de sus lunas.');check('sin respaldo no inventa una respuesta',negative.run.retrieval?.status==='no_match');
 const report={at:new Date().toISOString(),checks:count,model:manifest.chat.modelId,embedding:manifest.embedding.modelId,positiveMs:positive.durationMs,negativeMs:negative.durationMs,similarity:source.similarity,status:'passed',syntheticOnly:true};fs.writeFileSync('.local-inference/smoke-report.json',JSON.stringify(report,null,2));console.log('RAG real verificado: '+count+' comprobaciones; positivo '+positive.durationMs+' ms; similitud '+source.similarity.toFixed(3));
}finally{if(server&&server.exitCode===null){const done=new Promise(r=>server.once('exit',r));server.kill();await done;}if(sql)await sql.end({timeout:2});if(created){await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[database]);await admin.unsafe('DROP DATABASE "'+database+'"');console.log('Base sintética de RAG real eliminada.');}await admin.end({timeout:2});}
