import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
export async function voiceCases({sql,req,check,ids,a,login,ragChat}){
 const digest=text=>createHash('sha256').update(text).digest('hex');
 const [chat]=await sql`INSERT INTO chats(user_id,assistant_id) VALUES(${ids.student_0},${a.id}) RETURNING id`;
 const text='Instalación de sistemas operativos. Comprueba la dirección IP, la memoria RAM y el resultado: doce coma cinco euros.';
 await sql`INSERT INTO messages(chat_id,role,content) VALUES(${chat.id},'assistant',${text})`;
 const body={chatId:chat.id,hash:digest(text),chunk:0,rate:1};
 const origins=[new URL((await req('student_0','/api/voice',{},0)).url).origin,new URL((await req('student_0','/api/voice',{},1)).url).origin];
 const post=(actor,value=body,node=1,extra={})=>req(actor,'/api/voice',{method:'POST',headers:{'Content-Type':'application/json',Origin:origins[node],...extra.headers},body:JSON.stringify(value),...extra},node);
 check('voz exige sesión',(await post('anon')).status===401);
 check('catálogo de voz mantiene navegador y Piper',(await(await req('student_0','/api/voice')).json()).providers.filter(p=>['browser','piper'].includes(p.id)).every(p=>p.available));
 for(const actor of ['student_1','teacher_a','teacher_b','admin'])check('audio propio: no acceso ajeno '+actor,(await post(actor)).status===404);
 check('no acepta texto libre ni rutas de modelos',(await post('student_0',{...body,text:'arbitrario',model:'remote'})).status===400);
 check('no admite voces fuera del catálogo',(await post('student_0',{...body,voiceId:'../../secret'})).status===400);
 check('no admite speakerId aportado por el cliente',(await post('student_0',{...body,speakerId:99})).status===400);
 const catalogue=await(await req('student_0','/api/voice')).json();
 const localVoices=catalogue.providers.find(p=>p.id==='piper').voices;
 check('catálogo declara cinco voces instaladas en español e inglés',localVoices.length===5&&localVoices.every(v=>v.available)&&localVoices.some(v=>v.language==='es-ES'&&v.gender==='female')&&localVoices.some(v=>v.language==='en-GB'&&v.gender==='female'));
 const [base]=await sql`SELECT config FROM assistant_versions WHERE id=${a.version}`;
 const presentation={revision:'avatar-v1',model:'none',assetId:null,mode:'static',background:'light',framing:'portrait',skin:'medium',color:'blue',glasses:false,expression:'neutral',gesture:'none',voiceSource:'piper',voiceId:'',voiceRate:1};
 const write=value=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
 check('creación rechaza voz local ajena al catálogo',(await req('teacher_a','/api/assistants',write({...base.config,avatarPresentation:{...presentation,voiceId:'../../unknown'}}))).status===400);
 for(const voice of localVoices){
  const config={...base.config,name:'Fixed voice '+voice.id,avatarPresentation:{...presentation,voiceId:voice.id}};
  const created=await req('teacher_a','/api/assistants',write(config));assert.equal(created.status,200);const own=(await created.json()).assistant;
  const [first]=await sql`SELECT * FROM assistant_versions WHERE id=${own.latestVersionId}`;
  check('creación fija voz '+voice.id,first.config.avatarPresentation.voiceId===voice.id);
  const [conversation]=await sql`INSERT INTO chats(user_id,assistant_id,assistant_version_id) VALUES(${ids.teacher_a},${own.id},${first.id}) RETURNING id`;
  const words=voice.language.startsWith('en')?'Check the memory usage before changing any hardware. What did you observe?':text;
  await sql`INSERT INTO messages(chat_id,role,content) VALUES(${conversation.id},'assistant',${words})`;
  const selected={...body,chatId:conversation.id,hash:digest(words)};
  check('cliente no puede sustituir voz guardada '+voice.id,(await post('teacher_a',{...selected,voiceId:'es_ES-davefx-medium'})).status===400);
  check('edición rechaza Piper fuera del catálogo '+voice.id,(await req('teacher_a','/api/assistants/'+own.id,{...write({...config,baseVersionId:first.id,avatarPresentation:{...presentation,voiceId:'../../unknown'}}),method:'PUT'})).status===400);
  const edited=await req('teacher_a','/api/assistants/'+own.id,{...write({...config,baseVersionId:first.id,avatarPresentation:{...presentation,model:'robot',voiceSource:'browser',voiceId:'alterada',voiceRate:1.5}}),method:'PUT'});assert.equal(edited.status,200);
  const [latest]=await sql`SELECT config FROM assistant_versions WHERE assistant_id=${own.id} ORDER BY number DESC LIMIT 1`;
  check('edición cambia voz y permite otro avatar '+voice.id,latest.config.avatarPresentation.voiceId==='alterada'&&latest.config.avatarPresentation.voiceSource==='browser'&&latest.config.avatarPresentation.voiceRate===1.5&&latest.config.avatarPresentation.model==='robot');
  const [newVersion]=await sql`SELECT id FROM assistant_versions WHERE assistant_id=${own.id} ORDER BY number DESC LIMIT 1`;
  const [newChat]=await sql`INSERT INTO chats(user_id,assistant_id,assistant_version_id) VALUES(${ids.teacher_a},${own.id},${newVersion.id}) RETURNING id`;
  await sql`INSERT INTO messages(chat_id,role,content) VALUES(${newChat.id},'assistant',${words})`;
  check('chat nuevo usa navegador tras edición '+voice.id,(await post('teacher_a',{...selected,chatId:newChat.id})).status===422);
  const oldAudio=await post('teacher_a',selected);
  check('chat anterior conserva Piper después de cambiar voz '+voice.id,oldAudio.status===200&&(await oldAudio.arrayBuffer()).byteLength>10000);
  check('otra cuenta no cambia voz del asistente '+voice.id,(await req('teacher_b','/api/assistants/'+own.id,{...write({...config,baseVersionId:newVersion.id}),method:'PUT'})).status===404);
  check('ficha obsoleta no sobreescribe la voz '+voice.id,(await req('teacher_a','/api/assistants/'+own.id,{...write({...config,baseVersionId:first.id}),method:'PUT'})).status===409);
  const restored=await req('teacher_a','/api/assistants/'+own.id+'/versions',write({action:'restore',versionId:first.id,note:'Restaurar voz de la primera versión'}));assert.equal(restored.status,200);
  const [after]=await sql`SELECT config FROM assistant_versions WHERE assistant_id=${own.id} ORDER BY number DESC LIMIT 1`;
  check('restauración conserva voz e historial '+voice.id,after.config.avatarPresentation.voiceId===voice.id&&(await sql`SELECT count(*)::int n FROM assistant_versions WHERE assistant_id=${own.id}`)[0].n===3);
  const response=await post('teacher_a',selected),bytes=Buffer.from(await response.arrayBuffer());
  check('WAV privado real desde ficha del chat '+voice.id,response.status===200&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WAVE'&&bytes.length>10000&&response.headers.get('cache-control')==='private, no-store');
 }
 if(process.env.OMNIVOICE_ENABLED==='1'){
  const provider=catalogue.providers.find(p=>p.id==='omnivoice');
  check('OmniVoice disponible con cuatro perfiles adicionales',provider?.available&&provider.voices.length===4);
  for(const voice of provider.voices){
   const config={...base.config,name:'Synthetic Omni '+voice.id,avatarPresentation:{...presentation,voiceSource:'omnivoice',voiceId:voice.id}};
   const created=await req('teacher_a','/api/assistants',write(config));assert.equal(created.status,200);const own=(await created.json()).assistant;
   const [first]=await sql`SELECT * FROM assistant_versions WHERE id=${own.latestVersionId}`;
   const [conversation]=await sql`INSERT INTO chats(user_id,assistant_id,assistant_version_id) VALUES(${ids.teacher_a},${own.id},${first.id}) RETURNING id`;
   const words=voice.id.includes('-en-')?'Check the computer memory. What did you observe?':'Comprueba la memoria del equipo. ¿Qué has observado?';
   await sql`INSERT INTO messages(chat_id,role,content) VALUES(${conversation.id},'assistant',${words})`;
   const selected={...body,chatId:conversation.id,hash:digest(words)};
   for(const actor of ['teacher_b','student_1','admin'])check('OmniVoice mantiene propiedad '+voice.id+' '+actor,(await post(actor,selected)).status===404);
   check('OmniVoice no acepta referencias del navegador '+voice.id,(await post('teacher_a',{...selected,ref_audio:'file.wav'})).status===400);
   const response=await post('teacher_a',selected),bytes=Buffer.from(await response.arrayBuffer());
   check('OmniVoice real por API privada '+voice.id,response.status===200&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.length>10000&&response.headers.get('cache-control')==='private, no-store');
   const edited=await req('teacher_a','/api/assistants/'+own.id,{...write({...config,baseVersionId:first.id,avatarPresentation:{...presentation,voiceSource:'piper',voiceId:''}}),method:'PUT'});assert.equal(edited.status,200);
   const [piperVersion]=await sql`SELECT id,config FROM assistant_versions WHERE assistant_id=${own.id} ORDER BY number DESC LIMIT 1`;
   check('OmniVoice se puede sustituir por Piper en otra versión '+voice.id,piperVersion.config.avatarPresentation.voiceSource==='piper');
   const invalid=await req('teacher_a','/api/assistants/'+own.id,{...write({...config,baseVersionId:piperVersion.id,avatarPresentation:{...presentation,voiceSource:'omnivoice',voiceId:'unknown-profile'}}),method:'PUT'});
   check('edición rechaza OmniVoice fuera del catálogo '+voice.id,invalid.status===400);
   const changed=await req('teacher_a','/api/assistants/'+own.id,{...write({...config,baseVersionId:piperVersion.id}),method:'PUT'});assert.equal(changed.status,200);
   const [changedVersion]=await sql`SELECT id,config FROM assistant_versions WHERE assistant_id=${own.id} ORDER BY number DESC LIMIT 1`;
   check('edición permite elegir OmniVoice desde Piper '+voice.id,changedVersion.config.avatarPresentation.voiceSource==='omnivoice'&&changedVersion.config.avatarPresentation.voiceId===voice.id);
   const restored=await req('teacher_a','/api/assistants/'+own.id+'/versions',write({action:'restore',versionId:first.id,note:'Ensayo OmniVoice: conservar historial'}));assert.equal(restored.status,200);
   const [after]=await sql`SELECT config FROM assistant_versions WHERE assistant_id=${own.id} ORDER BY number DESC LIMIT 1`;
   check('restaurar recupera OmniVoice y conserva historial '+voice.id,after.config.avatarPresentation.voiceSource==='omnivoice'&&after.config.avatarPresentation.voiceId===voice.id&&(await sql`SELECT count(*)::int n FROM assistant_versions WHERE assistant_id=${own.id}`)[0].n===4);
  }
 }
 const browser=await req('teacher_a','/api/assistants',write({...base.config,avatarPresentation:{...presentation,voiceSource:'browser'}}));assert.equal(browser.status,200);const browserAssistant=(await browser.json()).assistant;
 const [browserChat]=await sql`INSERT INTO chats(user_id,assistant_id,assistant_version_id) VALUES(${ids.teacher_a},${browserAssistant.id},${browserAssistant.latestVersionId}) RETURNING id`;
 await sql`INSERT INTO messages(chat_id,role,content) VALUES(${browserChat.id},'assistant',${text})`;
 check('ficha de navegador no permite forzar Piper por API',(await post('teacher_a',{...body,chatId:browserChat.id})).status===422);
 check('digest no guardado no se sintetiza',(await post('student_0',{...body,hash:digest('inventado')})).status===404);
 await sql`INSERT INTO messages(chat_id,role,content) VALUES(${chat.id},'user','Texto de alumno no sintetizable')`;
 check('solo sintetiza respuestas, no mensajes de usuario',(await post('student_0',{...body,hash:digest('Texto de alumno no sintetizable')})).status===404);
 check('fragmento fuera de rango',(await post('student_0',{...body,chunk:500})).status===422);
 check('velocidad acotada',(await post('student_0',{...body,rate:2})).status===400);
 check('origen cruzado rechazado',(await post('student_0',body,1,{headers:{Origin:'https://otro.invalid'}})).status===403);
 check('cuerpo excesivo rechazado',(await post('student_0',{...body,excess:'a'.repeat(3000)})).status===413);
 const before=Date.now(),good=await post('student_0'),audio=Buffer.from(await good.arrayBuffer());
 assert.equal(good.status,200);check('Piper CPU real entrega WAV privado',audio.toString('ascii',0,4)==='RIFF'&&audio.toString('ascii',8,12)==='WAVE'&&audio.length>10000&&good.headers.get('cache-control')==='private, no-store');
 const report={at:new Date().toISOString(),engine:'piper-tts 1.4.2 CPU',elapsedMs:Date.now()-before,bytes:audio.length,audioSeconds:(audio.length-44)/44100,certifiesRTX:false,listenerCount:0};report.realTimeFactor=report.elapsedMs/1000/report.audioSeconds;
 const [rag]=await sql`SELECT content FROM messages WHERE chat_id=${ragChat} AND role='assistant' ORDER BY created_at DESC LIMIT 1`;
 const ragAudio=await post('student_0',{...body,chatId:ragChat,hash:digest(rag.content)});check('respuesta RAG propia se puede leer con Piper real',ragAudio.status===200&&(await ragAudio.arrayBuffer()).byteLength>10000);
 // Hold the real cross-process audio lock to exercise admission deterministically.
 const lock=await sql.reserve();await lock`SELECT pg_advisory_lock(701129,100)`;
 const waiting=async()=>{for(let i=0;i<100;i++){const [r]=await sql`SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND classid=701129 AND objid=0 AND granted`;if(r.n)return;await new Promise(r=>setTimeout(r,50));}throw Error('No entró en cola de voz');};
 try{
  const controller=new AbortController();const first=post('student_0',body,0,{signal:controller.signal}).catch(e=>e);await waiting();
  check('un usuario no duplica audio en dos procesos',(await post('student_0',body,1)).status===429);
  controller.abort();await first;await new Promise(r=>setTimeout(r,700));
  const second=post('student_0',body,1);await waiting();await sql`UPDATE users SET approval_status='PENDING' WHERE id=${ids.student_0}`;
  check('revocar durante espera no entrega audio',(await second).status===404);
  await sql`UPDATE users SET approval_status='APPROVED' WHERE id=${ids.student_0}`;await login('student_0');
 }finally{await lock`SELECT pg_advisory_unlock(701129,100)`;lock.release();}
 const hold=await sql.reserve();await hold`SELECT pg_advisory_lock(701129,100)`;
 const pending=[];
 try{
  for(let i=0;i<11;i++){
   const actor='student_'+(i*2);const [own]=await sql`INSERT INTO chats(user_id,assistant_id) VALUES(${ids[actor]},${a.id}) RETURNING id`;await sql`INSERT INTO messages(chat_id,role,content) VALUES(${own.id},'assistant',${text})`;
   if(i===10){check('cola de audio acotada a diez en dos procesos',(await post(actor,{...body,chatId:own.id},i%2)).status===429);break;}
   const controller=new AbortController();pending.push({controller,result:post(actor,{...body,chatId:own.id},i%2,{signal:controller.signal}).catch(e=>e)});
   for(let n=0;n<100;n++){const [r]=await sql`SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND classid=701129 AND objid<10 AND granted`;if(r.n===i+1)break;if(n===99)throw Error('Cola sintética incompleta');await new Promise(r=>setTimeout(r,30));}
  }
 }finally{for(const job of pending)job.controller.abort();await Promise.all(pending.map(job=>job.result));await hold`SELECT pg_advisory_unlock(701129,100)`;hold.release();}
 await new Promise(r=>setTimeout(r,700));
 // Three staggered arrivals on the same lane must keep their SQL wait order.
 const turnLock=await sql.reserve();await turnLock`SELECT pg_advisory_lock(701129,100)`;
 const order=[],turns=[];
 try{
  for(const [index,actor] of ['student_0','student_2','student_4'].entries()){
   const short='Prueba breve.';const [own]=await sql`INSERT INTO chats(user_id,assistant_id) VALUES(${ids[actor]},${a.id}) RETURNING id`;
   await sql`INSERT INTO messages(chat_id,role,content) VALUES(${own.id},'assistant',${short})`;
   turns.push(post(actor,{...body,chatId:own.id,hash:digest(short)},index%2).then(async response=>{await response.arrayBuffer();order.push({actor,status:response.status});}));
   for(let n=0;n<100;n++){const [waiting]=await sql`SELECT count(*)::int n FROM pg_locks WHERE locktype='advisory' AND classid=701129 AND objid=100 AND NOT granted`;if(waiting.n===index+1)break;if(n===99)throw Error('No se formó la espera ordenada');await new Promise(r=>setTimeout(r,20));}
  }
 }finally{await turnLock`SELECT pg_advisory_unlock(701129,100)`;turnLock.release();await Promise.all(turns);}
 check('voz: llegadas posteriores no adelantan al turno pendiente en dos procesos',order.every(x=>x.status===200)&&order.map(x=>x.actor).join(',')==='student_0,student_2,student_4');
 const timeoutLock=await sql.reserve();await timeoutLock`SELECT pg_advisory_lock(701129,100)`;
 try{check('espera de audio respeta el plazo configurado',(await post('student_0')).status===504);}finally{await timeoutLock`SELECT pg_advisory_unlock(701129,100)`;timeoutLock.release();}
 const controller=new AbortController();const running=post('student_0',body,0,{signal:controller.signal}).catch(e=>e);await new Promise(r=>setTimeout(r,600));controller.abort();await running;await new Promise(r=>setTimeout(r,900));
 const [locks]=await sql`SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND classid=701129 AND granted`;check('cancelación activa libera cupo solo al terminar el proceso',locks.n===0);
 const retry=await post('student_0',body,1);check('otra instancia puede sintetizar después de cancelar',retry.status===200);await retry.arrayBuffer();
 const revoked=post('student_0',body,0);await new Promise(r=>setTimeout(r,600));await sql`UPDATE users SET approval_status='PENDING' WHERE id=${ids.student_0}`;
 const revokedResponse=await revoked;check('revocar durante síntesis no entrega WAV',revokedResponse.status!==200&&revokedResponse.headers.get('content-type')!=='audio/wav');await revokedResponse.text();
 await sql`UPDATE users SET approval_status='APPROVED' WHERE id=${ids.student_0}`;await login('student_0');
 const [tables]=await sql`SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE '%audio%'`;check('audio transitorio sin tabla de conservación ni caché compartida',tables.n===0);
 await sql`DELETE FROM chats WHERE id=${chat.id}`;check('chat eliminado no entrega audio',(await post('student_0')).status===404);
 const fs=await import('node:fs');fs.writeFileSync('.local-inference/sprint-e-tts-report.json',JSON.stringify(report,null,2)+'\n');
}
