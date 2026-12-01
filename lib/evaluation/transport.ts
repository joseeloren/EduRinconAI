/** Local technician tool only. Never accepts a provider URL or follows redirects. */
export async function comparisonCall(port:number,route:string,key:string,payload:unknown,timeoutMs=180000){
 if(![8081,8082,8083].includes(port)||!['models','embeddings','chat/completions'].includes(route))throw Error('INVALID_LOCAL_ENDPOINT');
 const r=await fetch('http://127.0.0.1:'+port+'/v1/'+route,{method:payload?'POST':'GET',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(timeoutMs),redirect:'error'});
 if(!r.ok){await r.body?.cancel();throw Error('ENGINE_HTTP_'+r.status);}
 if(!r.body)throw Error('INVALID_ENGINE_RESPONSE');
 const reader=r.body.getReader(),parts:Uint8Array[]=[];let bytes=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>2000000)throw Error('ENGINE_RESPONSE_TOO_LARGE');parts.push(value);}}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 try{return JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw Error('INVALID_ENGINE_JSON');}
}
