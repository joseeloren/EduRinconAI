// Read-only verification of an explicitly identified synthetic production chat.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import postgres from 'postgres';
const chatId=process.argv[2];assert.match(chatId??'',/^[a-f0-9-]{36}$/);
const sql=postgres(process.env.DATABASE_URL,{max:1,onnotice:()=>{}}),report={checks:0,chatId,turns:[]};
const check=(label,ok)=>{assert.ok(ok,label);report.checks++;console.log('OK '+report.checks+': '+label);};
try{
 const [chat]=await sql`SELECT c.id,c.assistant_id,v.number,v.config,u.username FROM chats c JOIN assistant_versions v ON v.id=c.assistant_version_id JOIN users u ON u.id=c.user_id WHERE c.id=${chatId}`;
 check('chat propio del administrador y tutor esperado',chat?.username==='josefranciscolorenzo'&&chat.assistant_id==='00f46ecc-d006-4dd4-bc5a-a3d5ffc8211e');
 check('versión 3 con Qwen3.5 35B-A3B',chat.number===3&&chat.config.modelId==='mentoria-rtx-qwen35-35b-a3b-q4km');
 check('RAG contextual con siete fuentes',chat.config.retrievalPolicy==='socratic-context-v2'&&chat.config.retrievalMode==='required'&&chat.config.retrievalSources.length===7);
 const messages=await sql`SELECT role,content FROM messages WHERE chat_id=${chatId} ORDER BY created_at`;
 const users=messages.filter(m=>m.role==='user'),answers=messages.filter(m=>m.role==='assistant'&&m.content!==chat.config.initialMessage);
 check('solo cinco turnos sintéticos previstos',users.length===5&&answers.length===5&&users[0].content.startsWith('Prueba técnica ficticia 0.1.57:'));
 const runs=await sql`SELECT id,status,retrieval FROM assistant_runs WHERE chat_id=${chatId} AND kind='CHAT' ORDER BY started_at`;
 check('cinco ejecuciones registradas',runs.length===5);
 for(const [i,run] of runs.entries()){
  const evidence=run.retrieval,answer=answers[i].content;
  check('turno '+(i+1)+' finaliza correctamente',run.status==='COMPLETE');
  check('turno '+(i+1)+' RAG respaldado',evidence?.status==='grounded'&&evidence.policy.version==='socratic-context-v2');
  check('turno '+(i+1)+' fuentes de esta ficha',evidence.sources.length>0&&evidence.sources.every(s=>chat.config.retrievalSources.includes(s.versionId)));
  check('turno '+(i+1)+' contexto guardado',evidence.context.messages===i*2+1&&!evidence.context.truncated);
  check('turno '+(i+1)+' pregunta sin preámbulo declarativo',answer.startsWith('¿')&&answer.endsWith('?')&&(answer.match(/\?/g)||[]).length===1);
  check('turno '+(i+1)+' sin repetición exacta',!answers.slice(0,i).some(a=>a.content===answer));
  report.turns.push({question:users[i].content,answer,context:evidence.context,sources:evidence.sources.map(s=>({name:s.name,versionId:s.versionId}))});
 }
 const tasks=await sql`SELECT state,model_id,model_revision,route_capacity FROM inference_requests WHERE chat_id=${chatId} AND kind='CHAT' ORDER BY sequence`;
 check('ruta real 35B registrada en cada turno',tasks.length===5&&tasks.every(t=>t.state==='COMPLETE'&&t.model_id===chat.config.modelId&&t.model_revision===chat.config.modelRevision&&t.route_capacity===1));
 const old=await sql`SELECT number,config->>'modelId' AS model FROM assistant_versions WHERE assistant_id=${chat.assistant_id} AND number<3 ORDER BY number`;
 check('dos fichas anteriores conservan el modelo 4B',old.length===2&&old.every(v=>v.model==='mentoria-qwen35-4b-q4km'));
 report.complete=true;report.assistantVersion=chat.number;report.modelId=chat.config.modelId;
 fs.writeFileSync('/app/backups/hardware-35b-live-0157.json',JSON.stringify(report,null,2),{mode:0o600});
}finally{await sql.end({timeout:2});}
