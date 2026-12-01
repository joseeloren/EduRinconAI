import assert from 'node:assert/strict';
export async function previewCases({sql,req,check,ids,login}){
 const origins=await Promise.all([0,1].map(async node=>new URL((await req('teacher_a','/api/voice',{},node)).url).origin)),origin=origins[1];
 const [owner]=await sql`SELECT centre_id FROM users WHERE id=${ids.teacher_a}`;
 const post=(actor,body,node=1,originOverride=origins[node])=>req(actor,'/api/voice/preview',{method:'POST',headers:{'Content-Type':'application/json',Origin:originOverride},body:JSON.stringify(body)},node);
 const selection={source:'piper',voiceId:'es_ES-davefx-medium',rate:1,centreId:owner.centre_id};
 const counts=async()=>(await sql`SELECT (SELECT count(*) FROM assistants)::int assistants,(SELECT count(*) FROM assistant_versions)::int versions,(SELECT count(*) FROM chats)::int chats,(SELECT count(*) FROM messages)::int messages`)[0];const before=await counts();
 check('preescucha exige sesión',(await post('anon',selection)).status===401);
 check('alumnado no puede sintetizar pruebas',(await post('student_0',selection)).status===403);
 check('preescucha exige mismo origen',(await post('teacher_a',selection,1,'https://foreign.invalid')).status===403);
 for(const extra of [{text:'Texto arbitrario'},{reference:{audio:'private'}},{path:'/model'}])check('preescucha no admite entradas libres',(await post('teacher_a',{...selection,...extra})).status===400);
 check('preescucha rechaza voz fuera del catálogo',(await post('teacher_a',{...selection,voiceId:'../../file'})).status===400);
 const catalogue=await(await req('teacher_a','/api/voice')).json();let reference;
 for(const provider of catalogue.providers.filter(p=>p.available&&['piper','omnivoice'].includes(p.id))){for(const voice of provider.voices){
  const response=await post('teacher_a',{...selection,source:provider.id,voiceId:voice.id}),bytes=Buffer.from(await response.arrayBuffer());
  check('preescucha real '+provider.id+' '+voice.id,response.status===200&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.length>10000&&response.headers.get('cache-control')==='private, no-store');
  if(voice.id===selection.voiceId)reference=bytes;
 }}
 assert.ok(reference);
 const form=new FormData();for(const [key,value]of Object.entries({name:'PRUEBA Preview privada',language:'es',centreId:owner.centre_id,transcript:'Hola. Esta es una prueba de la voz seleccionada. Vamos a aprender paso a paso.',confirmed:'true'}))form.set(key,value);form.set('file',new Blob([reference],{type:'audio/wav'}),'synthetic.wav');
 const saved=await req('teacher_a','/api/personal-voices',{method:'POST',headers:{Origin:origin},body:form});assert.equal(saved.status,200);const voice=await saved.json(),personal={...selection,source:'omnivoice',voiceId:'personal:'+voice.id};
 const own=await post('teacher_a',personal);check('preescucha sintetiza referencia propia sin guardar asistente',own.status===200&&(await own.arrayBuffer()).byteLength>10000);
 check('no permite centro ajeno',(await post('teacher_b',personal)).status===403);
 const [other]=await sql`SELECT centre_id FROM users WHERE id=${ids.teacher_b}`;await sql`UPDATE users SET centre_id=${owner.centre_id} WHERE id=${ids.teacher_b}`;await login('teacher_b');
 check('otro docente del mismo centro no escucha referencia',(await post('teacher_b',personal)).status===404);
 await sql`UPDATE users SET centre_id=${other.centre_id} WHERE id=${ids.teacher_b}`;await login('teacher_b');
 const lock=await sql.reserve();await lock`SELECT pg_advisory_lock(701129,100)`;
 try{
  const pending=post('teacher_a',personal,0);
  for(let i=0;i<100;i++){const [waiting]=await sql`SELECT count(*)::int n FROM pg_locks WHERE locktype='advisory' AND classid=701129 AND objid=100 AND NOT granted`;if(waiting.n)break;if(i===99)throw Error('No entró en cola de preescucha');await new Promise(r=>setTimeout(r,25));}
  check('preescucha comparte el límite por usuario entre procesos',(await post('teacher_a',selection)).status===429);
  const retired=await req('teacher_a','/api/personal-voices/'+voice.id,{method:'DELETE',headers:{Origin:origin}});assert.equal(retired.status,200);
  check('retirar referencia durante espera impide preescucha',(await pending).status===404);
 }finally{await lock`SELECT pg_advisory_unlock(701129,100)`;lock.release();}
 check('referencia retirada no se vuelve a probar',(await post('teacher_a',personal)).status===404);
 assert.deepEqual(await counts(),before);check('pruebas no crean ni modifican asistentes, versiones, mensajes o chats',true);
}
