/** Run only after fixture rounds, while the synthetic backend is otherwise idle. */
export async function cancellationProbe({db,call,actor,env,model}){
 const base=JSON.parse(env.ASSISTANT_PROVIDERS_JSON)[0],keyEnv=model.apiKeyEnv??base.apiKeyEnv;
 const endpoint=(model.baseURL??base.baseURL).replace(/\/+$/,'').replace(/\/v1$/,'');
 const slots=async()=>{const r=await fetch(endpoint+'/slots',{headers:{Authorization:'Bearer '+env[keyEnv]},signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('SLOTS_UNAVAILABLE');const rows=await r.json();return rows.filter(s=>s.is_processing).length;};
 if(await slots()!==0)throw Error('CANCEL_PROBE_REQUIRES_IDLE_BACKEND');
 const [before]=await db`SELECT max_output_tokens FROM inference_control WHERE id=1`;
 await db`UPDATE inference_control SET max_output_tokens=2048 WHERE id=1`;
 const {randomUUID}=await import('node:crypto'),id=randomUUID();let pending;
 try{
  pending=call(0,'/api/chat',{method:'POST',headers:{'Content-Type':'application/json','x-inference-request-id':id},body:JSON.stringify({assistantId:actor.free,locale:'es',messages:[{role:'user',content:'Enumera del 1 al 200 con una frase detallada sobre organización del trabajo para cada número. Desarrolla todos los pasos, sin resumir.'}]})}).then(async r=>{await r.arrayBuffer();return r.status;}).catch(()=>0);
  let running=false;
  for(let i=0;i<500;i++){const [row]=await db`SELECT state FROM inference_requests WHERE id=${id}`;if(row?.state==='RUNNING'){running=true;break;}if(row&&['COMPLETED','FAILED','CANCELLED'].includes(row.state))break;await new Promise(r=>setTimeout(r,20));}
  if(!running)throw Error('RUNNING_NOT_OBSERVED');
  // Wait for actual GPU activity, not only the reservation state.
  let activeObserved=false;for(let i=0;i<100;i++){if(await slots()>0){activeObserved=true;break;}await new Promise(r=>setTimeout(r,20));}
  if(!activeObserved)throw Error('GPU_ACTIVITY_NOT_OBSERVED');
  const started=Date.now(),cancel=await call(0,'/api/inference/requests/'+id,{method:'DELETE'});await cancel.arrayBuffer();const responseStatus=await pending;
  let active=await slots();for(let i=0;active&&i<150;i++){await new Promise(r=>setTimeout(r,100));active=await slots();}
  await new Promise(r=>setTimeout(r,2000));
  const [request]=await db`SELECT state,code,run_id FROM inference_requests WHERE id=${id}`;
  const [messages]=await db`SELECT count(*)::int n FROM messages WHERE run_id=${request.run_id} AND role='assistant'`;
  return {kind:'real-application-and-gpu-cancellation',activeObserved,cancelStatus:cancel.status,responseStatus,finalState:request.state,code:request.code,activeSlotsAfter:active,assistantMessagesAfterWait:messages.n,cancelToCheckMs:Date.now()-started,passed:cancel.ok&&request.state==='CANCELLED'&&active===0&&messages.n===0};
 }finally{if(pending)await pending;await db`UPDATE inference_control SET max_output_tokens=${before.max_output_tokens} WHERE id=1`;}
}
