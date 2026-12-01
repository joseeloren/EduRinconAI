import { authorizedDocumentAuthor } from './authorization';
import type {DocumentOcr} from '@/lib/vision/documents';
import { randomUUID } from 'node:crypto';
import { db } from '@/db';
import { assistantDocuments,documentVersions,ingestionJobs,documentChunks,users,assistants } from '@/db/schema';
import { eq,and,sql } from 'drizzle-orm';
import { digest,IngestionError } from './input';
import { extractFragments,fragmentUnits } from './extract';
import { documentEmbedding } from './embedding';
export const workerCount=()=>Math.max(1,Math.min(4,Math.floor(Number(process.env.INGESTION_CONCURRENCY)||2)));
const leaseMs=()=>Math.max(5000,Math.min(300000,Number(process.env.INGESTION_LEASE_MS)||120000));
async function claim(){
 return db.transaction(async tx=>{
  const [control]=await tx.execute(sql`SELECT ingestion_paused FROM inference_control WHERE id=1`);if(control?.ingestion_paused)return null;
  await tx.execute(sql`SELECT pg_advisory_xact_lock(5072,6006)`);
  const expired=await tx.execute(sql`UPDATE ingestion_jobs SET status=CASE WHEN EXISTS(SELECT 1 FROM document_chunks c WHERE c.version_id=ingestion_jobs.version_id AND c.embedding_status='ready') THEN 'partial' ELSE 'error' END,lease_token=NULL,lease_until=NULL,error_code='LEASE_EXHAUSTED',finished_at=now() WHERE status='processing' AND lease_until<now() AND attempts>=3 RETURNING version_id,status`);
  for(const item of expired){await tx.update(documentVersions).set({status:String(item.status)}).where(eq(documentVersions.id,String(item.version_id)));await tx.update(assistantDocuments).set({status:String(item.status)}).where(eq(assistantDocuments.currentVersionId,String(item.version_id)));}
  const [busy]=await tx.execute(sql`SELECT count(*)::int AS n FROM ingestion_jobs WHERE status='processing' AND lease_until>now()`);if(Number(busy.n)>=workerCount())return null;
  const [row]=await tx.execute(sql`SELECT j.id FROM ingestion_jobs j JOIN document_versions v ON v.id=j.version_id JOIN assistant_documents d ON d.current_version_id=v.id WHERE d.status<>'withdrawn' AND v.status<>'withdrawn' AND j.attempts<3 AND ((j.status='pending' OR (j.status IN ('partial','error') AND j.finished_at IS NULL)) AND j.next_attempt_at<=now() OR j.status='processing' AND j.lease_until<now()) ORDER BY j.next_attempt_at,j.created_at FOR UPDATE OF j SKIP LOCKED LIMIT 1`);
  if(!row)return null;
  const [job]=await tx.update(ingestionJobs).set({status:'processing',attempts:sql`${ingestionJobs.attempts}+1`,leaseToken:randomUUID(),leaseUntil:new Date(Date.now()+leaseMs()),startedAt:new Date(),finishedAt:null,errorCode:null}).where(eq(ingestionJobs.id,String(row.id))).returning();
  await tx.update(documentVersions).set({status:'processing'}).where(eq(documentVersions.id,job.versionId));await tx.update(assistantDocuments).set({status:'processing'}).where(eq(assistantDocuments.currentVersionId,job.versionId));return job;
 });
}
type Job=NonNullable<Awaited<ReturnType<typeof claim>>>;
async function fenced<T>(job:Job,operation:(tx:Parameters<Parameters<typeof db.transaction>[0]>[0])=>Promise<T>,checkAuthorization=true){
 return db.transaction(async tx=>{
  const [locked]=await tx.execute(sql`SELECT j.id FROM ingestion_jobs j JOIN document_versions v ON v.id=j.version_id JOIN assistant_documents d ON d.current_version_id=v.id WHERE j.id=${job.id} AND j.lease_token=${job.leaseToken} AND j.status='processing' AND j.lease_until>now() AND d.status<>'withdrawn' AND v.status<>'withdrawn' FOR UPDATE OF j`);
  if(!locked)throw new IngestionError('LEASE_LOST',409);
  if(checkAuthorization){const [authorized]=await tx.execute(sql`SELECT u.id FROM document_versions v JOIN users u ON u.id=v.authorized_by_id JOIN assistant_documents d ON d.id=v.document_id JOIN assistants a ON a.id=d.assistant_id WHERE v.id=${job.versionId} AND ${authorizedDocumentAuthor(sql`a.id`,sql`a.created_by_id`,sql`a.centre_id`)}`);if(!authorized)throw new IngestionError('AUTH_REVOKED');}
  return operation(tx);
 });
}
export async function runIngestionOnce(){
 const job=await claim();if(!job)return false;
 const heartbeat=setInterval(()=>{db.update(ingestionJobs).set({leaseUntil:new Date(Date.now()+leaseMs())}).where(and(eq(ingestionJobs.id,job.id),eq(ingestionJobs.leaseToken,job.leaseToken!),eq(ingestionJobs.status,'processing'),sql`${ingestionJobs.leaseUntil}>now()`)).catch(()=>{});},Math.max(1000,leaseMs()/3));heartbeat.unref();
 let problem:IngestionError|undefined;
 try{
  const version=await db.query.documentVersions.findFirst({where:eq(documentVersions.id,job.versionId)});if(!version)throw new IngestionError('SOURCE_NOT_AVAILABLE');
  const doc=await db.query.assistantDocuments.findFirst({where:eq(assistantDocuments.id,version.documentId)});if(!doc)throw new IngestionError('SOURCE_NOT_AVAILABLE');
  await fenced(job,async()=>{});
  if(digest(version.original)!==version.sha256)throw new IngestionError('SOURCE_HASH_MISMATCH');
  if(!version.extractionComplete){
   const reviewed=version.ocrData as DocumentOcr|null;
   const extraction=reviewed?.reviewedBy?{fragments:fragmentUnits(reviewed.pages.map(p=>({text:p.text,page:p.page,section:p.engine==='pdf-text'?'Página '+p.page+' · texto PDF revisado':'Página '+p.page+' OCR revisado · región 0,0,'+p.width+','+p.height}))),warning:null,ocrData:reviewed}:await extractFragments(version.fileName,version.original);
   await fenced(job,async tx=>{for(const fragment of extraction.fragments)await tx.insert(documentChunks).values({...fragment,versionId:version.id,documentId:doc.id,assistantId:doc.assistantId,embeddingStatus:'pending'}).onConflictDoNothing();await tx.update(documentVersions).set({extractionComplete:true,extractionWarning:extraction.warning,...(extraction.ocrData?{ocrData:extraction.ocrData}:{}),totalChunks:extraction.fragments.length}).where(eq(documentVersions.id,version.id));});
  }
  const extracted=await db.query.documentVersions.findFirst({where:eq(documentVersions.id,version.id)});
  const pending=extracted?.extractionWarning==='OCR_REVIEW_REQUIRED'?[]:await db.query.documentChunks.findMany({where:and(eq(documentChunks.versionId,version.id),sql`${documentChunks.embeddingStatus}<>'ready'`),orderBy:documentChunks.ordinal});
  for(const chunk of pending){
   const [control]=await db.execute(sql`SELECT ingestion_paused FROM inference_control WHERE id=1`);
   if(control?.ingestion_paused){await fenced(job,async tx=>{await tx.update(ingestionJobs).set({status:'pending',attempts:sql`GREATEST(0,${ingestionJobs.attempts}-1)`,leaseToken:null,leaseUntil:null,nextAttemptAt:new Date(),finishedAt:null}).where(eq(ingestionJobs.id,job.id));await tx.update(documentVersions).set({status:'pending'}).where(eq(documentVersions.id,job.versionId));await tx.update(assistantDocuments).set({status:'pending'}).where(eq(assistantDocuments.currentVersionId,job.versionId));});return true;}
   try{
    await fenced(job,async()=>{});
    const embedding=await documentEmbedding(chunk.content,version.profileHash);
    await fenced(job,async tx=>{await tx.update(documentChunks).set({embedding,embeddingStatus:'ready',errorCode:null}).where(and(eq(documentChunks.id,chunk.id),eq(documentChunks.versionId,version.id)));});
   }catch(error){const failure=error instanceof IngestionError?error:new IngestionError('WORKER_FAILED',503,true);if(failure.code==='LEASE_LOST')throw failure;await fenced(job,async tx=>{await tx.update(documentChunks).set({embeddingStatus:'error',errorCode:failure.code}).where(eq(documentChunks.id,chunk.id));},false);problem=failure;break;}
  }
 }catch(error){problem=error instanceof IngestionError?error:new IngestionError('WORKER_FAILED',503,true);}
 finally{clearInterval(heartbeat);}
 try{
  await fenced(job,async tx=>{
   const [counts]=await tx.execute(sql`SELECT count(*)::int AS total,count(*) FILTER(WHERE embedding_status='ready')::int AS ready FROM document_chunks WHERE version_id=${job.versionId}`);
   const version=await tx.query.documentVersions.findFirst({where:eq(documentVersions.id,job.versionId)});if(!version)return;
   const complete=version.extractionComplete&&version.totalChunks>0&&Number(counts.total)===version.totalChunks&&Number(counts.ready)===version.totalChunks;
   const status=complete&&!version.extractionWarning&&!problem?'ready':version.extractionWarning==='OCR_REVIEW_REQUIRED'||Number(counts.ready)>0?'partial':'error';
   const retry=Boolean(problem?.retryable&&job.attempts<3);const errorCode=problem?.code??version.extractionWarning??(status==='ready'?null:'WORKER_FAILED');
   await tx.update(ingestionJobs).set({status,leaseToken:null,leaseUntil:null,errorCode,nextAttemptAt:new Date(Date.now()+Math.min(30000,1000*2**job.attempts)),finishedAt:retry?null:new Date()}).where(eq(ingestionJobs.id,job.id));
   await tx.update(documentVersions).set({status}).where(eq(documentVersions.id,job.versionId));await tx.update(assistantDocuments).set({status}).where(eq(assistantDocuments.currentVersionId,job.versionId));
  },false);
 }catch(error){if(!(error instanceof IngestionError&&error.code==='LEASE_LOST'))throw error;}
 return true;
}
