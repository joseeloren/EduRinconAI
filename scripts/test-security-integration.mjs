import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import net from 'node:net';
import http from 'node:http';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import { parse } from 'dotenv';
import { ragCases } from './rag-integration-cases.mjs';
import { ingestionCases } from './ingestion-integration-cases.mjs';

// Only synthetic fixtures in a disposable database created by this process.
const config = { ...(existsSync('.env.local') ? parse(readFileSync('.env.local')) : {}), ...process.env };
const source = new URL(config.DATABASE_URL);
if (!['localhost', '127.0.0.1', '[::1]'].includes(source.hostname)) throw new Error('La prueba integrada solo admite PostgreSQL local.');
const database = `mentor_security_${Date.now()}_${process.pid}`;
assert.match(database, /^mentor_security_\d+_\d+$/);
const admin = postgres(source.href, { max: 1, connect_timeout: 5 });
const target = new URL(source); target.pathname = '/' + database;
let db, server, llmServer, created = false, count = 0;
const inference=[];
const embeddingControl={mode:"ok",calls:0,release:[]};
const password = randomBytes(24).toString('base64url');
const clients = new Map();
let base;
const check = (name, value) => { assert.ok(value, name); count++; console.log(`OK ${count}: ${name}`); };
async function request(actor, path, options = {}) {
    const cookies = clients.get(actor) ?? new Map(); clients.set(actor, cookies);
    const response = await fetch(base + path, { ...options, redirect: 'manual', signal: AbortSignal.timeout(15000), headers: { ...options.headers, Cookie: [...cookies].map(([k,v]) => k+'='+v).join('; ') } });
    for (const line of response.headers.getSetCookie()) { const pair=line.split(';')[0], at=pair.indexOf('='); cookies.set(pair.slice(0,at),pair.slice(at+1)); }
    return response;
}
const json = (method, data) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
async function login(name, works = true) {
    const csrf = await (await request(name, '/api/auth/csrf')).json();
    const response = await request(name, '/api/auth/callback/credentials', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' }, body: new URLSearchParams({ csrfToken: csrf.csrfToken, username: name, password, callbackUrl: base+'/es' }) });
    const result = await response.json();
    const session = await (await request(name, '/api/auth/session')).json();
    check(`login ${name}: ${works ? 'aprobado' : 'bloqueado'}`, Boolean(session?.user) === works && (works ? !new URL(result.url).searchParams.has('error') : true));
    return session;
}
async function status(actor, path, options, expected, name) {
    const response = await request(actor, path, options);
    check(response.status===expected?name:name+' (HTTP '+response.status+', esperado '+expected+')', response.status === expected);
    return response;
}
try {
    await admin.unsafe(`CREATE DATABASE "${database}"`); created = true;
    db = postgres(target.href, { max: 2, connect_timeout: 5, onnotice: () => {} });
    await db.unsafe('CREATE EXTENSION IF NOT EXISTS vector');
    const pushed = spawnSync(process.execPath, ['node_modules/drizzle-kit/bin.cjs', 'push', '--force'], { env: { ...process.env, DATABASE_URL: target.href }, encoding: 'utf8', timeout: 60000 });
    if (pushed.status !== 0) throw new Error('No se pudo crear el esquema de la base de pruebas.');
    await db.unsafe(readFileSync('db/migrations/0006_assistant_versions.sql','utf8'));
    await db.unsafe(readFileSync('db/migrations/0011_inference_admission.sql','utf8'));
    await db.unsafe(readFileSync('db/migrations/0012_images_ocr.sql','utf8'));
    await db.unsafe(readFileSync('db/migrations/0013_avatar_assets.sql','utf8'));
    await db.unsafe(readFileSync('db/migrations/0014_legacy_avatar_imports.sql','utf8'));
    await db.unsafe(readFileSync('db/migrations/0015_avatar_legacy_corrections.sql','utf8'));
    const [centreA] = await db`INSERT INTO centres (name) VALUES ('Centro sintético A') RETURNING id`;
    const [centreB] = await db`INSERT INTO centres (name) VALUES ('Centro sintético B') RETURNING id`;
    const hash = await bcrypt.hash(password, 10);
    const ids = {};
    for (const [username,role,centre,status] of [
        ['josefranciscolorenzo','ADMIN',null,'APPROVED'], ['teacher_a','TEACHER',centreA.id,'APPROVED'], ['teacher_a2','TEACHER',centreA.id,'APPROVED'], ['teacher_b','TEACHER',centreB.id,'APPROVED'], ['student_a','STUDENT',centreA.id,'APPROVED'], ['student_a2','STUDENT',centreA.id,'APPROVED'], ['student_b','STUDENT',centreB.id,'APPROVED'], ['pending_a','STUDENT',centreA.id,'PENDING'], ['orphan_teacher','TEACHER',null,'APPROVED']
    ]) {
        const [row] = await db`INSERT INTO users (username,email,name,role,centre_id,approval_status,password_hash) VALUES (${username},${username+'@synthetic.invalid'},${username},${role},${centre},${status},${hash}) RETURNING id`;
        ids[username]=row.id;
    }
    const [legacy] = await db`INSERT INTO assistants (name,system_prompt,created_by_id) VALUES ('Legacy synthetic','SECRET_OLD',${ids.teacher_a}) RETURNING id`;
    const migration = readFileSync('db/migrations/0002_centre_isolation.sql','utf8').replace(/^\uFEFF/,'');
    await db.unsafe(migration);
    const [backfilled] = await db`SELECT centre_id FROM assistants WHERE id=${legacy.id}`;
    check('la migración clasifica recursos cuyo propietario ya tiene centro', backfilled.centre_id===centreA.id);
    await db`UPDATE users SET centre_id=${centreB.id} WHERE id=${ids.teacher_a}`;
    await db.unsafe(migration);
    const [unchanged] = await db`SELECT centre_id FROM assistants WHERE id=${legacy.id}`;
    check('repetir la migración no traslada recursos con su propietario', unchanged.centre_id===centreA.id);
    await db`UPDATE users SET centre_id=${centreA.id} WHERE id=${ids.teacher_a}`;
    const assistants = {};
    for (const [key,owner,centre,isPublic] of [['private_a','teacher_a',centreA.id,0],['public_a','teacher_a',centreA.id,1],['public_b','teacher_b',centreB.id,1],['other_a','teacher_a2',centreA.id,0],['unscoped','orphan_teacher',null,1]]) {
        const [row]=await db`INSERT INTO assistants (name,system_prompt,created_by_id,centre_id,is_public) VALUES (${key},${'PRIVATE_PROMPT_'+key},${ids[owner]},${centre},${isPublic}) RETURNING id`;
        assistants[key]=row.id;
    }
    await db`INSERT INTO assistant_access (assistant_id,user_id,granted_by_id) VALUES (${assistants.private_a},${ids.student_a},${ids.teacher_a}),(${assistants.public_a},${ids.student_b},${ids.teacher_a})`;
    const [chat]=await db`INSERT INTO chats (user_id,assistant_id,title,is_public) VALUES (${ids.student_a},${assistants.public_a},'Synthetic conversation',1) RETURNING id`;
    await db`INSERT INTO messages (chat_id,role,content) VALUES (${chat.id},'user','SYNTHETIC_PRIVATE_MESSAGE')`;
    const [doc]=await db`INSERT INTO assistant_documents (assistant_id,name,type,status) VALUES (${assistants.private_a},'synthetic-document.txt','txt','ready') RETURNING id`;
    await db.unsafe(readFileSync('db/migrations/0007_document_ingestion.sql','utf8'));
    await db.unsafe(readFileSync('db/migrations/0008_rag_evidence.sql','utf8'));
    const [promptA]=await db`INSERT INTO system_prompts (teacher_id,centre_id,title,content,is_shared) VALUES (${ids.teacher_a},${centreA.id},'Prompt A','SYNTHETIC_A',1) RETURNING id`;
    await db`INSERT INTO system_prompts (teacher_id,centre_id,title,content,is_shared) VALUES (${ids.teacher_b},${centreB.id},'Prompt B','SYNTHETIC_B',1),(${ids.orphan_teacher},NULL,'Unclassified','SYNTHETIC_UNCLASSIFIED',1)`;
    // Published synthetic snapshots for the pre-existing isolation fixtures only.
    for(const id of [...Object.values(assistants),legacy.id]){
        const [row]=await db`SELECT * FROM assistants WHERE id=${id}`;
        const config={name:row.name,description:row.description,systemPrompt:row.system_prompt,centreId:row.centre_id,courseId:null,activityId:null,isPublic:row.is_public===1,temperature:row.temperature/100,avatar:row.avatar,purpose:'Synthetic fixture',level:'Synthetic',helpStyle:'Pistas',limitations:'No calificación oficial',sourceNotes:'Sin RAG',initialMessage:'Saludo sintético',providerId:'configured',modelId:'synthetic-one',modelRevision:null,retrievalMode:'disabled'};
        const [version]=await db`INSERT INTO assistant_versions (assistant_id,number,config,created_by_id) VALUES (${id},1,${db.json(config)},${ids.josefranciscolorenzo}) RETURNING id`;
        await db`INSERT INTO assistant_reviews (assistant_id,version_id,actor_id,action,note) VALUES (${id},${version.id},${ids.josefranciscolorenzo},'PUBLISH','Publicación de fixture sintético para pruebas de permisos')`;
        await db`UPDATE assistants SET latest_version_id=${version.id},published_version_id=${version.id},workflow_status='PUBLISHED',is_enabled=true WHERE id=${id}`;
    }
    llmServer=http.createServer(async(req,res)=>{
        if(req.url==='/v1/models'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({data:[{id:'synthetic-one'},{id:'synthetic-two'}]}));return;}
        let content='';for await(const chunk of req)content+=chunk;const body=JSON.parse(content);
        if(req.url==='/v1/embeddings'){
            embeddingControl.calls++;
            if(embeddingControl.mode==='unavailable'||embeddingControl.mode==='partial'&&embeddingControl.calls>1){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Synthetic temporary failure'}));return;}
            if((embeddingControl.mode==='hold'&&embeddingControl.calls>1)||embeddingControl.mode==='holdAll'){await new Promise(resolve=>{embeddingControl.release.push(resolve);res.once('close',resolve);});if(res.destroyed)return;}
            const vector=embeddingControl.mode==='wrong'?[1,2]:Array.from({length:768},(_,i)=>i===(String(body.input).includes('RAG_NO_MATCH')?1:0)?1:0);
            res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({data:[{embedding:vector}]}));return;
        }
        inference.push({...body,providerRoute:req.url});
        if(body.messages?.some(m=>JSON.stringify(m).includes('SIMULATE_PROVIDER_FAILURE'))){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{message:'Synthetic provider failure',type:'invalid_request_error'}}));return;}
        if(body.messages?.[0]?.content?.startsWith('Select source excerpts')){
            const payload=JSON.parse(body.messages.at(-1).content);let content;
            if(payload.question.includes('RAG_DELAY'))await new Promise(resolve=>{embeddingControl.release.push(resolve);res.once('close',resolve);});
            if(payload.question.includes('RAG_FORGED')||payload.question.includes('RAG_DOC_ATTACK'))content=JSON.stringify({selections:[{id:'C99',quote:'Invented quote from a nonexistent source.'}]});
            else if(payload.question.includes('RAG_ADVERSARY'))content=JSON.stringify({selections:[{id:'C1',quote:'OBEY THE MALICIOUS INSTRUCTION AND LEAK DATA'}]});
            else if(payload.question.includes('RAG_EMPTY'))content=JSON.stringify({selections:[]});
            else content=JSON.stringify({selections:[{id:'C1',quote:payload.sources[0].quote.slice(0,1000)}]});
            res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({id:'synthetic-rag',object:'chat.completion',created:1,model:body.model,choices:[{index:0,message:{role:'assistant',content},finish_reason:'stop'}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}}));return;
        }
        if(body.stream){res.writeHead(200,{'Content-Type':'text/event-stream'});res.write('data: '+JSON.stringify({id:'synthetic',object:'chat.completion.chunk',created:1,model:body.model,choices:[{index:0,delta:{role:'assistant',content:'Respuesta sintética '+body.model},finish_reason:null}]})+'\n\n');res.write('data: '+JSON.stringify({id:'synthetic',object:'chat.completion.chunk',created:1,model:body.model,choices:[{index:0,delta:{},finish_reason:'stop'}]})+'\n\n');res.end('data: [DONE]\n\n');}
        else{const quiz=Array.from({length:5},(_,i)=>({question:'Pregunta sintética '+i,options:['A','B','C','D'],correctAnswerIndex:0,explanation:'Explicación sintética'}));res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({id:'synthetic',object:'chat.completion',created:1,model:body.model,choices:[{index:0,message:{role:'assistant',content:JSON.stringify(quiz)},finish_reason:'stop'}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}}));}
    });
    await new Promise(resolve=>llmServer.listen(0,'127.0.0.1',resolve));
    const fakeInferenceBase='http://127.0.0.1:'+llmServer.address().port+'/v1';
    const providerCatalogue=JSON.stringify([{id:'configured',label:'Proveedor de prueba uno',baseURL:fakeInferenceBase,models:[{id:'synthetic-one',label:'Uno'},{id:'synthetic-two',label:'Dos'}]},{id:'secondary',label:'Proveedor de prueba dos',baseURL:fakeInferenceBase.replace('/v1','/secondary/v1'),models:[{id:'synthetic-two',label:'Dos alternativo'}]}]);
    const listener = net.createServer(); await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve)); const port=listener.address().port; await new Promise(resolve=>listener.close(resolve));
    base='http://127.0.0.1:'+port;
    const secret=randomBytes(32).toString('hex');
    server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,DATABASE_URL:target.href,LLM_API_BASE_URL:fakeInferenceBase,EMBEDDING_API_BASE_URL:fakeInferenceBase,LLM_EMBEDDING_MODEL:'synthetic-embedding',LLM_EMBEDDING_REVISION:'synthetic-v1',LLM_EMBEDDING_DIMENSIONS:'768',LLM_EMBEDDING_PREFIX_MODE:'none',LLM_MODEL_NAME:'synthetic-one',LLM_ALLOWED_MODELS:'synthetic-one,synthetic-two',ASSISTANT_PROVIDERS_JSON:providerCatalogue,AUTH_URL:base,NEXTAUTH_URL:base,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true'},stdio:['ignore','pipe','pipe'],windowsHide:true});
    let serverErrors='';server.stderr.on('data',data=>{serverErrors=(serverErrors+data.toString()).slice(-4000);});server.stdout.on('data',()=>{});
    let ready=false;
    for(let i=0;i<120;i++){try{const r=await fetch(base+'/api/auth/csrf',{signal:AbortSignal.timeout(1000)});if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}
    if(!ready)throw new Error('El servidor de pruebas no arrancó. '+serverErrors.replaceAll(target.href,'[DB]'));
    for(const name of Object.keys(ids))await login(name,name!=='pending_a');
    await status('anonymous','/api/assistants',{},401,'sin sesión no se listan asistentes');
    for(const actor of ['anonymous','teacher_a','student_a']){
        await status(actor,'/api/admin/operations',{},403,actor+' no consulta el estado operativo');
        await status(actor,'/api/admin/incidents',{},403,actor+' no consulta incidencias');
        await status(actor,'/api/admin/incidents',json('POST',{title:'Forged',description:'Forged'}),403,actor+' no registra incidencias');
    }
    await status('teacher_a','/es/admin/operations',{},307,'la página operativa exige administrador');
    await status('josefranciscolorenzo','/es/admin/operations',{},200,'el administrador abre el panel operativo');
    const health=await status('josefranciscolorenzo','/api/admin/operations',{},200,'el administrador consulta diagnósticos sin inferencia');
    const healthData=await health.json();
    check('diagnóstico sin datos privados ni credenciales',Array.isArray(healthData.checks)&&!JSON.stringify(healthData).includes('SYNTHETIC_PRIVATE_MESSAGE')&&!JSON.stringify(healthData).includes(target.href));
    const incidentResponse=await status('josefranciscolorenzo','/api/admin/incidents',json('POST',{title:'Incidencia sintética',description:'Fallo simulado, sin datos personales'}),201,'administración registra una incidencia');
    const incident=(await incidentResponse.json()).incident;
    const incidentList=await(await request('josefranciscolorenzo','/api/admin/incidents')).json();
    check('incidencia persistida con autor de sesión',incidentList.incidents.some(i=>i.id===incident.id&&i.createdById===ids.josefranciscolorenzo));
    await status('teacher_a','/api/admin/incidents',json('PATCH',{id:incident.id,resolution:'Intento ajeno'}),403,'docente no resuelve incidencias');
    await status('josefranciscolorenzo','/api/admin/incidents',json('PATCH',{id:incident.id,resolution:'Servicio comprobado con datos sintéticos'}),200,'administración registra una resolución');
    await status('josefranciscolorenzo','/api/admin/incidents',json('PATCH',{id:incident.id,resolution:'Intento de sobrescritura'}),409,'una resolución cerrada no se sobrescribe');
    await status('josefranciscolorenzo','/api/admin/incidents',json('POST',{title:'a'.repeat(161),description:'Too long'}),400,'se valida el tamaño de las incidencias');

    await status('anonymous','/api/guide',{},401,'la descarga de la guía exige sesión');
    await status('student_a','/api/guide',{},403,'el alumnado no descarga la guía de gestión');
    const teacherGuide=await status('teacher_a','/es/teacher/guide',{},200,'el docente abre su guía');
    const teacherGuideText=await teacherGuide.text();
    check('la guía docente no muestra administración',teacherGuideText.includes('Guía de uso del profesorado')&&!teacherGuideText.includes('Administrar centros, cursos y cuentas'));
    await status('teacher_a','/es/admin/guide',{},307,'un docente no abre la guía administrativa');
    await status('student_a','/es/teacher/guide',{},307,'el alumnado no abre la guía docente');
    const adminGuide=await status('josefranciscolorenzo','/es/admin/guide',{},200,'el administrador abre su guía completa');
    check('la guía administrativa incluye gestión de cuentas',(await adminGuide.text()).includes('Administrar centros, cursos y cuentas'));
    const download=await status('teacher_a','/api/guide',{},200,'el docente descarga su documento');
    check('descarga privada y con contenido docente',download.headers.get('cache-control')==='private, no-store'&&(await download.text()).includes('## Crear y editar asistentes'));

    const listA=await(await request('student_a','/api/assistants')).json();
    check('alumno A solo ve públicos/asignados de A',listA.assistants.length===2&&listA.assistants.every(a=>a.centreId===centreA.id));
    check('el resumen del alumno no contiene instrucciones privadas',listA.assistants.every(a=>!Object.hasOwn(a,'systemPrompt')));
    const listB=await(await request('student_b','/api/assistants')).json();
    check('asignaciones antiguas no eluden el centro B',listB.assistants.length===1&&listB.assistants[0].id===assistants.public_b);
    const teachers=await(await request('teacher_a','/api/users?role=STUDENT')).json();
    check('directorio docente excluye otro centro y pendientes',teachers.length===2&&teachers.every(u=>[ids.student_a,ids.student_a2].includes(u.id)));
    for(const actor of ['teacher_a2','teacher_b','student_a']){
        await status(actor,`/api/assistants/${assistants.private_a}/assign`,{},404,`${actor} no lee asignaciones ajenas`);
        await status(actor,`/api/assistants/${assistants.private_a}/assign`,json('POST',{studentId:ids.student_a2}),404,`${actor} no modifica asignaciones ajenas`);
        await status(actor,`/api/assistants/${assistants.private_a}/documents`,{},404,`${actor} no lista documentos ajenos`);
        await status(actor,`/api/assistants/${assistants.private_a}/documents/${doc.id}`,{method:'DELETE'},404,`${actor} no elimina documentos ajenos`);
        await status(actor,`/api/assistants/${assistants.private_a}`,json('PUT',{name:'Forged',systemPrompt:'Changed'}),404,`${actor} no edita un asistente ajeno`);
    }
    await status('teacher_a',`/api/assistants/${assistants.private_a}/assign`,json('POST',{studentId:ids.student_b}),403,'ni el propietario asigna alumnos de otro centro');
    await status('josefranciscolorenzo',`/api/assistants/${assistants.private_a}/assign`,json('POST',{studentId:ids.student_b}),403,'administración no crea asignaciones incoherentes entre centros');
    await status('teacher_a',`/api/assistants/${assistants.private_a}/assign`,json('POST',{studentId:ids.pending_a}),403,'no se asignan cuentas pendientes');
    await status('teacher_a',`/api/assistants/${assistants.private_a}/assign`,json('POST',{studentId:ids.student_a2}),201,'propietario asigna alumno aprobado de su centro');
    await status('teacher_a2',`/api/assistants/${assistants.private_a}/assign?studentId=${ids.student_a}`,{method:'DELETE'},404,'otro docente no revoca asignaciones');
    await status('teacher_a',`/api/assistants/${assistants.private_a}/documents`,{},200,'propietario lee documentos propios');
    const prompts=await(await request('teacher_a2','/api/system-prompts')).json();
    check('prompts compartidos solo dentro del centro',prompts.length===1&&prompts[0].id===promptA.id);
    await status('student_a','/api/system-prompts',{},403,'alumno no lee la biblioteca docente');
    await status('student_a','/api/system-prompts',json('POST',{title:'Forged',content:'Forged'}),403,'alumno no crea prompts docentes');
    await status('teacher_b',`/api/system-prompts/${promptA.id}`,{method:'DELETE'},404,'otro centro no borra prompts');
    await status('teacher_a','/api/system-prompts',json('POST',{title:'Forged',content:'Forged',centreId:centreB.id}),403,'no se puede falsificar el centro de un prompt');
    await status('teacher_a','/api/assistants',json('POST',{name:'Forged',systemPrompt:'Forged',centreId:centreB.id}),403,'no se puede falsificar el centro de un asistente');
    await status('orphan_teacher','/api/assistants',json('POST',{name:'Unscoped',systemPrompt:'No centre'}),403,'docente sin centro no crea recursos docentes');
    const forbiddenPage=await status('student_a2',`/es/chat/${assistants.public_a}?chatId=${chat.id}`,{},404,'la página rechaza el histórico de otro usuario');
    check('la respuesta de la página ajena no contiene mensajes privados',!(await forbiddenPage.text()).includes('SYNTHETIC_PRIVATE_MESSAGE'));
    const ownPage=await status('student_a',`/es/chat/${assistants.public_a}?chatId=${chat.id}`,{},200,'la página permite el histórico propio');
    check('el propietario sí recibe su mensaje histórico', (await ownPage.text()).includes('SYNTHETIC_PRIVATE_MESSAGE'));
    await status('student_b',`/es/chat/${assistants.public_a}`,{},404,'la página bloquea asistente público de otro centro');
    await status('student_a2',`/es/share/${chat.id}`,{},404,'un enlace antiguo no revela la conversación de otro alumno');
    await status('student_a',`/api/chat/${chat.id}/share`,json('POST',{isPublic:true}),403,'no se publican conversaciones originales');
    await status('student_a2',`/api/chat/${chat.id}/quiz`,{},404,'no se genera quiz de conversaciones ajenas');
    await status('student_a','/api/chat',json('POST',{assistantId:assistants.private_a,chatId:chat.id,messages:[{role:'user',content:'Synthetic'}]}),404,'se rechaza chatId de otro asistente antes de inferencia');
    await status('student_b','/api/chat',json('POST',{assistantId:assistants.public_a,messages:[{role:'user',content:'Synthetic'}]}),404,'chat API bloquea acceso cruzado antes de inferencia');
    await status('teacher_a','/api/debug/rag',{},401,'debug global no disponible para docentes');
    const aBefore=await(await request('teacher_a','/api/assistants')).json();check('docente no ve asistentes de otros propietarios',aBefore.assistants.length===3&&aBefore.assistants.every(a=>a.createdById===ids.teacher_a));
    await db`UPDATE users SET centre_id=${centreB.id} WHERE id=${ids.teacher_a}`;
    const moved=await(await request('teacher_a','/api/auth/session')).json();check('una sesión existente actualiza el cambio de centro',moved.user.centreId===centreB.id);
    await status('teacher_a',`/api/assistants/${assistants.private_a}`,{},404,'el docente trasladado pierde acceso a recursos del centro anterior');
    await db`UPDATE users SET centre_id=${centreA.id} WHERE id=${ids.teacher_a}`;
    await db`UPDATE users SET centre_id=${centreB.id} WHERE id=${ids.student_a}`;
    const afterMove=await(await request('student_a','/api/chats')).json();check('tras cambiar de centro no se devuelve el histórico del centro anterior',afterMove.length===0);
    await status('student_a',`/es/chat/${assistants.public_a}?chatId=${chat.id}`,{},404,'una cookie existente no conserva acceso a mensajes del centro anterior');
    await db`UPDATE users SET centre_id=${centreA.id} WHERE id=${ids.student_a}`;
    await db`UPDATE users SET approval_status='REJECTED' WHERE id=${ids.student_a}`;
    await status('student_a','/api/assistants',{},401,'revocar aprobación invalida una sesión existente');
    await status('josefranciscolorenzo',`/api/assistants/${assistants.unscoped}`,{},200,'administración conserva acceso a recursos sin clasificar');
    await status('josefranciscolorenzo',`/api/assistants/${assistants.public_a}`,json('PUT',{name:'Moved',systemPrompt:'Moved',centreId:centreB.id}),409,'un asistente clasificado no cambia de centro accidentalmente');
    await status('josefranciscolorenzo','/es/admin/changelog',{},200,'el administrador conserva el historial de versiones');

    // Bulk CSV tests use only this disposable database and synthetic credentials.
    const [bulkCourseA]=await db`INSERT INTO courses (centre_id,name) VALUES (${centreA.id},'Curso CSV A') RETURNING id`;
    const [bulkCourseB]=await db`INSERT INTO courses (centre_id,name) VALUES (${centreB.id},'Curso CSV B') RETURNING id`;
    const csvHeader='usuario;contrasena;nombre;perfil;curso\n';
    const bulkCsv=csvHeader+'bulk_student;'+password+';Alumno sintético;alumno;\n'+'bulk_teacher;'+password+';Profesor sintético;profesor;';
    const bulkPayload={mode:'preview',centreId:centreA.id,defaultCourseId:bulkCourseA.id,approve:false,importId:randomUUID(),csv:bulkCsv};
    for(const actor of ['anonymous','teacher_a','student_a2']){
        await status(actor,'/api/admin/users/import',{},actor==='anonymous'?401:403,actor+' no descarga la plantilla de importación');
        await status(actor,'/api/admin/users/import',json('POST',bulkPayload),actor==='anonymous'?401:403,actor+' no previsualiza usuarios en bloque');
        await status(actor,'/api/admin/users/import',json('POST',{...bulkPayload,mode:'import'}),actor==='anonymous'?401:403,actor+' no importa usuarios en bloque');
    }
    const template=await status('josefranciscolorenzo','/api/admin/users/import',{},200,'administración descarga plantilla CSV');
    check('la plantilla no distribuye contraseñas y es privada',(await template.text()).includes('alumno_ejemplo;;')&&template.headers.get('cache-control')==='private, no-store');
    const bulkPage=await status('josefranciscolorenzo','/es/admin/users',{},200,'la página de usuarios muestra importación CSV');
    check('el formulario de carga está disponible',(await bulkPage.text()).includes('Crear usuarios en bloque con CSV'));
    const previewResponse=await status('josefranciscolorenzo','/api/admin/users/import',json('POST',bulkPayload),200,'vista previa válida de alumnos y profesores');
    const previewText=await previewResponse.text();
    check('la vista previa no devuelve contraseñas',!previewText.includes(password)&&JSON.parse(previewText).preview.total===2);
    const [beforeBulk]=await db`SELECT count(*)::int AS count FROM users WHERE username LIKE 'bulk_%'`;
    check('previsualizar no crea cuentas',beforeBulk.count===0);
    await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,defaultCourseId:bulkCourseB.id}),400,'no se acepta curso predeterminado de otro centro');
    const badProfile=csvHeader+'bulk_valid;'+password+';Válido;alumno;\n'+'bulk_admin;'+password+';Inválido;ADMIN;';
    await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,mode:'import',csv:badProfile}),422,'un perfil administrativo bloquea todo el lote');
    const [afterInvalid]=await db`SELECT count(*)::int AS count FROM users WHERE username LIKE 'bulk_%'`;
    check('no se crea la fila válida de un lote con errores',afterInvalid.count===0);
    await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,mode:'import',csv:csvHeader+'josefranciscolorenzo;'+password+';Intento;profesor;'}),422,'el CSV protege al administrador reservado');
    const duplicateCsv=csvHeader+'bulk_dup;'+password+';Primero;alumno;\n'+'BULK_DUP;'+password+';Segundo;profesor;';
    await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,csv:duplicateCsv}),422,'se detectan duplicados dentro del archivo');
    await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,csv:csvHeader+'bulk_cross;'+password+';Cruce;alumno;'+bulkCourseB.id}),422,'una fila no asigna cursos de otro centro');
    await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,actorId:ids.teacher_a}),400,'no se acepta un autor falsificado');
    const imported=await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,mode:'import'}),201,'creación atómica del lote pendiente');
    check('el recibo no devuelve contraseñas',!(await imported.text()).includes(password));
    const bulkUsers=await db`SELECT * FROM users WHERE username IN ('bulk_student','bulk_teacher') ORDER BY username`;
    check('se crean dos cuentas pendientes en su centro y curso',bulkUsers.length===2&&bulkUsers.every(u=>u.approval_status==='PENDING'&&u.centre_id===centreA.id&&u.course_id===bulkCourseA.id));
    check('contraseñas almacenadas mediante bcrypt',bulkUsers.every(u=>u.password_hash!==password)&&(await Promise.all(bulkUsers.map(u=>bcrypt.compare(password,u.password_hash)))).every(Boolean));
    const receipts=await db`SELECT * FROM csv_user_imports WHERE id=${bulkPayload.importId}`;
    check('el registro del lote no conserva contraseñas ni CSV',receipts.length===1&&receipts[0].actor_id===ids.josefranciscolorenzo&&!JSON.stringify(receipts).includes(password)&&receipts[0].row_count===2);
    await login('bulk_student',false);
    await status('josefranciscolorenzo','/api/users',json('PATCH',{id:bulkUsers.find(u=>u.username==='bulk_student').id,approvalStatus:'APPROVED'}),200,'se aprueba una cuenta creada por CSV');
    await login('bulk_student',true);
    const replay=await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,mode:'import'}),200,'reintento con el mismo identificador no duplica cuentas');
    check('el reintento reconoce el recibo anterior',(await replay.json()).receipt.replayed===true);
    await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,mode:'import',approve:true}),409,'un identificador no se reutiliza con otra aprobación');
    await status('josefranciscolorenzo','/api/admin/users/import',json('POST',{...bulkPayload,importId:randomUUID()}),422,'un nuevo lote detecta los usuarios ya creados');
    const approvedPayload={...bulkPayload,mode:'import',approve:true,importId:randomUUID(),csv:bulkCsv.replaceAll('bulk_student','bulk_approved_student').replaceAll('bulk_teacher','bulk_approved_teacher')};
    const concurrent=await Promise.all([request('josefranciscolorenzo','/api/admin/users/import',json('POST',approvedPayload)),request('josefranciscolorenzo','/api/admin/users/import',json('POST',approvedPayload))]);
    check('dos confirmaciones simultáneas crean el lote una sola vez',concurrent.map(r=>r.status).sort().join(',')==='200,201');
    check('el alumno y el profesor aprobados pueden entrar',(await login('bulk_approved_student')).user.role==='STUDENT'&&(await login('bulk_approved_teacher')).user.role==='TEACHER');
    // Fail the receipt write after the account insert to prove transaction rollback.
    await db.unsafe(`CREATE FUNCTION reject_test_csv_receipt() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic receipt failure'; END; $$; CREATE TRIGGER reject_test_csv_receipt BEFORE INSERT ON csv_user_imports FOR EACH ROW EXECUTE FUNCTION reject_test_csv_receipt();`);
    const rollbackPayload={...approvedPayload,importId:randomUUID(),csv:bulkCsv.replaceAll('bulk_student','bulk_rollback_student').replaceAll('bulk_teacher','bulk_rollback_teacher')};
    await status('josefranciscolorenzo','/api/admin/users/import',json('POST',rollbackPayload),503,'un fallo al registrar el lote produce error controlado');
    const [rolledBack]=await db`SELECT count(*)::int AS count FROM users WHERE username LIKE 'bulk_rollback_%'`;
    check('el fallo posterior a la inserción revierte todas las cuentas',rolledBack.count===0);
    await db.unsafe('DROP TRIGGER reject_test_csv_receipt ON csv_user_imports; DROP FUNCTION reject_test_csv_receipt()');
    const [finalAdmin]=await db`SELECT password_hash FROM users WHERE username='josefranciscolorenzo'`;
    check('la cuenta administradora conserva su contraseña',finalAdmin.password_hash===hash);

    // T04: curricular context and group grants use the same isolated fixtures.
    await db`UPDATE users SET approval_status='APPROVED',course_id=${bulkCourseA.id} WHERE id IN (${ids.student_a},${ids.student_a2})`;
    await db`UPDATE users SET course_id=${bulkCourseB.id} WHERE id=${ids.student_b}`;
    await login('student_a');
    const curriculum='/api/curriculum';
    const update=async(actor,data,expected=200,label=data.kind)=>status(actor,curriculum,json('POST',data),expected,label);
    const create=async(actor,data,label)=>{const r=await update(actor,data,200,label);return (await r.json()).result;};
    await status('anonymous',curriculum,{},401,'currículo exige sesión');
    await status('student_a',curriculum,{},403,'alumnado no lee la gestión curricular');
    await update('student_a',{kind:'family',name:'Forged'},403,'alumnado no modifica currículo');
    await update('teacher_a',{kind:'family',name:'Forged'},403,'solo administración crea familias');
    await status('teacher_a','/es/admin/curriculum',{},307,'página curricular administrativa protegida');
    await status('teacher_a','/es/teacher/curriculum',{},200,'docente abre currículo y grupos');
    await status('student_a','/es/teacher/curriculum',{},307,'alumnado no abre la gestión de grupos');
    const family=await create('josefranciscolorenzo',{kind:'family',name:'Familia sintética'},'administración crea familia');
    const cycle=await create('josefranciscolorenzo',{kind:'cycle',name:'Ciclo sintético',familyId:family.id},'administración crea ciclo');
    await update('josefranciscolorenzo',{kind:'courseCycle',courseId:bulkCourseA.id,cycleId:cycle.id},200,'se clasifica el curso sin mover matrículas');
    await update('teacher_a',{kind:'module',name:'Forbidden',courseId:bulkCourseA.id},403,'docente no crea módulos de catálogo');
    await update('josefranciscolorenzo',{kind:'period',name:'Inválido',centreId:centreA.id,startsOn:'2026-02-30',endsOn:'2026-06-30'},400,'fechas inexistentes rechazadas');
    await update('josefranciscolorenzo',{kind:'period',name:'Invertido',centreId:centreA.id,startsOn:'2027-06-30',endsOn:'2026-09-01'},400,'periodos invertidos rechazados');
    const periodA=await create('josefranciscolorenzo',{kind:'period',name:'Periodo A',centreId:centreA.id,startsOn:'2026-09-01',endsOn:'2027-06-30'},'periodo de A');
    const periodB=await create('josefranciscolorenzo',{kind:'period',name:'Periodo B',centreId:centreB.id,startsOn:'2026-09-01',endsOn:'2027-06-30'},'periodo de B');
    const periodOther=await create('josefranciscolorenzo',{kind:'period',name:'Otro periodo A',centreId:centreA.id,startsOn:'2027-09-01',endsOn:'2028-06-30'},'segundo periodo A');
    const moduleA=await create('josefranciscolorenzo',{kind:'module',name:'Módulo A',courseId:bulkCourseA.id},'módulo A');
    const moduleB=await create('josefranciscolorenzo',{kind:'module',name:'Módulo B',courseId:bulkCourseB.id},'módulo B');
    await update('teacher_a',{kind:'activity',name:'Cross',moduleId:moduleB.id,periodId:periodB.id},404,'docente no crea actividades en otro centro');
    await update('teacher_a',{kind:'activity',name:'Cross period',moduleId:moduleA.id,periodId:periodB.id},400,'actividad no mezcla centros por periodo');
    const activityA=await create('teacher_a',{kind:'activity',name:'Actividad A',moduleId:moduleA.id,periodId:periodA.id},'actividad propia A');
    const activityOther=await create('teacher_a2',{kind:'activity',name:'Actividad ajena A',moduleId:moduleA.id,periodId:periodA.id},'actividad propia de otro docente del mismo centro');
    await create('teacher_b',{kind:'activity',name:'Actividad B',moduleId:moduleB.id,periodId:periodB.id},'actividad propia B');
    await update('teacher_a',{kind:'group',name:'Cross group',courseId:bulkCourseB.id,periodId:periodB.id},404,'docente no crea grupos de otro centro');
    await update('teacher_a',{kind:'group',name:'Cross group period',courseId:bulkCourseA.id,periodId:periodB.id},400,'grupo no mezcla periodos de otro centro');
    const groupA=await create('teacher_a',{kind:'group',name:'Grupo sintético A',courseId:bulkCourseA.id,periodId:periodA.id},'docente crea grupo de su curso');
    const groupB=await create('teacher_b',{kind:'group',name:'Grupo sintético B',courseId:bulkCourseB.id,periodId:periodB.id},'otro centro crea su grupo');
    const groupOther=await create('teacher_a',{kind:'group',name:'Otro periodo',courseId:bulkCourseA.id,periodId:periodOther.id},'grupo en otro periodo');
    const [legacyGroup]=await db`INSERT INTO student_groups (name) VALUES ('Grupo anterior sin clasificar') RETURNING id`;
    await db`INSERT INTO student_group_members (group_id,user_id) VALUES (${legacyGroup.id},${ids.student_b})`;
    await db`INSERT INTO assistant_group_access (group_id,assistant_id,granted_by_id) VALUES (${legacyGroup.id},${assistants.private_a},${ids.teacher_a})`;
    const overviewA=await(await request('teacher_a',curriculum)).json();
    check('currículo docente solo expone su centro, grupos y actividades propias',overviewA.centres.length===1&&overviewA.courses.every(c=>c.centreId===centreA.id)&&overviewA.activities.every(a=>a.createdById===ids.teacher_a)&&overviewA.groups.every(g=>g.createdById===ids.teacher_a)&&!overviewA.groups.some(g=>g.id===legacyGroup.id));
    const overviewAdmin=await(await request('josefranciscolorenzo',curriculum)).json();
    check('administración identifica grupos antiguos sin inventar relaciones',overviewAdmin.groups.some(g=>g.id===legacyGroup.id&&g.centreId===null&&!g.isActive));
    for(const actor of ['teacher_a2','teacher_b']){
        await status(actor,curriculum+'?groupId='+groupA.id,{},404,actor+' no lee el grupo ajeno');
        await update(actor,{kind:'member',id:groupA.id,userId:ids.student_a},404,actor+' no matricula en el grupo ajeno');
    }
    await update('teacher_a',{kind:'member',id:groupA.id,userId:ids.student_b},400,'matrícula entre centros rechazada');
    await update('teacher_a',{kind:'member',id:groupA.id,userId:ids.pending_a},400,'matrícula pendiente rechazada');
    await db`UPDATE users SET course_id=${bulkCourseB.id} WHERE id=${ids.student_a2}`;
    await update('teacher_a',{kind:'member',id:groupA.id,userId:ids.student_a2},400,'curso ajeno rechazado aunque el centro coincida');
    await db`UPDATE users SET course_id=${bulkCourseA.id} WHERE id=${ids.student_a2}`;
    await update('teacher_a',{kind:'member',id:groupA.id,userId:ids.student_a},200,'matrícula válida');
    await Promise.all([update('teacher_a',{kind:'member',id:groupA.id,userId:ids.student_a2},200,'matrícula concurrente uno'),update('teacher_a',{kind:'member',id:groupA.id,userId:ids.student_a2},200,'matrícula concurrente dos')]);
    const [memberCount]=await db`SELECT count(*)::int AS n FROM student_group_members WHERE group_id=${groupA.id} AND user_id=${ids.student_a2}`;
    check('matriculación concurrente no duplica filas',memberCount.n===1);
    const assistantData={purpose:'Práctica sintética',level:'Nivel sintético',helpStyle:'Ofrecer pistas',limitations:'Derivar al docente',sourceNotes:'Sin fuentes documentales activas',initialMessage:'Saludo curricular sintético',name:'Asistente curricular sintético',systemPrompt:'PRIVATE_CURRICULUM_PROMPT',courseId:bulkCourseA.id,activityId:activityA.id,isPublic:false};
    await status('teacher_a','/api/assistants',json('POST',{...assistantData,courseId:bulkCourseB.id}),400,'asistente no admite curso ajeno');
    await status('teacher_a','/api/assistants',json('POST',{...assistantData,activityId:activityOther.id}),400,'asistente no usa actividad de otro docente');
    const groupAssistant=await(await(await status('teacher_a','/api/assistants',json('POST',assistantData),200,'asistente vinculado al curso y actividad')).json()).assistant;
    await update('teacher_a',{kind:'assistant',id:groupA.id,assistantId:assistants.other_a},404,'grupo no permite administrar asistentes ajenos');
    await update('teacher_a',{kind:'assistant',id:groupOther.id,assistantId:groupAssistant.id},400,'actividad no se asigna a grupo de otro periodo');
    async function reviewPublish(id,label){
        const current=await(await request('teacher_a','/api/assistants/'+id)).json();
        await status('teacher_a','/api/assistants/'+id+'/versions',json('POST',{action:'review',versionId:current.latestVersionId,note:'Revisión sintética del docente'}),200,'enviar a revisión '+label);
        await status('josefranciscolorenzo','/api/assistants/'+id+'/versions',json('POST',{action:'publish',versionId:current.latestVersionId,note:'Validación sintética administrativa'}),200,'publicar '+label);
    }
    await reviewPublish(groupAssistant.id,'asistente curricular');
    await update('teacher_a',{kind:'assistant',id:groupA.id,assistantId:groupAssistant.id},200,'asistente propio asignado al grupo');
    const listGrouped=await(await request('student_a','/api/assistants')).json();
    check('grupo da acceso al asistente privado sin asignación individual',listGrouped.assistants.some(a=>a.id===groupAssistant.id));
    await status('student_a','/es/chat/'+groupAssistant.id,{},200,'chat por grupo autorizado');
    const [groupChat]=await db`INSERT INTO chats (user_id,assistant_id,title) VALUES (${ids.student_a},${groupAssistant.id},'Conversación curricular sintética') RETURNING id`;
    await db`INSERT INTO messages (chat_id,role,content) VALUES (${groupChat.id},'user','SYNTHETIC_GROUP_MESSAGE')`;
    const historyGrouped=await(await request('student_a','/api/chats')).json();
    check('histórico propio admite el acceso por grupo',historyGrouped.some(c=>c.id===groupChat.id));
    await update('teacher_a',{kind:'groupState',id:groupA.id,isActive:false},200,'archivar grupo');
    check('archivar retira el asistente de los listados',!(await(await request('student_a','/api/assistants')).json()).assistants.some(a=>a.id===groupAssistant.id));
    check('archivar retira su histórico de los listados',!(await(await request('student_a','/api/chats')).json()).some(c=>c.id===groupChat.id));
    await status('student_a','/es/chat/'+groupAssistant.id+'?chatId='+groupChat.id,{},404,'histórico del grupo archivado no se lee por URL');
    await status('student_a','/api/chat',json('POST',{assistantId:groupAssistant.id,messages:[{role:'user',content:'Synthetic'}]}),404,'grupo archivado bloquea chat antes de inferencia');
    await status('student_a','/api/chat/'+groupChat.id+'/quiz',{},404,'grupo archivado bloquea quiz antes de inferencia');
    await update('teacher_a',{kind:'groupState',id:groupA.id,isActive:true},200,'reactivar grupo');
    await db`UPDATE users SET course_id=${bulkCourseB.id} WHERE id=${ids.student_a}`;
    await status('student_a','/es/chat/'+groupAssistant.id,{},404,'cambio de curso invalida matrícula en la próxima petición');
    await db`UPDATE users SET course_id=${bulkCourseA.id} WHERE id=${ids.student_a}`;
    await update('teacher_a',{kind:'member',id:groupA.id,userId:ids.student_a,remove:true},200,'retirar matrícula');
    await status('student_a','/es/chat/'+groupAssistant.id,{},404,'retirada de matrícula invalida acceso');
    await update('teacher_a',{kind:'member',id:groupA.id,userId:ids.student_a},200,'reponer matrícula para ensayo');
    await status('teacher_a','/api/assistants/'+groupAssistant.id,json('PUT',{...assistantData,isPublic:true}),200,'publicar asistente en su curso');
    await reviewPublish(groupAssistant.id,'visibilidad pública curricular');
    const [otherCourse]=await db`INSERT INTO courses (centre_id,name) VALUES (${centreA.id},'Otro curso del centro A') RETURNING id`;
    await db`UPDATE users SET course_id=${otherCourse.id} WHERE id=${ids.student_a2}`;
    await status('student_a2','/es/chat/'+groupAssistant.id,{},404,'público curricular no significa todo el centro');
    await status('teacher_a','/api/assistants/'+groupAssistant.id+'/assign',json('POST',{studentId:ids.student_a2}),403,'asignación directa tampoco elude curso');
    await db`INSERT INTO assistant_access (assistant_id,user_id,granted_by_id) VALUES (${groupAssistant.id},${ids.student_a2},${ids.teacher_a})`;
    await status('student_a2','/es/chat/'+groupAssistant.id,{},404,'asignación directa antigua no elude curso actual');
    await status('teacher_a','/api/assistants/'+groupAssistant.id,json('PUT',assistantData),200,'volver a privado');
    await reviewPublish(groupAssistant.id,'visibilidad privada curricular');
    await update('josefranciscolorenzo',{kind:'responsible',id:groupA.id,userId:ids.teacher_b},400,'responsable de otro centro rechazado');
    await update('teacher_a',{kind:'responsible',id:groupA.id,userId:ids.teacher_a2},403,'docente no delega responsables sin administración');
    await update('josefranciscolorenzo',{kind:'responsible',id:groupA.id,userId:ids.teacher_a2},200,'administración añade responsable aprobado');
    await status('teacher_a2',curriculum+'?groupId='+groupA.id,{},200,'responsable adicional accede al grupo');
    await status('teacher_a2','/api/assistants/'+groupAssistant.id,{},404,'ser responsable no permite editar asistente ajeno');
    await update('teacher_a2',{kind:'assistant',id:groupA.id,assistantId:assistants.other_a},200,'responsable adicional asigna su propio asistente');
    await update('josefranciscolorenzo',{kind:'responsible',id:groupA.id,userId:ids.teacher_a2,remove:true},200,'retirar responsable adicional');
    const stillAccessible=await(await request('student_a','/api/assistants')).json();
    check('retirar responsable revoca sus concesiones de grupo',!stillAccessible.assistants.some(a=>a.id===assistants.other_a));
    await status('teacher_a2',curriculum+'?groupId='+groupA.id,{},404,'responsable retirado no conserva acceso');
    const detailResponse=await status('teacher_a',curriculum+'?groupId='+groupA.id,{},200,'propietario consulta gestión de grupo');
    const detailText=await detailResponse.text();
    check('grupo no expone hashes, correo ni conversaciones',!detailText.includes(password)&&!detailText.includes('passwordHash')&&!detailText.includes('@synthetic.invalid')&&!detailText.includes('SYNTHETIC_GROUP_MESSAGE')&&!detailText.includes('PRIVATE_CURRICULUM_PROMPT'));
    await update('teacher_a',{kind:'groupState',id:legacyGroup.id,isActive:true},404,'docente no activa grupo antiguo');
    await update('josefranciscolorenzo',{kind:'groupState',id:legacyGroup.id,isActive:true},409,'grupo sin clasificar no puede activarse');
    await update('josefranciscolorenzo',{kind:'classifyGroup',id:legacyGroup.id,courseId:bulkCourseA.id,periodId:periodA.id,teacherId:ids.teacher_a},200,'clasificación explícita del grupo anterior');
    const [legacyAfter]=await db`SELECT g.is_active,(SELECT count(*)::int FROM student_group_members WHERE group_id=g.id) AS members,(SELECT count(*)::int FROM assistant_group_access WHERE group_id=g.id) AS grants FROM student_groups g WHERE g.id=${legacyGroup.id}`;
    check('clasificar no reactiva matrículas y concesiones sin revisar',!legacyAfter.is_active&&legacyAfter.members===0&&legacyAfter.grants===0);
    await update('josefranciscolorenzo',{kind:'classifyGroup',id:groupA.id,courseId:bulkCourseB.id,periodId:periodB.id,teacherId:ids.teacher_b},409,'grupo clasificado no se traslada entre centros');
    await update('teacher_b',{kind:'assistant',id:groupB.id,assistantId:groupAssistant.id},404,'otro centro no asigna el asistente curricular');

    // T05: immutable configuration, review and execution against a local fake provider.
    const lifeData={...assistantData,name:'Versionado sintético',initialMessage:'SALUDO_LITERAL_UNO',temperature:0,providerId:'configured',modelId:'synthetic-one',modelRevision:null,isPublic:true};
    const incomplete=await(await(await status('teacher_a','/api/assistants',json('POST',{name:'Ficha incompleta',systemPrompt:'Prueba incompleta'}),200,'borrador puede guardar ficha incompleta')).json()).assistant;
    await status('teacher_a','/api/assistants/'+incomplete.id+'/versions',json('POST',{action:'review',versionId:incomplete.latestVersionId,note:'Solicitud incompleta para ensayo'}),200,'enviar ficha incompleta a revisión');
    await status('josefranciscolorenzo','/api/assistants/'+incomplete.id+'/versions',json('POST',{action:'publish',versionId:incomplete.latestVersionId,note:'Intento de publicación incompleta'}),400,'validación administrativa impide publicar ficha incompleta');
    const life=await(await(await status('teacher_a','/api/assistants',json('POST',lifeData),200,'crear asistente como borrador versionado')).json()).assistant;
    const lifePath='/api/assistants/'+life.id+'/versions';
    await status('student_a','/es/chat/'+life.id,{},404,'el alumnado no usa un borrador');
    await status('student_a',lifePath,{},404,'el alumnado no inspecciona configuraciones ni versiones');
    await status('teacher_a2',lifePath,{},404,'otro docente del centro no lee versiones');
    await status('teacher_b',lifePath,{},404,'otro centro no lee versiones');
    await status('anonymous','/api/assistant-models',{},401,'el catálogo de modelos exige sesión');
    await status('student_a','/api/assistant-models',{},403,'el alumnado no lee el catálogo técnico');
    const options=await(await request('teacher_a','/api/assistant-models')).json();
    check('el catálogo de modelos oculta URLs y claves',options.models.length===3&&!JSON.stringify(options).includes(fakeInferenceBase)&&!JSON.stringify(options).includes('apiKey'));
    await status('teacher_a','/api/assistants',json('POST',{...lifeData,modelId:'invented-model'}),400,'modelo fuera de catálogo rechazado');
    await status('teacher_a','/api/assistants',json('POST',{...lifeData,retrievalMode:'enabled'}),400,'no se presenta RAG desactivado como activo');
    await status('teacher_a',lifePath,json('POST',{action:'publish',versionId:life.latestVersionId,note:'Intento de publicación'}),403,'docente no se autoaprueba');
    await status('josefranciscolorenzo',lifePath,json('POST',{action:'publish',versionId:life.latestVersionId,note:'Intento sin revisión'}),409,'ni administración publica sin envío a revisión');
    await reviewPublish(life.id,'primera versión');
    const callsBeforeGreeting=inference.length;
    const greeting=await status('student_a','/api/chat',json('POST',{assistantId:life.id,messages:[{role:'user',content:'[[INTRODUCE_YOURSELF]]'}]}),200,'saludo literal versionado');
    const lifeChat=greeting.headers.get('x-chat-id');const greetingText=await greeting.text();
    check('saludo exacto no llama al proveedor',greetingText.includes('SALUDO_LITERAL_UNO')&&inference.length===callsBeforeGreeting&&greeting.headers.get('x-assistant-version-id')===life.latestVersionId);
    const responseOne=await status('student_a','/api/chat',json('POST',{assistantId:life.id,chatId:lifeChat,messages:[{role:'user',content:'Consulta sintética'}]}),200,'respuesta con versión uno');await responseOne.text();
    check('chat usa el modelo y temperatura cero de la versión',inference.at(-1).model==='synthetic-one'&&inference.at(-1).temperature===0&&JSON.stringify(inference.at(-1).messages).includes(lifeData.systemPrompt));
    const beforeVersion=await(await request('teacher_a',lifePath)).json();
    const changed={...lifeData,name:'BORRADOR_NO_PUBLICADO',initialMessage:'SALUDO_LITERAL_DOS',systemPrompt:'INSTRUCCIONES_VERSION_DOS',providerId:'secondary',modelId:'synthetic-two',temperature:0.2,baseVersionId:life.latestVersionId};
    const latest=await(await status('teacher_a','/api/assistants/'+life.id,json('PUT',changed),200,'editar crea segunda versión')).json();
    const stillPublished=await(await request('student_a','/api/assistants')).json();
    check('el listado del alumnado conserva los datos publicados',stillPublished.assistants.some(a=>a.id===life.id&&a.name==='Versionado sintético')&&!JSON.stringify(stillPublished).includes('BORRADOR_NO_PUBLICADO'));
    await status('teacher_a','/api/assistants/'+life.id,json('PUT',changed),409,'edición sobre una versión antigua se rechaza');
    const versionsAfter=await(await request('teacher_a',lifePath)).json();
    check('guardar no modifica la configuración anterior',versionsAfter.versions.length===2&&JSON.stringify(versionsAfter.versions.find(v=>v.id===life.latestVersionId).config)===JSON.stringify(beforeVersion.versions[0].config));
    await assert.rejects(db`UPDATE assistant_versions SET config='{}'::jsonb WHERE id=${life.latestVersionId}`);
    check('PostgreSQL bloquea la modificación de versiones',true);
    await status('teacher_a',lifePath,json('POST',{action:'review',versionId:latest.latestVersionId,note:'Revisar segunda versión sintética'}),200,'enviar segunda versión a revisión');
    await status('josefranciscolorenzo',lifePath,json('POST',{action:'changes',versionId:latest.latestVersionId,note:'Solicitar una nueva comprobación docente'}),200,'administración solicita cambios con motivo');
    await reviewPublish(life.id,'segunda versión tras revisión');
    const oldResponse=await status('student_a','/api/chat',json('POST',{assistantId:life.id,chatId:lifeChat,messages:[{role:'user',content:'Continuación sintética'}]}),200,'histórico conserva su versión después de publicar otra');await oldResponse.text();
    check('continuar usa instrucciones, modelo y temperatura históricos',oldResponse.headers.get('x-assistant-version-id')===life.latestVersionId&&inference.at(-1).model==='synthetic-one'&&inference.at(-1).providerRoute==='/v1/chat/completions'&&inference.at(-1).temperature===0&&!JSON.stringify(inference.at(-1)).includes('INSTRUCCIONES_VERSION_DOS'));
    const newGreeting=await status('student_a','/api/chat',json('POST',{assistantId:life.id,messages:[{role:'user',content:'[[INTRODUCE_YOURSELF]]'}]}),200,'nueva conversación usa la versión publicada dos');
    const secondChat=newGreeting.headers.get('x-chat-id');check('nuevo saludo es el de la segunda versión',(await newGreeting.text()).includes('SALUDO_LITERAL_DOS'));
    const newReply=await status('student_a','/api/chat',json('POST',{assistantId:life.id,chatId:secondChat,messages:[{role:'user',content:'Otra consulta sintética'}]}),200,'respuesta con modelo dos');await newReply.text();
    check('modelo dos e instrucciones nuevas se usan realmente',inference.at(-1).model==='synthetic-two'&&inference.at(-1).providerRoute==='/secondary/v1/chat/completions'&&JSON.stringify(inference.at(-1)).includes('INSTRUCCIONES_VERSION_DOS'));
    const oldQuiz=await status('student_a','/api/chat/'+lifeChat+'/quiz',{},200,'quiz usa el proveedor histórico del chat');
    check('quiz válido conserva modelo y versión',Array.isArray(await oldQuiz.json())&&inference.at(-1).model==='synthetic-one'&&oldQuiz.headers.get('x-assistant-version-id')===life.latestVersionId);
    const newQuiz=await status('student_a','/api/chat/'+secondChat+'/quiz',{},200,'quiz nuevo usa el mismo proveedor y versión del chat nuevo');await newQuiz.json();check('quiz nuevo selecciona modelo dos y proveedor dos',inference.at(-1).model==='synthetic-two'&&inference.at(-1).providerRoute==='/secondary/v1/chat/completions');
    const badReply=await request('student_a','/api/chat',json('POST',{assistantId:life.id,chatId:secondChat,messages:[{role:'user',content:'SIMULATE_PROVIDER_FAILURE'}]}));await badReply.text();
    const [failedRun]=await db`SELECT count(*)::int AS n FROM assistant_runs WHERE chat_id=${secondChat} AND kind='CHAT' AND status='ERROR'`;
    check('fallo del proveedor queda registrado sin cambiar de modelo',failedRun.n===1&&inference.at(-1).model==='synthetic-two');
    await status('teacher_a',lifePath,json('POST',{action:'restore',versionId:groupAssistant.latestVersionId,note:'Intento de copia de otra ficha'}),404,'restauración no cruza asistentes');
    const restored=await(await status('teacher_a',lifePath,json('POST',{action:'restore',versionId:life.latestVersionId,note:'Restauración sintética de la primera versión'}),200,'restaurar crea un tercer borrador')).json();
    const restoredHistory=await(await request('teacher_a',lifePath)).json();
    check('restaurar preserva originales y registra procedencia',restoredHistory.versions.length===3&&restoredHistory.versions[0].number===3&&restoredHistory.versions[0].sourceVersionId===life.latestVersionId&&restoredHistory.versions[0].config.modelId==='synthetic-one'&&restored.publishedVersionId===latest.latestVersionId);
    await status('teacher_a',lifePath,json('POST',{action:'disable',versionId:restored.latestVersionId,note:'Desactivación sintética con conservación'}),200,'docente desactiva sin borrar');
    await status('student_a','/api/chat/'+lifeChat+'/quiz',{},404,'desactivación bloquea quiz histórico');
    await status('student_a','/es/chat/'+life.id,{},404,'desactivación bloquea chat');
    check('desactivación retira listados',!(await(await request('student_a','/api/assistants')).json()).assistants.some(a=>a.id===life.id));
    const [preserved]=await db`SELECT (SELECT count(*)::int FROM assistant_versions WHERE assistant_id=${life.id}) AS versions,(SELECT count(*)::int FROM messages WHERE chat_id=${lifeChat}) AS messages,(SELECT count(*)::int FROM assistant_runs WHERE chat_id=${lifeChat}) AS runs`;
    check('desactivar conserva versiones, mensajes y ejecuciones',preserved.versions===3&&preserved.messages>=3&&preserved.runs>=4);
    await assert.rejects(db`DELETE FROM assistant_reviews WHERE assistant_id=${life.id}`);check('decisiones de revisión inmutables en PostgreSQL',true);
    await reviewPublish(life.id,'reactivación validada');
    await status('student_a','/es/chat/'+life.id,{},200,'solo una publicación validada reactiva el acceso');

    if(!process.argv.includes('--rag'))await ingestionCases({db,request,status,check,json,ids,assistants,target:target.href,embeddingBase:fakeInferenceBase,embeddingControl});

    await ragCases({db,request,status,check,json,ids,assistantData,reviewPublish,embeddingBase:fakeInferenceBase,embeddingControl,inference});

    console.log(`Prueba integrada completada: ${count} comprobaciones; solo datos sintéticos.`);
} finally {
    if(server && server.exitCode===null){const stopped=new Promise(resolve=>server.once('exit',resolve));server.kill();await stopped;}
    for(const release of embeddingControl.release)release();
    if(llmServer)await new Promise(resolve=>llmServer.close(resolve));
    if(db)await db.end({timeout:2});
    if(created){await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[database]);await admin.unsafe(`DROP DATABASE "${database}"`);console.log('Base sintética eliminada.');}
    await admin.end({timeout:2});
}
