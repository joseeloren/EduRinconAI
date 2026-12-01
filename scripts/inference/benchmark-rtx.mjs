import {imageFixture} from '../ocr/fixtures.mjs';
// Explicit, destructive only to the generated fixture database; never changes the application database.
import fs from 'node:fs';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import {parse} from 'dotenv';
import {migrateVersioned} from '../../db/migrate-versioned.mjs';
import {cancellationProbe} from './cancel-rtx.mjs';
const profileModule=await import('../../lib/inference/rtx-profile.ts');const {rtxRuntimeProfile,validateRtxInventory,loadSummary}=profileModule.default??profileModule;
const voiceOnly=process.argv.includes('--voice-25'),mixed25=voiceOnly||process.argv.includes('--mixed-25'),baseline=process.argv.includes('--baseline');
if(baseline&&!mixed25)throw Error('--baseline requiere --mixed-25');
const file=process.argv[2],withImages=(mixed25&&!voiceOnly)||process.argv.includes('--images'),withVoice=mixed25||process.argv.includes('--voice'),smoke=process.argv.includes('--smoke');
if(!file||!process.argv.includes('--run'))throw Error('Uso: node scripts/inference/benchmark-rtx.mjs <perfil privado.env> --run. Requiere build y motores reales; crea una base sintética.');
const env=parse(fs.readFileSync(file)),source=new URL(env.DATABASE_URL);
if(!['127.0.0.1','localhost','[::1]'].includes(source.hostname))throw Error('PostgreSQL de ensayo debe ser local.');
const catalogue=JSON.parse(env.ASSISTANT_PROVIDERS_JSON||'[]'),provider=catalogue[0],model=provider?.models?.[0];
if(catalogue.length!==1||provider.models.length!==1||!model.revision||model.maxConcurrency!==25)throw Error('El perfil debe declarar un proveedor/modelo con revisión exacta y maxConcurrency=25.');
const inventory=JSON.parse(fs.readFileSync(env.RTX_INVENTORY_FILE||''));
validateRtxInventory(inventory);const runtime=rtxRuntimeProfile(env);
if(runtime.kind==='llamacpp'&&model.revision!==runtime.weightsSha256)throw Error('La revisión del catálogo no coincide con el GGUF declarado.');
const embeddingBase=env.EMBEDDING_API_BASE_URL?.replace(/\/+$/,'');
if(!embeddingBase||!env.LLM_EMBEDDING_MODEL||!env.LLM_EMBEDDING_REVISION)throw Error('Configura embeddings reales de 768 dimensiones y revisión fija.');
const embeddingURL=embeddingBase+(embeddingBase.endsWith('/v1')?'/embeddings':'/v1/embeddings');
const mode=env.LLM_EMBEDDING_PREFIX_MODE||'none';if(!['none','nomic-v1.5'].includes(mode))throw Error('Prefijo de embeddings no válido.');
const identity=[embeddingURL,env.LLM_EMBEDDING_MODEL,env.LLM_EMBEDDING_REVISION,768];if(mode!=='none')identity.push('search_document: ','search_query: ');
const hash=s=>createHash('sha256').update(s).digest('hex'),profile=hash(JSON.stringify(identity));
const database='mentor_rtx_'+Date.now()+'_'+process.pid,target=new URL(source);target.pathname='/'+database;
const admin=postgres(source.href,{max:1,onnotice:()=>{}}),password=randomBytes(24).toString('hex'),secret=randomBytes(32).toString('hex');
const fixtureImage=withImages?{name:'synthetic.png',contentType:'image/png',url:'data:image/png;base64,'+(await imageFixture()).toString('base64')}:null;
let db,created=false;const servers=[],bases=[],cookies=[],actors=[],samples=[];
const startedAt=new Date().toISOString(),reportFile='.local-inference/rtx-benchmark-'+Date.now()+'-'+process.pid+'.json';
console.log('Informe privado: '+reportFile);
function checkpoint(error=null){fs.mkdirSync('.local-inference',{recursive:true});fs.writeFileSync(reportFile,JSON.stringify({startedAt,at:new Date().toISOString(),completed:false,error,kind:'real-runtime-synthetic-isolated-database',certifiesCapacity:false,inventory,runtime,model:{provider:provider.id,id:model.id,revision:model.revision},phases:loadSummary(samples),samples},null,2),{mode:0o600});}
const percentile=(values,p)=>{const a=values.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?a[Math.ceil(a.length*p)-1]:null;};
async function call(index,path,options={}){return fetch(bases[index%2]+path,{...options,signal:AbortSignal.timeout(630000),headers:{...options.headers,Cookie:cookies[index]||''}});}
async function embed(text){const r=await fetch(embeddingURL,{method:'POST',signal:AbortSignal.timeout(120000),headers:{'Content-Type':'application/json',Authorization:'Bearer '+(env.EMBEDDING_API_KEY||env.LLM_API_KEY||'local')},body:JSON.stringify({model:env.LLM_EMBEDDING_MODEL,input:(mode==='nomic-v1.5'?'search_document: ':'')+text})});if(!r.ok)throw Error('Motor de embeddings no disponible');const v=(await r.json()).data?.[0]?.embedding;if(!Array.isArray(v)||v.length!==768||!v.every(Number.isFinite))throw Error('Vector inválido');return v;}
try{
 await admin.unsafe('CREATE DATABASE "'+database+'"');created=true;await migrateVersioned(target.href);db=postgres(target.href,{max:4,onnotice:()=>{}});
 await db`UPDATE inference_control SET capacity=25,queue_limit=50,max_wait_ms=${mixed25?300000:600000},run_timeout_ms=${mixed25?300000:600000},max_output_tokens=${mixed25?2048:256},max_input_chars=${mixed25?24000:12000},ingestion_paused=true WHERE id=1`;
 const pw=await bcrypt.hash(password,10);
 for(let c=0;c<2;c++){
  const [centre]=await db`INSERT INTO centres(name) VALUES(${'Centro RTX sintético '+c}) RETURNING id`;
  const [teacher]=await db`INSERT INTO users(username,email,name,role,centre_id,password_hash,approval_status,analytics_excluded) VALUES(${'rtx_teacher_'+c},${'teacher'+c+'@synthetic.invalid'},'Docente sintético','TEACHER',${centre.id},${pw},'APPROVED',true) RETURNING id`;
  const [a]=await db`INSERT INTO assistants(name,system_prompt,created_by_id,centre_id,is_public,is_enabled,workflow_status,analytics_excluded) VALUES('RTX sintético','Responde en español y brevemente.',${teacher.id},${centre.id},1,true,'PUBLISHED',true) RETURNING id`;
  const text='Inventario sintético: Teclado 12 unidades a 25 euros; Monitor 8 unidades a 150 euros. El procedimiento sintético de este centro consiste en verificar los permisos, guardar el trabajo y revisar el resultado. Referencia exclusiva del centro: CENTRORTX'+c+'.',vector=await embed(text);
  const [d]=await db`INSERT INTO assistant_documents(assistant_id,name,type,status) VALUES(${a.id},'ensayo.txt','txt','ready') RETURNING id`;
  const [doc]=await db`INSERT INTO document_versions(document_id,number,file_name,sha256,original,file_type,size,provenance,authorized_by_id,model_id,model_revision,profile_hash,status,extraction_complete,total_chunks) VALUES(${d.id},1,'ensayo.txt',${hash(text)},${Buffer.from(text)},'txt',${Buffer.byteLength(text)},'Ensayo sintético RTX',${teacher.id},${env.LLM_EMBEDDING_MODEL},${env.LLM_EMBEDDING_REVISION},${profile},'ready',true,1) RETURNING id`;
  await db`UPDATE assistant_documents SET current_version_id=${doc.id} WHERE id=${d.id}`;
  await db`INSERT INTO document_chunks(document_id,assistant_id,version_id,ordinal,content_hash,embedding_status,content,embedding) VALUES(${d.id},${a.id},${doc.id},0,${hash(text)},'ready',${text},${JSON.stringify(vector)}::vector)`;
  for(const rag of [false,true]){
   const config={imageMode:withImages?'ocr':'disabled',imagePolicy:'image-input-v1',name:'RTX sintético',description:null,systemPrompt:'Responde brevemente.',centreId:centre.id,courseId:null,activityId:null,isPublic:true,temperature:0,avatar:null,purpose:'Ensayo',level:'FP',helpStyle:'Pistas',limitations:'Ensayo sintético',sourceNotes:'Ensayo',initialMessage:'Hola',providerId:provider.id,modelId:model.id,modelRevision:model.revision,retrievalMode:rag?'required':'disabled',retrievalPolicy:'extractive-v1',retrievalSources:rag?[doc.id]:[]};
   const [v]=await db`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES(${a.id},${rag?2:1},${db.json(config)},${teacher.id}) RETURNING id`;
   await db`INSERT INTO assistant_reviews(assistant_id,version_id,actor_id,action,note) VALUES(${a.id},${v.id},${teacher.id},'PUBLISH','Solo ensayo')`;
   await db`UPDATE assistants SET latest_version_id=${v.id},published_version_id=${v.id} WHERE id=${a.id}`;
  }
  // A separate assistant serves free chat; published RAG and text remain independent.
  const [free]=await db`INSERT INTO assistants(name,system_prompt,created_by_id,centre_id,is_public,is_enabled,workflow_status,analytics_excluded) VALUES('RTX texto sintético','Responde brevemente.',${teacher.id},${centre.id},1,true,'PUBLISHED',true) RETURNING id`;
  const [base]=await db`SELECT config FROM assistant_versions WHERE assistant_id=${a.id} AND number=1`;
  const [fv]=await db`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES(${free.id},1,${db.json({...base.config,imageMode:withImages?(model.nativeVision?'vision':'ocr'):'disabled'})},${teacher.id}) RETURNING id`;
  await db`UPDATE assistants SET latest_version_id=${fv.id},published_version_id=${fv.id} WHERE id=${free.id}`;
  await db`INSERT INTO assistant_reviews(assistant_id,version_id,actor_id,action,note) VALUES(${free.id},${fv.id},${teacher.id},'PUBLISH','Solo ensayo')`;
  for(let i=c;i<50;i+=2){const username='rtx_student_'+i;await db`INSERT INTO users(username,email,name,role,centre_id,password_hash,approval_status,analytics_excluded) VALUES(${username},${username+'@synthetic.invalid'},'Alumno sintético','STUDENT',${centre.id},${pw},'APPROVED',true)`;actors[i]={username,rag:a.id,free:free.id,centre:c,documentId:d.id};}
 }
 for(let n=0;n<2;n++){
  const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));bases[n]='http://127.0.0.1:'+port;
  const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,...env,NODE_ENV:'production',DATABASE_URL:target.href,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true',AUTH_URL:bases[n],NEXTAUTH_URL:bases[n]},windowsHide:true,stdio:'ignore'});servers.push(child);
  let ready=false;for(let k=0;k<120;k++){try{ready=(await fetch(bases[n]+'/api/health')).ok;}catch{}if(ready)break;await new Promise(r=>setTimeout(r,250));}if(!ready)throw Error('Aplicación de ensayo no disponible');
 }
 for(let i=0;i<50;i++){
  const jar=new Map(),capture=r=>{for(const line of r.headers.getSetCookie()){const pair=line.split(';')[0],at=pair.indexOf('=');jar.set(pair.slice(0,at),pair.slice(at+1));}cookies[i]=[...jar].map(([k,v])=>k+'='+v).join('; ');};
  const csrf=await call(i,'/api/auth/csrf');capture(csrf);const token=(await csrf.json()).csrfToken;
  capture(await call(i,'/api/auth/callback/credentials',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:actors[i].username,password,csrfToken:token,callbackUrl:bases[i%2]+'/es'})}));
  if(!(await(await call(i,'/api/auth/session')).json())?.user)throw Error('No se pudo autenticar fixture');
 }
 async function workflow(i,users,phase){
  const rag=mixed25||(withImages?[0,2,5,7].includes(i%8):Math.floor(i/2)%2===0),useImage=withImages&&(mixed25||[0,1,4,5].includes(i%8)),id=randomUUID(),start=Date.now();let status=0,grounded=null,voice=null;let textEndMs=null,responseCode=null,ocrVerified=null,ocrConfidence=null;
  try{const r=await call(i,'/api/chat',{method:'POST',headers:{'Content-Type':'application/json','x-inference-request-id':id},body:JSON.stringify({assistantId:rag?actors[i].rag:actors[i].free,locale:'es',messages:[{role:'user',experimental_attachments:useImage?[fixtureImage]:undefined,content:useImage?'¿Qué inventario figura en la captura y en el material del centro?':rag?'¿Cuál es el procedimiento sintético de este centro?':'Explica en tres frases cómo comprobar los permisos antes de guardar un trabajo.'}]})});status=r.status;const answer=await r.text();textEndMs=Date.now()-start;if(useImage&&r.ok){const [image]=await db`SELECT ocr FROM chat_images WHERE chat_id=${r.headers.get('x-chat-id')} ORDER BY created_at DESC LIMIT 1`;const ocr=image?.ocr;ocrConfidence=ocr?.confidence??null;ocrVerified=(ocr?.confidence===null&&ocr?.engine?.startsWith('vision:')||ocr?.confidence>=45)&&/Teclado/i.test(ocr?.text??'')&&/12/.test(ocr?.text??'')&&/25/.test(ocr?.text??'');}if(!r.ok){try{const parsed=JSON.parse(answer);if(typeof parsed.code==='string'&&/^[A-Z_0-9]{1,80}$/.test(parsed.code))responseCode=parsed.code;}catch{}}if(rag&&r.ok){const [e]=await db`SELECT a.retrieval FROM assistant_runs a JOIN inference_requests q ON q.run_id=a.id WHERE q.id=${id}`;const sources=e?.retrieval?.sources??[];grounded=e?.retrieval?.status==='grounded'&&sources.length>0&&sources.every(s=>s.documentId===actors[i].documentId&&s.content.includes(useImage?'Teclado 12 unidades a 25 euros':'verificar los permisos, guardar el trabajo y revisar el resultado')&&!s.content.includes('CENTRORTX'+(1-actors[i].centre)))&&!answer.includes('CENTRORTX'+(1-actors[i].centre));}
   if(withVoice&&(mixed25||i%4===0)&&r.ok){voice={status:0,error:'VOICE_REQUEST_FAILED'};
    const [message]=await db`SELECT content FROM messages WHERE chat_id=${r.headers.get('x-chat-id')} AND role='assistant' ORDER BY created_at DESC LIMIT 1`;
    const hash=createHash('sha256').update(message.content).digest('hex'),audioStart=Date.now();let total=1,bytes=0,audioMs=0,voiceStatus=200,firstAudioMs=null;
    for(let chunk=0;chunk<total;chunk++){
     const result=await call(i,'/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chatId:r.headers.get('x-chat-id'),hash,chunk,rate:1})});voiceStatus=result.status;
     if(!result.ok){try{voice.error=(await result.json()).error;}catch{}break;}const wav=Buffer.from(await result.arrayBuffer());if(wav.length<44||wav.subarray(0,4).toString()!=='RIFF'||wav.subarray(8,12).toString()!=='WAVE')throw Error('INVALID_AUDIO');bytes+=wav.length;const byteRate=wav.readUInt32LE(28);if(!byteRate)throw Error('INVALID_AUDIO_RATE');audioMs+=(wav.length-44)/byteRate*1000;total=Number(result.headers.get('x-voice-chunks')||1);if(!Number.isInteger(total)||total<1||total>32)throw Error('INVALID_AUDIO_CHUNKS');if(firstAudioMs===null)firstAudioMs=Date.now()-audioStart;
    }
    voice={status:voiceStatus,error:voiceStatus===200?null:voice.error,firstAudioMs,totalMs:Date.now()-audioStart,audioMs,bytes,chunks:total};
   }}catch{}
  const [row]=await db`SELECT state,code,extract(epoch from(started_at-created_at))*1000 AS wait_ms,extract(epoch from(finished_at-started_at))*1000 AS run_ms,prompt_tokens,completion_tokens FROM inference_requests WHERE id=${id}`;
  samples.push({phase,users,student:i,voice,textEndMs,responseCode,ocrVerified,ocrConfidence,modality:useImage?(rag?'rag-ocr':model.nativeVision?'vision':'ocr'):(rag?'rag':'text'),status,endToEndMs:Date.now()-start,grounded,...row});
 }
 async function round(users,phase){const begin=Date.now();await Promise.all(Array.from({length:users},(_,i)=>workflow(i,users,phase)));checkpoint();console.log('Ensayo '+phase+': '+users+' usuarios, '+(Date.now()-begin)+' ms.');}
 for(const users of baseline?[25]:smoke?[1,5]:mixed25?[1,5,10,25]:[1,5,10,20,25,30,50])await round(users,'burst');
 if(mixed25&&!baseline&&samples.some(s=>s.status!==200||s.grounded!==true||(withImages&&s.ocrVerified!==true)||s.voice?.status!==200))throw Error('MIXED_WARMUP_FAILED');
 const sustainedStart=Date.now(),end=sustainedStart+30*60000;let progressAt=Date.now();if(!smoke&&!baseline){if(mixed25){await Promise.all(Array.from({length:25},async(_,i)=>{while(Date.now()<end){await workflow(i,25,'sustained-30m');if(Date.now()-progressAt>30000){progressAt=Date.now();checkpoint();console.log('Sostenido mixto: '+samples.length+' tareas terminadas.');}}}));}else do{await round(25,'sustained-30m');}while(Date.now()<end);}
 const result={at:new Date().toISOString(),kind:'real-runtime-synthetic-isolated-database',certifiesCapacity:false,applicationVersion:JSON.parse(fs.readFileSync('package.json')).version,withImages,withVoice,fixtureLimits:mixed25?{maxOutputTokens:2048,maxInputChars:24000,runTimeoutMs:300000,maxWaitMs:300000}:null,voiceMix:withVoice?(mixed25?(withImages?'Cada uno de los 25 alumnos usa RAG, OCR y todos los fragmentos de voz; sin reproducción real del navegador.':'Cada uno de los 25 alumnos usa RAG y todos los fragmentos de voz, sin imágenes ni reproducción real del navegador.'):'Una de cada cuatro sesiones sintetiza todos los fragmentos; sin reproducción real del navegador.'):null,note:'Requiere revisar objetivos, calidad RAG y recursos del servidor. Primera salida útil equivale a respuesta completa, sin streaming al cliente.',inventory,model:{provider:provider.id,id:model.id,revision:model.revision},runtime:{image:env.VLLM_IMAGE,weightsRevision:env.RTX_MODEL_REVISION},summary:{p95TextEndToEndMs:percentile(samples.filter(s=>s.textEndMs!==null).map(s=>s.textEndMs),.95),voiceRequests:samples.filter(s=>s.voice).length,voiceErrors:samples.filter(s=>s.voice&&s.voice.status!==200).length,p95FirstAudioMs:percentile(samples.filter(s=>s.voice?.firstAudioMs!==null&&s.voice?.firstAudioMs!==undefined).map(s=>s.voice.firstAudioMs),.95),requests:samples.length,errors:samples.filter(s=>s.status!==200).length,ragGrounded:samples.filter(s=>s.grounded===true).length,p95EndToEndMs:percentile(samples.map(s=>s.endToEndMs),.95),p95QueueMs:percentile(samples.filter(s=>s.wait_ms!==null&&s.wait_ms!==undefined).map(s=>Number(s.wait_ms)),.95),p95RunMs:percentile(samples.filter(s=>s.run_ms!==null&&s.run_ms!==undefined).map(s=>Number(s.run_ms)),.95)},samples};
 result.runtime=runtime;result.startedAt=startedAt;result.completed=true;result.mode=baseline?'baseline-25':smoke?'smoke':mixed25?'mixed-25-closed-loop-sustained':'burst-and-sustained';result.sustainedObservedMs=smoke||baseline?0:Date.now()-sustainedStart;result.phases=loadSummary(samples);fs.mkdirSync('.local-inference',{recursive:true});fs.writeFileSync(reportFile,JSON.stringify(result,null,2),{mode:0o600});
 if(process.argv.includes('--cancel-probe')){if(runtime.kind!=='llamacpp')throw Error('La sonda de slots requiere llama.cpp.');result.cancellation=await cancellationProbe({db,call,actor:actors[0],env,model});fs.writeFileSync(reportFile,JSON.stringify(result,null,2),{mode:0o600});console.log('Cancelación real: '+(result.cancellation.passed?'correcta':'requiere revisión'));}
 console.log('Informe privado guardado. Revisar errores, citas, objetivos y telemetría GPU antes de aceptar capacidad.');
}catch(error){let reason=error instanceof Error?error.message:'BENCHMARK_FAILED';for(const [key,value] of Object.entries(env))if(/KEY|SECRET|PASSWORD|DATABASE_URL/.test(key)&&value)reason=reason.replaceAll(value,'[privado]');checkpoint({name:error.name,code:error.code??null,reason:reason.slice(0,500)});console.error(reason.slice(0,500));throw Error('El ensayo ha fallado; se conserva informe parcial privado.');}finally{
 for(const child of servers)if(child.exitCode===null){const stopped=new Promise(r=>child.once('exit',r));child.kill();await stopped;}
 if(db)await db.end({timeout:2});if(created&&/^mentor_rtx_\d+_\d+$/.test(database)&&database!==source.pathname.slice(1)){await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[database]);await admin.unsafe('DROP DATABASE "'+database+'"');}await admin.end({timeout:2});
}
