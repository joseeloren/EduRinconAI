/** Static identity checks only; actual GPU, runtime and quality must be measured. */
export function rtxRuntimeProfile(env:Record<string,string|undefined>){
 const kind=env.RTX_RUNTIME??'vllm';
 if(!/^[a-f0-9]{40}$/.test(env.RTX_MODEL_REVISION??''))throw Error('Fija la revisión exacta de pesos.');
 if(kind==='vllm'){
  if(!/^vllm\/vllm-openai@sha256:[a-f0-9]{64}$/.test(env.VLLM_IMAGE??''))throw Error('Imagen vLLM no fijada por digest.');
  return {kind,image:env.VLLM_IMAGE!,weightsRevision:env.RTX_MODEL_REVISION!};
 }
 if(kind==='llamacpp'){
  if(!/^ghcr\.io\/ggml-org\/llama\.cpp@sha256:[a-f0-9]{64}$/.test(env.LLAMACPP_IMAGE??''))throw Error('Imagen llama.cpp no fijada por digest.');
  if(!/^[a-f0-9]{64}$/.test(env.RTX_WEIGHTS_SHA256??''))throw Error('Fija SHA-256 de los pesos GGUF.');
  return {kind,image:env.LLAMACPP_IMAGE!,weightsRevision:env.RTX_MODEL_REVISION!,weightsSha256:env.RTX_WEIGHTS_SHA256!};
 }
 throw Error('Runtime RTX desconocido.');
}
export function validateRtxInventory(inventory:any,now=Date.now()){
 const age=now-Date.parse(inventory?.at);
 if(!Number.isFinite(age)||age< -300000||age>86400000||inventory.gpuError||!inventory.rtx96GBObserved||!inventory.gpus?.some((g:any)=>/RTX.*6000/i.test(g.name)&&g.memoryMiB>=90000))throw Error('Requiere inventario RTX operativo, coherente y de las últimas 24 horas.');
}
export function loadSummary(samples:any[]){
 const percentile=(values:number[],p:number)=>{const a=values.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?a[Math.ceil(a.length*p)-1]:null;};
 const groups=[...new Set(samples.map(s=>s.phase+'|'+s.users))];
 return groups.map(key=>{const rows=samples.filter(s=>s.phase+'|'+s.users===key),rag=rows.filter(s=>s.modality==='rag'||s.modality==='rag-ocr');return {phase:rows[0].phase,users:rows[0].users,requests:rows.length,errors:rows.filter(s=>s.status!==200).length,ragRequests:rag.length,ragGrounded:rag.filter(s=>s.grounded===true).length,p50Ms:percentile(rows.map(s=>s.endToEndMs),.5),p95Ms:percentile(rows.map(s=>s.endToEndMs),.95),p95QueueMs:percentile(rows.filter(s=>s.wait_ms!==null&&s.wait_ms!==undefined).map(s=>Number(s.wait_ms)),.95),p95RunMs:percentile(rows.filter(s=>s.run_ms!==null&&s.run_ms!==undefined).map(s=>Number(s.run_ms)),.95)};});
}
