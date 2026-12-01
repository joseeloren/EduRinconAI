import { db } from '@/db';
import { assistants,assistantVersions,assistantReviews,chats,users } from '@/db/schema';
import { eq,and,sql,desc } from 'drizzle-orm';
import { AssistantError } from './manage';
import { assistantConfigSchema } from './config';
import { allowedModel } from '@/lib/llm/providers';
import { embeddingProfile } from '@/lib/ingestion/embedding';
import type { Principal } from '@/lib/auth/access';
import { historicalConfiguration,localConfiguration,modelConfiguration,sameLocalConfiguration,type LocalTarget } from './upgrade-policy';
export async function upgradeAssistants(actor:Principal,target:LocalTarget,apply=false,modelOnly=false){
 const user=await db.query.users.findFirst({where:eq(users.id,actor.id)});
 if(actor.role!=='ADMIN'||!user||user.role!=='ADMIN'||user.approvalStatus!=='APPROVED'||user.username!=='josefranciscolorenzo')throw new AssistantError('Solo la administración aprobada puede actualizar asistentes en bloque.',403);
 if(target.providerId!=='llamacpp'||!allowedModel(target.providerId,target.modelId,target.modelRevision))throw new AssistantError('El modelo local no está permitido en esta instalación.',400);
 const profile=modelOnly?null:embeddingProfile();
 return db.transaction(async tx=>{
  await tx.execute(sql`SELECT pg_advisory_xact_lock(5072,7017)`);
  const locked=await tx.execute(sql`SELECT id FROM assistants ORDER BY id FOR UPDATE`);
  const report=[];
  for(const item of locked){
   const row=await tx.query.assistants.findFirst({where:eq(assistants.id,String(item.id))});if(!row)continue;
   const latest=await tx.query.assistantVersions.findFirst({where:eq(assistantVersions.assistantId,row.id),orderBy:desc(assistantVersions.number)});
   if(latest&&row.latestVersionId!==latest.id)throw new AssistantError('La última versión requiere revisión antes de actualizar.',409);
   const previous=latest?assistantConfigSchema.parse(latest.config):historicalConfiguration(row);
   const sources=modelOnly?[]:await tx.execute(sql`SELECT v.id FROM document_versions v JOIN assistant_documents d ON d.current_version_id=v.id JOIN users u ON u.id=v.authorized_by_id WHERE d.assistant_id=${row.id} AND ${row.centreId}::uuid IS NOT NULL AND d.status='ready' AND v.status='ready' AND v.profile_hash=${profile!.profileHash} AND v.extraction_complete AND v.extraction_warning IS NULL AND u.approval_status='APPROVED' AND (u.role='ADMIN' OR (u.role='TEACHER' AND u.id=${row.createdById} AND u.centre_id=${row.centreId})) ORDER BY v.id LIMIT 1000`);
   const next=modelOnly?modelConfiguration(previous,target):localConfiguration(previous,target,sources.map(r=>String(r.id)));
   const [legacyChats]=await tx.execute(sql`SELECT count(*)::int AS total FROM chats WHERE assistant_id=${row.id} AND assistant_version_id IS NULL`);
   const changed=!latest||!sameLocalConfiguration(previous,next)||Number(legacyChats.total)>0;
   const [documents]=await tx.execute(sql`SELECT count(*)::int AS total,count(*) FILTER(WHERE current_version_id IS NULL AND status<>'withdrawn')::int AS legacy,count(*) FILTER(WHERE current_version_id IS NOT NULL AND status<>'withdrawn')::int AS originals FROM assistant_documents WHERE assistant_id=${row.id}`);
   const result={assistantId:row.id,name:row.name,changed,baselineCreated:(!latest||Number(legacyChats.total)>0)&&apply,previousVersionId:latest?.id??null,newVersionId:latest?.id??null,number:latest?.number??0,sources:next.retrievalSources.length,needsCentre:!row.centreId,legacyDocuments:Number(documents.legacy),otherDocuments:Math.max(0,Number(documents.originals)-next.retrievalSources.length),pinnedChats:0,publicationPreserved:true};
   if(apply&&changed){
    let parent=latest;
    if(!parent||Number(legacyChats.total)>0){
     [parent]=await tx.insert(assistantVersions).values({assistantId:row.id,number:(latest?.number??0)+1,config:historicalConfiguration(row),createdById:actor.id,changeNote:'Copia histórica de campos recuperables del asistente anterior sin versiones. Modelo, saludo y ficha pedagógica no registrados. No acredita la configuración original de cada ejecución.'}).returning();
     const pinned=await tx.update(chats).set({assistantVersionId:parent.id}).where(and(eq(chats.assistantId,row.id),sql`${chats.assistantVersionId} IS NULL`)).returning({id:chats.id});result.pinnedChats=pinned.length;result.previousVersionId=latest?.id??parent.id;
    }
    const [version]=await tx.insert(assistantVersions).values({assistantId:row.id,number:parent.number+1,sourceVersionId:latest?.id??parent.id,config:next,createdById:actor.id,changeNote:modelOnly?'Cambio de modelo local conservando ficha, modo de consulta y corpus. Mantiene versiones anteriores; no publica, no reactiva ni concede permisos.':'Actualización administrativa a llama.cpp y fuentes documentales obligatorias. Conserva configuración anterior; no publica, no reactiva ni concede permisos.'}).returning();
    await tx.insert(assistantReviews).values({assistantId:row.id,versionId:version.id,actorId:actor.id,action:'MIGRATE',note:modelOnly?'Nueva revisión del motor local con instrucciones y fuentes anteriores conservadas. Requiere revisión y publicación; los chats históricos conservan su versión.':'Nueva versión local con corpus compatible capturado. Requiere revisar centro, fuentes y publicación. Históricos conservan su versión.'});
    await tx.update(assistants).set({latestVersionId:version.id,workflowStatus:row.workflowStatus==='DISABLED'?'DISABLED':'DRAFT',updatedAt:new Date()}).where(eq(assistants.id,row.id));
    result.newVersionId=version.id;result.number=version.number;
   }
   report.push(result);
  }
  return {applied:apply,modelOnly,assistants:report,changed:report.filter(r=>r.changed).length,unchanged:report.filter(r=>!r.changed).length};
 });
}
