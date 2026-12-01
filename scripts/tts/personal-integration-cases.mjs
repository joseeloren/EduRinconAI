// Disposable integration DB only. Reference is synthetic Piper audio, never a person.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
export async function personalVoiceCases({sql,req,check,ids,a,login}){
 const digest=x=>createHash('sha256').update(x).digest('hex');
 const origin=new URL((await req('teacher_a','/api/voice')).url).origin;
 const write=value=>({method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(value)});
 const speech=(actor,id,text)=>req(actor,'/api/voice',write({chatId:id,hash:digest(text),chunk:0,rate:1}));
 const [base]=await sql`SELECT config FROM assistant_versions WHERE id=${a.version}`;
 const presentation={revision:'avatar-v1',model:'none',assetId:null,mode:'static',background:'light',framing:'portrait',skin:'medium',color:'blue',glasses:false,expression:'neutral',gesture:'none',voiceSource:'piper',voiceId:'',voiceRate:1};
 const referenceText='Esta referencia es una voz artificial de prueba. Comprueba primero la memoria y después observa el almacenamiento del equipo antes de cambiar ningún componente.';
 const [sourceChat]=await sql`INSERT INTO chats(user_id,assistant_id,assistant_version_id) VALUES(${ids.teacher_a},${a.id},${a.version}) RETURNING id`;
 await sql`INSERT INTO messages(chat_id,role,content) VALUES(${sourceChat.id},'assistant',${referenceText})`;
 const piper=await speech('teacher_a',sourceChat.id,referenceText);assert.equal(piper.status,200);const reference=Buffer.from(await piper.arrayBuffer());
 const upload=(actor,patch={},bytes=reference,extra={})=>{const form=new FormData();for(const [key,value]of Object.entries({name:'PRUEBA Voz sintética',language:'es',transcript:referenceText,centreId:base.config.centreId,confirmed:'true',...patch}))form.set(key,value);form.set('file',new Blob([bytes],{type:'audio/wav'}),'test.wav');return req(actor,'/api/personal-voices',{method:'POST',headers:{Origin:origin,...extra},body:form});};
 check('biblioteca no pública',(await req('anon','/api/personal-voices')).status===401);
 check('alumnado no administra referencias',(await req('student_0','/api/personal-voices')).status===403&&(await upload('student_0')).status===403);
 check('subida exige origen propio',(await upload('teacher_a',{},reference,{Origin:'https://other.invalid'})).status===403);
 check('subida exige consentimiento',(await upload('teacher_a',{confirmed:'false'})).status===400);
 check('subida impide otro centro',(await upload('teacher_b')).status===403);
 check('subida rechaza contenido no decodificable',(await upload('teacher_a',{},Buffer.from('not audio'))).status===400);
 const lock=await sql.reserve();await lock`SELECT pg_advisory_lock(701130,1)`;
 try{check('conversión global acotada entre procesos',(await upload('teacher_a')).status===429);}finally{await lock`SELECT pg_advisory_unlock(701130,1)`;lock.release();}
 const saved=await upload('teacher_a');assert.equal(saved.status,200,await saved.clone().text());const voice=await saved.json(),voiceId='personal:'+voice.id;
 check('normaliza audio real y guarda nombre privado',voice.name==='PRUEBA Voz sintética'&&voice.durationMs>=3000&&voice.durationMs<=30000);
 const ownList=await(await req('teacher_a','/api/personal-voices')).json();check('listado solo expone metadatos propios',ownList.length===1&&!('bytes'in ownList[0])&&!('transcript'in ownList[0]));
 check('no publica referencias en catálogo del alumno',!(JSON.stringify(await(await req('student_0','/api/voice')).json()).includes(voice.id)));
 check('otro propietario no lista voces del centro ajeno',(await req('teacher_b','/api/personal-voices?centreId='+base.config.centreId)).status===403);
 for(const actor of ['teacher_b','student_0','admin'])check('muestra original no accesible a '+actor,[403,404].includes((await req(actor,'/api/personal-voices/'+voice.id)).status));
 const raw=await req('teacher_a','/api/personal-voices/'+voice.id);const canonical=Buffer.from(await raw.arrayBuffer());check('dueño escucha WAV privado normalizado',raw.status===200&&raw.headers.get('cache-control')==='private, no-store'&&canonical.readUInt32LE(24)===24000&&canonical.readUInt16LE(22)===1);
 const silence=Buffer.from(canonical);silence.fill(0,44);check('conversor rechaza silencio real',(await upload('teacher_a',{name:'Invalid silence'},silence)).status===400);
 const short=Buffer.from(canonical.subarray(0,44+48000));short.writeUInt32LE(short.length-8,4);short.writeUInt32LE(short.length-44,40);check('conversor rechaza un segundo',(await upload('teacher_a',{name:'Invalid short'},short)).status===400);
 check('nombre duplicado conserva muestra anterior',(await upload('teacher_a')).status===409);
 const before=(await sql`SELECT sha256 FROM personal_voices WHERE id=${voice.id}`)[0].sha256;
 for(const query of [()=>sql`UPDATE personal_voices SET name='changed' WHERE id=${voice.id}`,()=>sql`UPDATE personal_voices SET bytes=${Buffer.from('changed')} WHERE id=${voice.id}`,()=>sql`DELETE FROM personal_voices WHERE id=${voice.id}`]){let rejected=false;try{await query();}catch{rejected=true;}check('BD conserva referencia inmutable',rejected);}
 check('huella de referencia permanece estable',(await sql`SELECT sha256 FROM personal_voices WHERE id=${voice.id}`)[0].sha256===before);
 // Real alternate browser formats go through the same bounded decoder.
 for(const [format,codec]of [['mp3','libmp3lame'],['webm','libopus'],['ogg','libopus'],['mp4','aac']]){const encoded=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-i','pipe:0','-c:a',codec,...format==='mp4'?['-movflags','frag_keyframe+empty_moov']:[],'-f',format,'pipe:1'],{input:reference,maxBuffer:11*1024*1024});assert.equal(encoded.status,0);const response=await upload('teacher_a',{name:'PRUEBA '+format},encoded.stdout);check('subida '+format+' se decodifica localmente',response.status===200);}
 const config={...base.config,name:'Synthetic personal tutor',avatarPresentation:{...presentation,voiceSource:'omnivoice',voiceId,voiceName:'FORGED LABEL'}};
 const created=await req('teacher_a','/api/assistants',write(config));assert.equal(created.status,200,await created.clone().text());const assistant=(await created.json()).assistant;
 const [first]=await sql`SELECT id,config FROM assistant_versions WHERE id=${assistant.latestVersionId}`;check('nombre y selección proceden de referencia autorizada',first.config.avatarPresentation.voiceName===voice.name);
 // A teacher in the same centre still cannot bind another owner's reference.
 const [other]=await sql`SELECT centre_id FROM users WHERE id=${ids.teacher_b}`;
 await sql`UPDATE users SET centre_id=${base.config.centreId} WHERE id=${ids.teacher_b}`;await login('teacher_b');
 check('otro docente del mismo centro no selecciona referencia',(await req('teacher_b','/api/assistants',write(config))).status===404);
 await sql`UPDATE users SET centre_id=${other.centre_id} WHERE id=${ids.teacher_b}`;await login('teacher_b');
 const [chat]=await sql`INSERT INTO chats(user_id,assistant_id,assistant_version_id) VALUES(${ids.teacher_a},${assistant.id},${first.id}) RETURNING id`;const words='¿Qué medirías primero para comprobar tu hipótesis sobre la memoria?';await sql`INSERT INTO messages(chat_id,role,content) VALUES(${chat.id},'assistant',${words})`;
 const started=Date.now(),synth=await speech('teacher_a',chat.id,words),bytes=Buffer.from(await synth.arrayBuffer());check('OmniVoice RTX sintetiza con referencia privada real',synth.status===200&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.length>10000);
 const edit=await req('teacher_a','/api/assistants/'+assistant.id,{...write({...config,baseVersionId:first.id,avatarPresentation:presentation}),method:'PUT'});assert.equal(edit.status,200);
 check('chat anterior mantiene referencia tras editar',(await speech('teacher_a',chat.id,words)).status===200);
 const restored=await req('teacher_a','/api/assistants/'+assistant.id+'/versions',write({action:'restore',versionId:first.id,note:'Ensayo de referencia privada'}));assert.equal(restored.status,200);check('restauración conserva historial y voz personal',(await sql`SELECT config FROM assistant_versions WHERE assistant_id=${assistant.id} ORDER BY number DESC LIMIT 1`)[0].config.avatarPresentation.voiceId===voiceId);
 // Withdraw while queued: no bytes may escape after withdrawal.
 const hold=await sql.reserve();await hold`SELECT pg_advisory_lock(701129,100)`;
 try{const pending=speech('teacher_a',chat.id,words);for(let n=0;n<100;n++){const [waiting]=await sql`SELECT count(*)::int n FROM pg_locks WHERE locktype='advisory' AND classid=701129 AND objid=100 AND NOT granted`;if(waiting.n)break;if(n===99)throw Error('No entró en cola privada');await new Promise(r=>setTimeout(r,20));}
  const retired=await req('teacher_a','/api/personal-voices/'+voice.id,{method:'DELETE',headers:{Origin:origin}});assert.equal(retired.status,200);const response=await pending;check('retirar durante espera bloquea audio histórico',response.status===503&&response.headers.get('content-type')!=='audio/wav');
 }finally{await hold`SELECT pg_advisory_unlock(701129,100)`;hold.release();}
 check('voz retirada no se sintetiza después',(await speech('teacher_a',chat.id,words)).status===503);
 check('voz retirada no se selecciona en otro asistente',(await req('teacher_a','/api/assistants',write(config))).status===404);
 check('retiro no borra referencia ni versiones',(await sql`SELECT count(*)::int n FROM personal_voices WHERE id=${voice.id}`)[0].n===1&&(await sql`SELECT count(*)::int n FROM assistant_versions WHERE assistant_id=${assistant.id}`)[0].n===3);
 const [total]=await sql`SELECT count(*)::int n FROM personal_voices WHERE owner_id=${ids.teacher_a}`;
 await sql`INSERT INTO personal_voices(owner_id,centre_id,name,language,transcript,bytes,sha256,duration_ms,consent_policy) SELECT owner_id,centre_id,'Limit fixture '||n,language,transcript,bytes,sha256,duration_ms,consent_policy FROM personal_voices CROSS JOIN generate_series(1,${20-total.n}) n WHERE id=${voice.id}`;
 check('límite de veinte incluye referencias retiradas',(await upload('teacher_a',{name:'Over quota'})).status===409);
 console.log('PERSONAL_VOICE_SYNTHETIC_REPORT '+JSON.stringify({elapsedMs:Date.now()-started,referenceMs:voice.durationMs,outputBytes:bytes.length,identityCertified:false,listenerCount:0}));
}
