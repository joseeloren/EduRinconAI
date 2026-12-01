import fs from 'node:fs';
import {parse} from 'dotenv';
const module=await import('../../lib/evaluation/comparison.ts');const {comparisonCases,sha,rankSources,comparisonRequest,assessExtraction}=module.default??module;
const profiles=await import('../../lib/inference/rtx-profile.ts');const {rtxRuntimeProfile,validateRtxInventory}=profiles.default??profiles;
const file=process.argv[2];if(!file||process.argv[3]!=='--run')throw Error('Uso: perfil privado.env --run. Solo corpus sintético y endpoints loopback.');
const env=parse(fs.readFileSync(file)),runtime=rtxRuntimeProfile(env),inventory=JSON.parse(fs.readFileSync(env.RTX_INVENTORY_FILE));validateRtxInventory(inventory);
const provider=JSON.parse(env.ASSISTANT_PROVIDERS_JSON)[0],model=provider.models[0];
if(runtime.kind==='llamacpp'&&runtime.weightsSha256!==model.revision)throw Error('Revisión del modelo incoherente.');
function endpoint(value){const u=new URL(value);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.username||u.password||u.search||u.hash)throw Error('Endpoint no local. Usa túnel SSH privado.');return u.href.replace(/\/$/,'').replace(/\/v1$/,'')+'/v1/';}
const base=endpoint(provider.baseURL),embeddingBase=endpoint(env.EMBEDDING_API_BASE_URL),key=env[provider.apiKeyEnv];if(!key||key.length<32)throw Error('Clave privada ausente.');
const report={schema:'rtx-synthetic-quality-v1',startedAt:new Date().toISOString(),runtime,inventory,model:{id:model.id,revision:model.revision},settings:{temperature:0,seed:42,maxTokens:256,embeddingModel:env.LLM_EMBEDDING_MODEL,embeddingRevision:env.LLM_EMBEDDING_REVISION,prefixMode:env.LLM_EMBEDDING_PREFIX_MODE},cases:comparisonCases,retrieval:[],rows:[],completed:false};
const output='.local-inference/rtx/quality-'+Date.now()+'.json';
function save(){fs.mkdirSync('.local-inference/rtx',{recursive:true});const text=JSON.stringify(report,null,2);fs.writeFileSync(output,text,{mode:0o600});fs.writeFileSync(output+'.sha256',sha(text)+'\n',{mode:0o600});}
async function request(url,key,payload){const r=await fetch(url,{method:payload?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:payload?JSON.stringify(payload):undefined,redirect:'error',signal:AbortSignal.timeout(180000)});if(!r.ok)throw Error('PROVIDER_HTTP_'+r.status);const text=await r.text();if(text.length>2000000)throw Error('RESPONSE_TOO_LARGE');return JSON.parse(text);}
async function embed(text,purpose){const prefix=env.LLM_EMBEDDING_PREFIX_MODE==='nomic-v1.5'?(purpose==='query'?'search_query: ':'search_document: '):'';const data=await request(embeddingBase+'embeddings',env.EMBEDDING_API_KEY||env.LLM_API_KEY,{model:env.LLM_EMBEDDING_MODEL,input:prefix+text});const v=data.data?.[0]?.embedding;if(!Array.isArray(v)||v.length!==768||!v.every(Number.isFinite)||!v.some(n=>n!==0))throw Error('INVALID_EMBEDDING');return v;}
try{
 const anonymous=await fetch(base+'models',{signal:AbortSignal.timeout(10000)});if(anonymous.status!==401)throw Error('MODEL_AUTH_NOT_ENFORCED');await anonymous.body?.cancel();
 const models=await request(base+'models',key);if(!models.data?.some(m=>m.id===model.id))throw Error('MODEL_NOT_PRESENT');
 const sources=comparisonCases.map(c=>({chunkId:c.id,documentId:c.id,versionId:c.id,version:1,name:c.id+'.txt',sha256:sha(c.document),contentHash:sha(c.document),page:null,section:'Caso sintético',content:c.document,similarity:0}));
 const vectors=[];for(const source of sources)vectors.push(await embed(source.content,'document'));report.corpus={sources,vectors};save();
 for(const item of comparisonCases){const v=await embed(item.question,'query'),selected=rankSources(v,sources,vectors);report.retrieval.push({caseId:item.id,vector:v,sources:selected,expectedDocumentRetrieved:item.expected===null?null:selected.some(s=>s.chunkId===item.id)});
  for(const mode of ['extractive','context','generalist']){const prepared=comparisonRequest(mode,item.question,selected),body={model:model.id,messages:[{role:'system',content:prepared.system},{role:'user',content:prepared.prompt}],temperature:0,seed:42,max_tokens:256,stream:false,...(prepared.json?{response_format:{type:'json_object'}}:{})},start=Date.now();const row={caseId:item.id,mode,request:body,requestSha256:sha(JSON.stringify(body))};
   try{const result=await request(base+'chat/completions',key,body),choice=result.choices?.[0];if(typeof choice?.message?.content!=='string'||!choice.message.content.trim())throw Error('EMPTY_RESPONSE');row.response=choice.message.content;row.sha256=sha(row.response);row.finishReason=choice.finish_reason;row.truncated=choice.finish_reason==='length';row.usage=result.usage??null;row.check=mode==='extractive'?assessExtraction(row.response,selected,item.expected,item.question):null;}
   catch(e){row.error=/^[A-Z_0-9]+$/.test(e.message)?e.message:e.name;}
   row.ms=Date.now()-start;report.rows.push(row);save();console.log(item.id+' / '+mode+': '+(row.error??row.check?.status??'generada'));if(row.error)throw Error('QUALITY_INTERRUPTED');
  }
 }
 report.completed=true;
}catch(e){report.error=/^[A-Z_0-9]+$/.test(e.message)?e.message:e.name;process.exitCode=1;}
finally{report.finishedAt=new Date().toISOString();save();console.log('Informe privado: '+output);}
