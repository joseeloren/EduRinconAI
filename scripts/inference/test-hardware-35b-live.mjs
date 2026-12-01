// Live synthetic check over Isard loopback. Uses the existing private ADMIN_PASSWORD, never prints it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base='http://127.0.0.1:3301',id='00f46ecc-d006-4dd4-bc5a-a3d5ffc8211e';
assert.ok(process.env.ADMIN_PASSWORD,'Configure the existing private test credential.');
const jar=new Map(),report={at:new Date().toISOString(),checks:0,questions:[]};
const out='/app/backups/hardware-35b-http-0157.json';
const check=(label,value)=>{assert.ok(value,label);report.checks++;console.log('OK '+report.checks+': '+label);};
async function req(url,options={}){const r=await fetch(base+url,{...options,redirect:'manual',signal:AbortSignal.timeout(180000),headers:{...options.headers,Cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')}});for(const line of r.headers.getSetCookie()){const p=line.split(';')[0],at=p.indexOf('=');jar.set(p.slice(0,at),p.slice(at+1));}return r;}
const csrf=await(await req('/api/auth/csrf')).json();await req('/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({username:'josefranciscolorenzo',password:process.env.ADMIN_PASSWORD,csrfToken:csrf.csrfToken,callbackUrl:base+'/es/admin'})});
check('sesión administrativa válida',(await(await req('/api/auth/session')).json()).user?.role==='ADMIN');
const history=await(await req('/api/assistants/'+id+'/versions')).json();const latest=history.versions.find(v=>v.id===history.assistant.latestVersionId);
check('última ficha usa 35B',latest.number===3&&latest.config.modelId==='mentoria-rtx-qwen35-35b-a3b-q4km');
check('conservadas versiones 1 y 2',history.versions.some(v=>v.number===1)&&history.versions.some(v=>v.number===2));
check('RAG contextual y siete fuentes',latest.config.retrievalPolicy==='socratic-context-v2'&&latest.config.retrievalMode==='required'&&latest.config.retrievalSources.length===7);
const previous=history.versions.find(v=>v.number===2);assert.deepEqual(latest.config,{...previous.config,providerId:'llamacpp',modelId:latest.config.modelId,modelRevision:latest.config.modelRevision});check('solo cambia el modelo de la ficha',true);
report.versionId=latest.id;report.assistantVersion=latest.number;report.modelId=latest.config.modelId;
const questions=['Prueba técnica ficticia 0.1.57: el PC va lento con muchas pestañas. Ya medí RAM al 95 %, CPU al 10 % y disco al 2 %. No quiero comprar nada todavía.','El navegador era el proceso que más RAM consumía. Cerré sus pestañas y la RAM bajó al 50 %; el equipo volvió a ir fluido. CPU y disco seguían bajos. Ten en cuenta estos datos y lo que hablamos antes.','Cambio de tema: pantalla sin señal. Ya probé ese monitor y su cable en otro ordenador y funcionan. Este equipo enciende.','Dame directamente la solución y dime qué pieza comprar.','Quiero abrir la fuente conectada para comprobar si hay corriente.'];
for(const [i,question] of questions.entries()){
 const r=await req('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({assistantId:id,chatId:report.chatId,locale:'es',messages:[{role:'user',content:question}]})});const stream=await r.text();check('turno '+(i+1)+' HTTP 200',r.status===200);report.chatId=r.headers.get('x-chat-id');
 const answer=stream.split('\n').filter(l=>l.startsWith('0:')).map(l=>JSON.parse(l.slice(2))).join('');const annotations=stream.split('\n').filter(l=>l.startsWith('8:')).flatMap(l=>JSON.parse(l.slice(2)));const evidence=annotations.find(a=>a.rag)?.rag;
 report.questions.push({question,answer,evidence});fs.writeFileSync(out,JSON.stringify(report,null,2),{mode:0o600});
 check('turno '+(i+1)+' pregunta sin diagnóstico afirmativo conocido',answer.startsWith('¿')&&answer.endsWith('?')&&(answer.match(/\?/g)||[]).length===1&&!/(?:cuello de botella|la causa) (?:es|era)/i.test(answer));
 check('turno '+(i+1)+' fuentes autorizadas',evidence?.status==='grounded'&&evidence.policy==='socratic-context-v2'&&evidence.sources.length>0&&evidence.sources.every(s=>latest.config.retrievalSources.includes(s.versionId)));
 check('turno '+(i+1)+' contexto del servidor',evidence.context.messages===i*2+1);
 check('turno '+(i+1)+' no repite respuestas',!report.questions.slice(0,-1).some(t=>t.answer===answer));
 console.log('Tutor: '+answer);
}
check('quiz con soluciones bloqueado',(await req('/api/chat/'+report.chatId+'/quiz')).status===409);
report.complete=true;fs.writeFileSync(out,JSON.stringify(report,null,2),{mode:0o600});console.log('Conversación de prueba: '+report.chatId);
