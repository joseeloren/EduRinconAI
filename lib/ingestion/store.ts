import type {DocumentOcr} from '@/lib/vision/documents';
import {sanitizeImage} from '@/lib/vision/image';
import { db } from '@/db';
import { assistants,assistantDocuments,documentVersions,ingestionJobs,documentChunks } from '@/db/schema';
import { and,eq,ne,sql,desc,getTableColumns } from 'drizzle-orm';
import { accessibleAssistant,validId,type Principal } from '@/lib/auth/access';
import { digest,validateUpload,IngestionError } from './input';
import { embeddingProfile } from './embedding';
const {original,ocrData,...versionColumns}=getTableColumns(documentVersions);
export async function documentAccess(actor:Principal,assistantId:string,documentId?:string){
 if(!await accessibleAssistant(actor,assistantId,'edit'))throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
 if(!documentId)return null;if(!validId(documentId))throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
 const doc=await db.query.assistantDocuments.findFirst({where:and(eq(assistantDocuments.id,documentId),eq(assistantDocuments.assistantId,assistantId))});if(!doc)throw new IngestionError('SOURCE_NOT_AVAILABLE',404);return doc;
}
function authorization(authorized:unknown,provenance:unknown){if(authorized!==true||typeof provenance!=='string'||provenance.trim().length<3||provenance.trim().length>1000)throw new IngestionError('AUTHORIZATION_REQUIRED');return provenance.trim();}
export async function enqueueDocument(actor:Principal,assistantId:string,input:{name:string;bytes:Buffer;documentId?:string;authorized:unknown;provenance:unknown;reindex?:boolean;ocrReview?:DocumentOcr;expectedVersionId?:string}){
 await documentAccess(actor,assistantId,input.documentId);const provenance=authorization(input.authorized,input.provenance);const fileType=validateUpload(input.name,input.bytes);const sha256=digest(input.bytes);const profile=embeddingProfile();if(['png','jpeg','webp'].includes(fileType))await sanitizeImage(input.bytes,'image/'+fileType);
 return db.transaction(async tx=>{
  await tx.execute(sql`SELECT id FROM assistants WHERE id=${assistantId} FOR UPDATE`);
  if(!await accessibleAssistant(actor,assistantId,'edit',tx))throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
  let doc=input.documentId?await tx.query.assistantDocuments.findFirst({where:and(eq(assistantDocuments.id,input.documentId),eq(assistantDocuments.assistantId,assistantId))}):null;
  if(input.expectedVersionId&&doc?.currentVersionId!==input.expectedVersionId)throw new IngestionError('OCR_STALE',409);
  if(input.documentId&&!doc)throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
  if(!input.reindex){const duplicate=await tx.select({id:documentVersions.id}).from(documentVersions).innerJoin(assistantDocuments,eq(assistantDocuments.id,documentVersions.documentId)).where(and(eq(assistantDocuments.assistantId,assistantId),ne(assistantDocuments.status,'withdrawn'),eq(documentVersions.sha256,sha256))).limit(1);if(duplicate.length)throw new IngestionError('DUPLICATE_SOURCE',409);}
  if(!doc){[doc]=await tx.insert(assistantDocuments).values({assistantId,name:input.name,type:fileType,size:input.bytes.length,status:'pending'}).returning();}
  const [previous]=await tx.select({number:documentVersions.number}).from(documentVersions).where(eq(documentVersions.documentId,doc.id)).orderBy(desc(documentVersions.number)).limit(1);
  // Fence previous work before moving the current-version pointer.
  await tx.update(ingestionJobs).set({status:'cancelled',leaseToken:null,leaseUntil:null,errorCode:'SUPERSEDED',finishedAt:new Date()}).where(sql`${ingestionJobs.versionId} IN (SELECT id FROM document_versions WHERE document_id=${doc.id}) AND ${ingestionJobs.status} IN ('pending','processing','partial','error') AND ${ingestionJobs.finishedAt} IS NULL`);
  await tx.update(documentVersions).set({status:sql`CASE WHEN EXISTS(SELECT 1 FROM document_chunks c WHERE c.version_id=${documentVersions.id} AND c.embedding_status='ready') THEN 'partial' ELSE 'error' END`}).where(and(eq(documentVersions.documentId,doc.id),sql`${documentVersions.status} IN ('pending','processing','partial','error')`));
  const [version]=await tx.insert(documentVersions).values({documentId:doc.id,number:(previous?.number??0)+1,fileName:input.name,sha256,original:input.bytes,fileType,size:input.bytes.length,provenance,authorizedById:actor.id,modelId:profile.modelId,modelRevision:profile.modelRevision,profileHash:profile.profileHash,dimensions:768,ocrData:input.ocrReview??null}).returning({id:documentVersions.id,number:documentVersions.number});
  const [job]=await tx.insert(ingestionJobs).values({versionId:version.id}).returning({id:ingestionJobs.id});
  await tx.update(assistantDocuments).set({currentVersionId:version.id,name:input.name,type:fileType,size:input.bytes.length,status:'pending'}).where(eq(assistantDocuments.id,doc.id));
  return {documentId:doc.id,versionId:version.id,version:version.number,jobId:job.id,status:'pending'};
 });
}
export async function listDocuments(actor:Principal,assistantId:string){
 await documentAccess(actor,assistantId);
 const rows=await db.select({document:assistantDocuments,versionId:documentVersions.id,version:documentVersions.number,sha256:documentVersions.sha256,provenance:documentVersions.provenance,modelId:documentVersions.modelId,modelRevision:documentVersions.modelRevision,dimensions:documentVersions.dimensions,totalChunks:documentVersions.totalChunks,warning:documentVersions.extractionWarning,jobStatus:ingestionJobs.status,attempts:ingestionJobs.attempts,errorCode:ingestionJobs.errorCode,nextAttemptAt:ingestionJobs.nextAttemptAt,leaseUntil:ingestionJobs.leaseUntil,finishedAt:ingestionJobs.finishedAt,
 readyChunks:sql<number>`(SELECT count(*)::int FROM document_chunks c WHERE c.version_id=${documentVersions.id} AND c.embedding_status='ready')`,
 }).from(assistantDocuments).leftJoin(documentVersions,eq(documentVersions.id,assistantDocuments.currentVersionId)).leftJoin(ingestionJobs,eq(ingestionJobs.versionId,documentVersions.id)).where(eq(assistantDocuments.assistantId,assistantId)).orderBy(desc(assistantDocuments.createdAt));
 return rows.map(({document,...state})=>({...document,...state}));
}
export async function documentHistory(actor:Principal,assistantId:string,docId:string,versionId?:string,offset=0){
 const document=await documentAccess(actor,assistantId,docId);
 if(versionId&&!validId(versionId))throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
 const chosen=versionId??document?.currentVersionId;
 const versions=await db.select({...versionColumns,ocrData:sql<unknown>`CASE WHEN ${documentVersions.id}=${chosen??null} THEN ${documentVersions.ocrData} ELSE NULL END`,jobStatus:ingestionJobs.status,errorCode:ingestionJobs.errorCode,attempts:ingestionJobs.attempts}).from(documentVersions).leftJoin(ingestionJobs,eq(ingestionJobs.versionId,documentVersions.id)).where(eq(documentVersions.documentId,docId)).orderBy(desc(documentVersions.number));
 if(versionId&&!versions.some(v=>v.id===versionId))throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
 const chunks=chosen?await db.select({id:documentChunks.id,ordinal:documentChunks.ordinal,content:documentChunks.content,pageNumber:documentChunks.pageNumber,section:documentChunks.section,contentHash:documentChunks.contentHash,status:documentChunks.embeddingStatus,errorCode:documentChunks.errorCode}).from(documentChunks).where(eq(documentChunks.versionId,chosen)).orderBy(documentChunks.ordinal).limit(50).offset(offset):[];
 return {document,versions,chunks,offset,nextOffset:chunks.length===50?offset+50:null};
}
export async function originalDocument(actor:Principal,assistantId:string,docId:string,versionId:string){
 await documentAccess(actor,assistantId,docId);if(!validId(versionId))throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
 const version=await db.query.documentVersions.findFirst({where:and(eq(documentVersions.documentId,docId),eq(documentVersions.id,versionId))});if(!version)throw new IngestionError('SOURCE_NOT_AVAILABLE',404);return version;
}
export async function changeDocument(actor:Principal,assistantId:string,docId:string,input:{action:string;authorized?:unknown;provenance?:unknown;baseVersionId?:string;pages?:{page:number;text:string}[]}){
 const doc=await documentAccess(actor,assistantId,docId);if(!doc)throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
 if(input.action==='review-ocr'){
  if(!doc.currentVersionId||doc.status==='withdrawn'||input.baseVersionId!==doc.currentVersionId)throw new IngestionError('OCR_STALE',409);
  const source=await originalDocument(actor,assistantId,docId,doc.currentVersionId),ocr=source.ocrData as DocumentOcr|null;
  if(!ocr||ocr.reviewedBy||!input.pages||input.pages.length!==ocr.pages.length||new Set(input.pages.map(p=>p.page)).size!==ocr.pages.length)throw new IngestionError('INVALID_FILE');
  const pages=ocr.pages.map(p=>{const reviewed=input.pages!.find(r=>r.page===p.page);if(!reviewed||reviewed.text.trim().length<10||reviewed.text.length>60000)throw new IngestionError('INVALID_FILE');return {...p,text:reviewed.text.trim()};});
  return enqueueDocument(actor,assistantId,{name:source.fileName,bytes:source.original,documentId:docId,authorized:input.authorized,provenance:input.provenance,reindex:true,expectedVersionId:source.id,ocrReview:{...ocr,pages,sourceVersionId:source.id,reviewedBy:actor.id,reviewedAt:new Date().toISOString()}});
 }
 if(input.action==='reindex'){
  if(!doc.currentVersionId||doc.status==='withdrawn')throw new IngestionError('SOURCE_NOT_AVAILABLE',409);
  const source=await originalDocument(actor,assistantId,docId,doc.currentVersionId);
  return enqueueDocument(actor,assistantId,{name:source.fileName,bytes:source.original,documentId:docId,authorized:input.authorized,provenance:input.provenance,reindex:true});
 }
 return db.transaction(async tx=>{
  await tx.execute(sql`SELECT id FROM assistants WHERE id=${assistantId} FOR UPDATE`);
  if(!await accessibleAssistant(actor,assistantId,'edit',tx))throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
  const current=await tx.query.assistantDocuments.findFirst({where:eq(assistantDocuments.id,docId)});if(!current)throw new IngestionError('SOURCE_NOT_AVAILABLE',404);
  if(input.action==='withdraw'){
   await tx.update(ingestionJobs).set({status:'withdrawn',leaseToken:null,leaseUntil:null,errorCode:'SOURCE_WITHDRAWN',finishedAt:new Date()}).where(sql`${ingestionJobs.versionId} IN (SELECT id FROM document_versions WHERE document_id=${docId})`);
   await tx.update(documentVersions).set({status:'withdrawn'}).where(eq(documentVersions.documentId,docId));
   await tx.update(assistantDocuments).set({status:'withdrawn'}).where(eq(assistantDocuments.id,docId));return {withdrawn:true};
  }
  if(input.action!=='retry'||!current.currentVersionId||current.status==='withdrawn')throw new IngestionError('SOURCE_NOT_AVAILABLE',409);
  const [locked]=await tx.execute(sql`SELECT * FROM ingestion_jobs WHERE version_id=${current.currentVersionId} FOR UPDATE`);
  if(!locked||['ready','withdrawn','cancelled'].includes(String(locked.status)))throw new IngestionError('SOURCE_NOT_AVAILABLE',409);
  if(locked.status==='processing'&&locked.lease_until&&new Date(locked.lease_until as string)>new Date())throw new IngestionError('BUSY',409);
  await tx.update(ingestionJobs).set({status:'pending',attempts:0,leaseToken:null,leaseUntil:null,nextAttemptAt:new Date(),errorCode:null,finishedAt:null}).where(eq(ingestionJobs.versionId,current.currentVersionId));
  await tx.update(documentVersions).set({status:'pending'}).where(eq(documentVersions.id,current.currentVersionId));await tx.update(assistantDocuments).set({status:'pending'}).where(eq(assistantDocuments.id,docId));return {status:'pending'};
 });
}
