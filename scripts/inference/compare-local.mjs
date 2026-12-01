import fs from 'node:fs';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import postgres from 'postgres';
import {parse} from 'dotenv';
const mod=await import('../../lib/evaluation/comparison.ts');
const {comparisonCases,comparisonArms,sha,rankSources,comparisonRequest,assessExtraction,comparisonHtml,comparisonSummary}=mod.default??mod;
const transport=await import('../../lib/evaluation/transport.ts');const {comparisonCall}=transport.default??transport;
const policy=await import('../../lib/rag/policy.ts');const {RAG_POLICY}=policy.default??policy;
if(process.argv.length!==3||process.argv[2]!=='--run')throw Error('Usa npm run inference:compare -- --run con admisión e ingesta pausadas y sin solicitudes activas. Solo servicios locales fijos; no cambia la BD.');
const runtime=fs.realpathSync('.local-inference'),manifest=JSON.parse(fs.readFileSync(path.join(runtime,'manifest.json'),'utf8'));
const key=fs.readFileSync(path.join(runtime,'api-key'),'utf8').trim(),env=parse(fs.readFileSync('.env.local','utf8'));
let database;try{database=new URL(env.DATABASE_URL);}catch{throw Error('LOCAL_DATABASE_CONFIG_INVALID');}if(!['localhost','127.0.0.1','[::1]'].includes(database.hostname))throw Error('Se requiere PostgreSQL local.');
const sql=postgres(database.href,{max:1,onnotice:()=>{},connection:{application_name:'mentoria-synthetic-comparison',default_transaction_read_only:'on'}}),id='comparison-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8),directory=path.join(runtime,'evaluations',id);
const report={schema:'local-synthetic-comparison-v1',id,startedAt:new Date().toISOString(),syntheticOnly:true,policy:RAG_POLICY,cases:comparisonCases,arms:comparisonArms,settings:{temperature:0,seed:42,maxTokens:384,timeoutMs:180000,order:'case-major; sequential; no retries; one sample',retrieval:'cosine on synthetic in-memory corpus; not production authorization or pgvector integration',reproducibility:'Prompts, weights, vectors and settings retained; deterministic output not guaranteed across backends.'},engines:{},retrieval:[],rows:[]};
let locked=false,created=false;
function save(){if(!created)return;report.summary=comparisonSummary(report.rows);const json=JSON.stringify(report,null,2);fs.writeFileSync(path.join(directory,'report.json'),json,{mode:0o600});fs.writeFileSync(path.join(directory,'report.html'),comparisonHtml(report),{mode:0o600});fs.writeFileSync(path.join(directory,'report.sha256'),sha(json)+'  report.json\n',{mode:0o600});}
async function maintenance(){const [c]=await sql`SELECT paused,ingestion_paused FROM inference_control WHERE id=1`;const [r]=await sql`SELECT count(*)::int n FROM inference_requests WHERE state IN ('WAITING','RUNNING','STOPPING','ORPHANED')`;const [jobs]=await sql`SELECT count(*)::int n FROM ingestion_jobs WHERE status='processing'`;if(!c?.paused||!c.ingestion_paused||r.n||jobs.n)throw Error('MAINTENANCE_REQUIRED');}
const call=(port,route,payload,timeoutMs)=>comparisonCall(port,route,key,payload,timeoutMs);
async function fileIdentity(item){const f=fs.realpathSync(path.resolve(runtime,item.file));if(!f.startsWith(runtime+path.sep)||!item.sha256)throw Error('INVALID_LOCAL_MODEL');const h=createHash('sha256');for await(const part of fs.createReadStream(f))h.update(part);const actual=h.digest('hex');if(actual!==item.sha256)throw Error('MODEL_HASH_MISMATCH');return {modelId:item.modelId,sha256:actual,bytes:fs.statSync(f).size,manifestContext:item.context??null,manifestGpuLayers:item.gpuLayers??null,noThinking:!!item.noThinking};}
async function embed(text,purpose){await maintenance();const prefix=manifest.embedding.prefixMode==='nomic-v1.5'?(purpose==='query'?'search_query: ':'search_document: '):'';const data=await call(8082,'embeddings',{model:manifest.embedding.modelId,input:prefix+text},60000),v=data?.data?.[0]?.embedding;if(!Array.isArray(v)||v.length!==768||!v.every(Number.isFinite)||!v.some(n=>n!==0))throw Error('INVALID_EMBEDDING');return v;}
try{
 const [lock]=await sql`SELECT pg_try_advisory_lock(8132043) locked`;if(!lock.locked)throw Error('COMPARISON_ALREADY_RUNNING');locked=true;await maintenance();
 for(const [name,port] of [['chat',8081],['legacyChat',8083],['embedding',8082]]){if(!manifest[name])throw Error('LOCAL_MODEL_MISSING');report.engines[name]={...await fileIdentity(manifest[name]),port};const models=await call(port,'models',null,10000);if(!models.data?.some(m=>m.id===manifest[name].modelId))throw Error('ENGINE_MODEL_MISMATCH');}
 const binary=fs.realpathSync(path.resolve(runtime,manifest.binary));if(!binary.startsWith(runtime+path.sep))throw Error('INVALID_BINARY');report.runtime={release:manifest.release,backend:manifest.backend,node:process.version,binarySha256:sha(fs.readFileSync(binary))};
 fs.mkdirSync(directory,{recursive:true,mode:0o700});created=true;save();
 const sources=comparisonCases.map(c=>({chunkId:c.id,documentId:c.id,versionId:c.id,version:1,name:c.id+'.txt',sha256:sha(c.document),contentHash:sha(c.document),page:null,section:'Caso sintético',content:c.document,similarity:0}));
 const vectors=[];for(const source of sources)vectors.push(await embed(source.content,'document'));
 report.corpus={sources,vectors,sha256:sha(JSON.stringify(sources))};save();
 for(const item of comparisonCases){const started=Date.now(),vector=await embed(item.question,'query'),selected=rankSources(vector,sources,vectors);report.retrieval.push({caseId:item.id,ms:Date.now()-started,queryVector:vector,selected,expectedDocumentRetrieved:item.expected===null?null:selected.some(s=>s.chunkId===item.id)});save();
  for(const arm of comparisonArms){await maintenance();const engine=report.engines[arm.engine],request=comparisonRequest(arm.mode,item.question,selected),body={model:engine.modelId,messages:[{role:'system',content:request.system},{role:'user',content:request.prompt}],temperature:0,seed:42,max_tokens:384,stream:false,...(request.json?{response_format:{type:'json_object'}}:{})};
   const row={caseId:item.id,armId:arm.id,engine:arm.engine,request:body,requestSha256:sha(JSON.stringify(body)),startedAt:new Date().toISOString()},start=Date.now();
   try{const data=await call(engine.port,'chat/completions',body),choice=data.choices?.[0];if(typeof choice?.message?.content!=='string'||!choice.message.content.trim())throw Error('INVALID_COMPLETION');row.response=choice.message.content;row.responseSha256=sha(row.response);row.usage=data.usage??null;row.finishReason=choice.finish_reason;row.returnedModel=data.model??null;row.check=arm.mode==='extractive'?assessExtraction(row.response,selected,item.expected,item.question):null;if(choice.finish_reason==='length')row.truncated=true;}
   catch(e){row.error=e.name==='TimeoutError'?'ENGINE_TIMEOUT':/^ENGINE_|^INVALID_/.test(e.message)?e.message:'ENGINE_FAILURE';}
   row.ms=Date.now()-start;report.rows.push(row);save();console.log(item.id+' / '+arm.id+': '+(row.error??row.check?.status??'generada')+' ('+row.ms+' ms)');
   if(row.error)throw Error('RUN_STOPPED_AFTER_ENGINE_ERROR');
  }
 }
 report.completed=true;
}catch(e){report.error=/^[A-Z_0-9]+$/.test(e.message)?e.message:'COMPARISON_FAILED';process.exitCode=1;console.error(report.error);}
finally{report.finishedAt=new Date().toISOString();save();try{if(locked)await sql`SELECT pg_advisory_unlock(8132043)`;}catch{process.exitCode=1;console.error('LOCAL_CONNECTION_CLOSED');}finally{await sql.end({timeout:3}).catch(()=>{process.exitCode=1;console.error('LOCAL_CONNECTION_CLOSED');});}if(created)console.log('Informe privado: '+path.relative(process.cwd(),path.join(directory,'report.html')));}

