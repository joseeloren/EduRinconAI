import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {spawn} from 'node:child_process';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import bcrypt from 'bcryptjs';
import postgres from 'postgres';
import {parse} from 'dotenv';
import {migrateVersioned} from '../db/migrate-versioned.mjs';
const config=parse(fs.readFileSync('.env.local','utf8'));const origin=new URL(config.DATABASE_URL);assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const name='mentor_upgrade_'+Date.now()+'_'+process.pid;const target=new URL(origin);target.pathname='/'+name;
const admin=postgres(origin.href,{max:1});let sql,server,created=false,count=0;
const check=(label,value)=>{assert.ok(value,label);console.log('OK '+(++count)+': '+label);};
const local={providerId:'llamacpp',modelId:'synthetic-local',modelRevision:'sha-synthetic'};
const environment={...process.env,DATABASE_URL:target.href,LLM_EMBEDDING_MODEL:'synthetic-embedding',LLM_EMBEDDING_REVISION:'synthetic-v1',LLM_EMBEDDING_DIMENSIONS:'768',LLM_EMBEDDING_PREFIX_MODE:'none',EMBEDDING_API_BASE_URL:'http://127.0.0.1:9/v1',ASSISTANT_PROVIDERS_JSON:JSON.stringify([{id:'llamacpp',label:'Synthetic',baseURL:'http://127.0.0.1:9/v1',models:[{id:local.modelId,label:'Synthetic',revision:local.modelRevision}]}])};
async function call(actor,apply,extra='',modelOnly=false){
 const script=`const m=await import('./lib/assistants/upgrade.ts');const d=await import('./db/index.ts');try{const report=await (m.default??m).upgradeAssistants(${JSON.stringify(actor)},${JSON.stringify(local)},${apply},${modelOnly});console.log(JSON.stringify(report));${extra}}catch(e){console.log(JSON.stringify({error:e.status??500}));}finally{await(d.default??d).client.end({timeout:2});}`;
 const child=spawn(process.execPath,['--import','tsx','--input-type=module','-e',script],{env:environment,stdio:['ignore','pipe','pipe'],windowsHide:true});let output='',errors='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>errors+=b);const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);});if(code!==0)throw Error('Falló el proceso sintético de actualización');return JSON.parse(output.trim().split('\n').at(-1));
}
try{
 await admin.unsafe('CREATE DATABASE "'+name+'"');created=true;await migrateVersioned(target.href);sql=postgres(target.href,{max:2,onnotice:()=>{}});
 const [centre]=await sql`INSERT INTO centres(name) VALUES('Centro sintético actualización') RETURNING id`;
 const [a]=await sql`INSERT INTO users(username,email,name,role,password_hash,approval_status) VALUES('josefranciscolorenzo','upgrade@synthetic.invalid','Admin sintético','ADMIN','synthetic','APPROVED') RETURNING id`;
 const [teacher]=await sql`INSERT INTO users(username,email,name,role,password_hash,approval_status,centre_id) VALUES('teacher_upgrade','teacher@synthetic.invalid','Docente sintético','TEACHER','synthetic','APPROVED',${centre.id}) RETURNING id`;
 const [pending]=await sql`INSERT INTO users(username,email,name,role,password_hash,approval_status,centre_id) VALUES('pending_upgrade','pending@synthetic.invalid','Pendiente sintético','TEACHER','synthetic','PENDING',${centre.id}) RETURNING id`;
 const actor={id:a.id,role:'ADMIN',centreId:null};
 const [legacy]=await sql`INSERT INTO assistants(name,system_prompt,created_by_id,is_enabled) VALUES('Legacy sintético','INSTRUCCIONES_ORIGINALES',${pending.id},false) RETURNING *`;
 const [modern]=await sql`INSERT INTO assistants(name,system_prompt,created_by_id,centre_id,is_public,is_enabled,workflow_status) VALUES('Publicado sintético','PROMPT_PUBLICADO',${teacher.id},${centre.id},1,true,'PUBLISHED') RETURNING *`;
 const oldConfig={name:modern.name,description:null,systemPrompt:modern.system_prompt,centreId:centre.id,courseId:null,activityId:null,isPublic:true,temperature:0.7,avatar:null,purpose:'Propósito intacto',level:'Nivel',helpStyle:'Pistas',limitations:'Límites',sourceNotes:'Fuentes previstas',initialMessage:'SALUDO_INTACTO',providerId:'configured',modelId:'old-model',modelRevision:null,retrievalMode:'disabled',retrievalPolicy:'extractive-v1',retrievalSources:[]};
 const [oldVersion]=await sql`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES(${modern.id},1,${sql.json(oldConfig)},${teacher.id}) RETURNING id`;
 await sql`UPDATE assistants SET latest_version_id=${oldVersion.id},published_version_id=${oldVersion.id} WHERE id=${modern.id}`;
 const [oldChat]=await sql`INSERT INTO chats(user_id,assistant_id,title) VALUES(${a.id},${legacy.id},'Histórico sintético') RETURNING id`;
 const [pinned]=await sql`INSERT INTO chats(user_id,assistant_id,title,assistant_version_id) VALUES(${a.id},${modern.id},'Chat con versión',${oldVersion.id}) RETURNING id`;
 const [unknownModern]=await sql`INSERT INTO chats(user_id,assistant_id,title) VALUES(${a.id},${modern.id},'Otro histórico sin versión') RETURNING id`;
 await sql`INSERT INTO messages(chat_id,role,content) VALUES(${oldChat.id},'assistant','MENSAJE_HISTORICO_INTACTO')`;
 const [legacyDoc]=await sql`INSERT INTO assistant_documents(assistant_id,name,type,status) VALUES(${legacy.id},'sin-original.txt','txt','legacy') RETURNING id`;
 const profile=createHash('sha256').update(JSON.stringify(['http://127.0.0.1:9/v1/embeddings','synthetic-embedding','synthetic-v1',768])).digest('hex');
 async function doc(author,state,hash){const [d]=await sql`INSERT INTO assistant_documents(assistant_id,name,type,status) VALUES(${modern.id},'synthetic.txt','txt',${state}) RETURNING id`;const text='CONTENIDO_FICTICIO_DE_FUENTE';const [v]=await sql`INSERT INTO document_versions(document_id,number,file_name,sha256,original,file_type,size,provenance,authorized_by_id,model_id,profile_hash,status,extraction_complete,total_chunks) VALUES(${d.id},1,'synthetic.txt',${createHash('sha256').update(text).digest('hex')},${Buffer.from(text)},'txt',${text.length},'Procedencia sintética',${author},'synthetic-embedding',${hash},${state},true,1) RETURNING id`;await sql`UPDATE assistant_documents SET current_version_id=${v.id} WHERE id=${d.id}`;return v.id;}
 const good=await doc(teacher.id,'ready',profile);await doc(teacher.id,'partial',profile);await doc(teacher.id,'ready','b'.repeat(64));await doc(pending.id,'ready',profile);await doc(teacher.id,'withdrawn',profile);
 check('docente no puede actualizar en bloque',(await call({id:teacher.id,role:'TEACHER',centreId:centre.id},true)).error===403);
 check('rol declarado no elude aprobación real',(await call({id:pending.id,role:'ADMIN',centreId:centre.id},true)).error===403);
 const preview=await call(actor,false);check('vista previa identifica ambos asistentes',preview.changed===2&&!preview.applied);check('vista previa no crea versiones',(await sql`SELECT count(*)::int AS n FROM assistant_versions`)[0].n===1);check('vista previa no reclasifica documentos heredados',(await sql`SELECT status,current_version_id FROM assistant_documents WHERE id=${legacyDoc.id}`)[0].status==='legacy');
 const results=await Promise.all([call(actor,true),call(actor,true)]);check('dos ejecuciones concurrentes crean una sola actualización',results.map(r=>r.changed).sort().join(',')==='0,2');
 const [old]=await sql`SELECT * FROM assistants WHERE id=${legacy.id}`;const [current]=await sql`SELECT * FROM assistants WHERE id=${modern.id}`;
 const versions=await sql`SELECT * FROM assistant_versions ORDER BY assistant_id,number`;const oldRows=versions.filter(v=>v.assistant_id===legacy.id),newRows=versions.filter(v=>v.assistant_id===modern.id);
 check('sin versiones anteriores crea copia y versión local',oldRows.length===2&&oldRows[0].config.providerId==='legacy-unrecorded'&&oldRows[1].config.providerId==='llamacpp');
 check('copia no inventa modelo anterior y conserva instrucciones',oldRows[0].config.modelId==='modelo-no-registrado'&&oldRows[0].config.systemPrompt==='INSTRUCCIONES_ORIGINALES');
 check('histórico antiguo queda fijado a la copia',(await sql`SELECT assistant_version_id FROM chats WHERE id=${oldChat.id}`)[0].assistant_version_id===oldRows[0].id);
 check('histórico ya versionado conserva su versión',(await sql`SELECT assistant_version_id FROM chats WHERE id=${pinned.id}`)[0].assistant_version_id===oldVersion.id);
 check('histórico desconocido de asistente versionado recibe copia propia',newRows.length===3&&(await sql`SELECT assistant_version_id FROM chats WHERE id=${unknownModern.id}`)[0].assistant_version_id===newRows[1].id);
 check('versión anterior permanece idéntica',JSON.stringify(newRows[0].config)===JSON.stringify((await sql`SELECT config FROM assistant_versions WHERE id=${oldVersion.id}`)[0].config)&&isDeepStrictEqual(newRows[0].config,oldConfig));
 const latest=newRows[2].config;check('ficha nueva mantiene instrucciones, saludo y ficha pedagógica',latest.systemPrompt==='PROMPT_PUBLICADO'&&latest.initialMessage==='SALUDO_INTACTO'&&latest.purpose==='Propósito intacto'&&latest.retrievalMode==='required');
 check('captura solo fuentes listas autorizadas y compatibles',latest.retrievalSources.length===1&&latest.retrievalSources[0]===good);
 check('no publica ni desactiva la publicación previa',current.published_version_id===oldVersion.id&&current.is_enabled===true&&current.workflow_status==='DRAFT');
 check('no reactiva ni traslada asistentes sin centro',old.is_enabled===false&&old.centre_id===null&&old.created_by_id===pending.id);
 check('no modifica la aprobación',(await sql`SELECT approval_status FROM users WHERE id=${pending.id}`)[0].approval_status==='PENDING');
 check('contenido del mensaje histórico intacto',(await sql`SELECT content FROM messages WHERE chat_id=${oldChat.id}`)[0].content==='MENSAJE_HISTORICO_INTACTO');
 const again=await call(actor,true);check('repetir no añade versiones',again.changed===0&&(await sql`SELECT count(*)::int AS n FROM assistant_versions`)[0].n===5);
 const executionScript=`const m=await import('./lib/assistants/versions.ts');const d=await import('./db/index.ts');try{try{await(m.default??m).executionVersion(${JSON.stringify(actor)},'${legacy.id}','${oldChat.id}');console.log(JSON.stringify({status:200}));}catch(e){console.log(JSON.stringify({status:e.status}));}}finally{await(d.default??d).client.end({timeout:2});}`;
 const child=spawn(process.execPath,['--import','tsx','--input-type=module','-e',executionScript],{env:environment,stdio:['ignore','pipe','pipe'],windowsHide:true});let output='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',()=>{});await new Promise(r=>child.on('exit',r));check('histórico sin modelo conocido no cambia de motor al continuar',JSON.parse(output.trim()).status===409);

 if(process.argv.includes('--http')){
  const password=randomBytes(24).toString('base64url');await sql`UPDATE users SET password_hash=${await bcrypt.hash(password,10)} WHERE id=${a.id}`;
  const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));const base='http://127.0.0.1:'+port;const secret=randomBytes(32).toString('hex');
  server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...environment,NODE_ENV:'production',AUTH_URL:base,NEXTAUTH_URL:base,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true'},stdio:['ignore','pipe','pipe'],windowsHide:true});server.stdout.on('data',()=>{});server.stderr.on('data',()=>{});
  const cookies=new Map();async function request(p,options={}){const r=await fetch(base+p,{...options,redirect:'manual',signal:AbortSignal.timeout(15000),headers:{...options.headers,Cookie:[...cookies].map(([k,v])=>k+'='+v).join('; ')}});for(const line of r.headers.getSetCookie()){const pair=line.split(';')[0],i=pair.indexOf('=');cookies.set(pair.slice(0,i),pair.slice(i+1));}return r;}
  let ready=false;for(let i=0;i<60;i++){try{if((await request('/api/health')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,500));}assert.ok(ready);
  const csrf=await(await request('/api/auth/csrf')).json();await request('/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken:csrf.csrfToken,username:'josefranciscolorenzo',password,callbackUrl:base+'/es/admin'})});
  const page=await request('/es/chat/'+legacy.id+'?chatId='+oldChat.id);const html=await page.text();check('HTTP permite consultar mensajes anteriores',page.status===200&&html.includes('MENSAJE_HISTORICO_INTACTO'));
  check('histórico no registrado se muestra de consulta con acceso a conversación nueva',html.includes('modelo anterior no registrado')&&html.includes('Iniciar una conversación nueva')&&!html.includes('<textarea'));
  const send=await request('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({assistantId:legacy.id,chatId:oldChat.id,messages:[{role:'user',content:'No cambiar motor de este histórico'}]})});check('HTTP bloquea continuar el histórico sin cambiar el motor',send.status===409);
  check('quiz histórico también rechaza un modelo desconocido',(await request('/api/chat/'+oldChat.id+'/quiz')).status===409);
  const fresh=await request('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({assistantId:legacy.id,messages:[{role:'user',content:'Consulta documental nueva sin fuentes'}]})});await fresh.text();check('nueva conversación usa el modelo local sin fingir fuentes',fresh.status===200);const [run]=await sql`SELECT r.retrieval,v.config FROM assistant_runs r JOIN assistant_versions v ON v.id=r.version_id WHERE r.chat_id=${fresh.headers.get('x-chat-id')}`;check('RAG sin documentos se abstiene con la versión nueva',run.config.providerId==='llamacpp'&&run.retrieval.status==='no_sources');
 }

 const [general]=await sql`INSERT INTO assistants(name,system_prompt,created_by_id,centre_id,is_public) VALUES('General sintético','PROMPT_GENERAL',${teacher.id},${centre.id},0) RETURNING id`;
 const generalConfig={...oldConfig,name:'General sintético',systemPrompt:'PROMPT_GENERAL',isPublic:false,retrievalMode:'disabled',retrievalSources:[]};
 const [generalVersion]=await sql`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES(${general.id},1,${sql.json(generalConfig)},${teacher.id}) RETURNING id`;
 await sql`UPDATE assistants SET latest_version_id=${generalVersion.id} WHERE id=${general.id}`;
 const modelOnly=await call(actor,true,'',true);check('cambio exclusivo identifica la ficha con modelo anterior',modelOnly.changed===1&&modelOnly.modelOnly);
 const [generalLatest]=await sql`SELECT v.config,v.source_version_id FROM assistant_versions v JOIN assistants a ON a.latest_version_id=v.id WHERE a.id=${general.id}`;
 check('cambiar modelo conserva la consulta libre y no captura fuentes',isDeepStrictEqual(generalLatest.config,{...generalConfig,...local})&&generalLatest.source_version_id===generalVersion.id);
 check('repetir cambio exclusivo no añade versiones',(await call(actor,true,'',true)).changed===0);

 await sql`INSERT INTO assistants(id,name,system_prompt,created_by_id) VALUES('00000000-0000-4000-8000-000000000001','Primero válido','VALIDO',${teacher.id}),('ffffffff-ffff-4fff-afff-ffffffffffff','Último inválido','',${teacher.id})`;
 const before=(await sql`SELECT count(*)::int AS n FROM assistant_versions`)[0].n;check('error de una ficha aborta la operación completa',(await call(actor,true)).error===500);check('rollback no deja copias ni versiones parciales',(await sql`SELECT count(*)::int AS n FROM assistant_versions`)[0].n===before);
 console.log('Actualización conservadora: '+count+' comprobaciones; únicamente datos sintéticos.');
}finally{if(server&&server.exitCode===null){const done=new Promise(r=>server.once('exit',r));server.kill();await done;}if(sql)await sql.end({timeout:2});if(created){await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[name]);await admin.unsafe('DROP DATABASE "'+name+'"');console.log('Base sintética eliminada.');}await admin.end({timeout:2});}
