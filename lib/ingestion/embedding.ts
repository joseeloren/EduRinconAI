import { digest,IngestionError } from './input';
export function embeddingProfile(){
 const base=(process.env.EMBEDDING_API_BASE_URL||process.env.LLM_API_BASE_URL||'http://localhost:11434/v1').replace(/\/+$/,'');
 const modelId=process.env.LLM_EMBEDDING_MODEL||'nomic-embed-text';const modelRevision=process.env.LLM_EMBEDDING_REVISION||null;
 const dimensions=Number(process.env.LLM_EMBEDDING_DIMENSIONS||768);let endpoint:URL;try{endpoint=new URL(base.endsWith('/v1')?base+'/embeddings':base+'/v1/embeddings');}catch{throw new IngestionError('EMBEDDING_CONFIG_INVALID',503);}
 if(dimensions!==768||!['http:','https:'].includes(endpoint.protocol)||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||modelId.length>255)throw new IngestionError('EMBEDDING_CONFIG_INVALID',503);
 const mode=process.env.LLM_EMBEDDING_PREFIX_MODE||'none';if(!['none','nomic-v1.5'].includes(mode))throw new IngestionError('EMBEDDING_CONFIG_INVALID',503);
 const documentPrefix=mode==='nomic-v1.5'?'search_document: ':'';const queryPrefix=mode==='nomic-v1.5'?'search_query: ':'';
 const identity:unknown[]=[endpoint.href,modelId,modelRevision,dimensions];if(mode!=='none')identity.push(documentPrefix,queryPrefix);
 return {modelId,modelRevision,dimensions,documentPrefix,queryPrefix,profileHash:digest(JSON.stringify(identity)),endpoint:endpoint.href};
}
export function validVector(vector:unknown):vector is number[]{return Array.isArray(vector)&&vector.length===768&&vector.every(n=>typeof n==='number'&&Number.isFinite(n))&&vector.some(n=>n!==0);}
export async function documentEmbedding(text:string,expectedHash:string,purpose:'document'|'query'='document',signal?:AbortSignal){
 const profile=embeddingProfile();if(profile.profileHash!==expectedHash)throw new IngestionError('EMBEDDING_CONFIG_CHANGED');
 try{
  const raw=Number(process.env.INGESTION_EMBEDDING_TIMEOUT_MS||60000);const timeout=Number.isFinite(raw)?Math.max(500,Math.min(raw,120000)):60000;
  const response=await fetch(profile.endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(process.env.EMBEDDING_API_KEY||process.env.LLM_API_KEY||'local')},body:JSON.stringify({model:profile.modelId,input:(purpose==='query'?profile.queryPrefix:profile.documentPrefix)+text}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout)});
  if(!response.ok)throw new IngestionError(response.status===429||response.status>=500?'PROVIDER_UNAVAILABLE':'PROVIDER_REJECTED',503,response.status===429||response.status>=500);
  const data=await response.json();const vector=data?.data?.[0]?.embedding;if(!validVector(vector))throw new IngestionError('INVALID_EMBEDDING');return vector;
 }catch(error){if(error instanceof IngestionError)throw error;throw new IngestionError('PROVIDER_UNAVAILABLE',503,true);}
}
