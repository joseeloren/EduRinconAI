import { db } from '@/db';
import { assistants,assistantVersions,assistantReviews,chats,assistantRuns,users,courses,academicActivities,curricularModules,academicPeriods } from '@/db/schema';
import { eq,and,desc,sql } from 'drizzle-orm';
import { accessibleAssistant,ownedChat,type Principal } from '@/lib/auth/access';
import { assistantConfigSchema } from './config';
import { updateAssistant,AssistantError } from './manage';
import { allowedModel } from '@/lib/llm/providers';
import { z } from 'zod';
import { LEGACY_PROVIDER } from './upgrade-policy';
import { recordUsage } from '@/lib/learning/service';
export const lifecycleInput=z.object({action:z.enum(['review','publish','changes','disable','restore']),versionId:z.string().uuid(),note:z.string().trim().min(8).max(2000)}).strict();
export async function versionHistory(actor:Principal,id:string){
 const assistant=await accessibleAssistant(actor,id,'edit');if(!assistant)throw new AssistantError('Recurso no disponible',404);
 return {assistant,versions:await db.query.assistantVersions.findMany({where:eq(assistantVersions.assistantId,id),orderBy:desc(assistantVersions.number)}),reviews:await db.query.assistantReviews.findMany({where:eq(assistantReviews.assistantId,id),orderBy:desc(assistantReviews.createdAt)})};
}
export async function lifecycle(actor:Principal,id:string,input:unknown){
 const parsed=lifecycleInput.safeParse(input);if(!parsed.success)throw new AssistantError('Revisa la acción, versión y nota (8–2000 caracteres).',400);const data=parsed.data;
 const mode=['review','publish'].includes(data.action)?'edit':'manage';
 if(!await accessibleAssistant(actor,id,mode))throw new AssistantError('Recurso no disponible',404);
 if(data.action==='changes'&&actor.role!=='ADMIN')throw new AssistantError('Solo administración solicita cambios.',403);
 if(data.action==='restore'){
  const assistant=await accessibleAssistant(actor,id,'manage');
  const version=await db.query.assistantVersions.findFirst({where:and(eq(assistantVersions.id,data.versionId),eq(assistantVersions.assistantId,id))});
  if(!version||!assistant)throw new AssistantError('Versión no disponible',404);
  return updateAssistant(actor,id,{...assistantConfigSchema.parse(version.config),avatarPresentation:version.config.avatarPresentation??null,baseVersionId:assistant.latestVersionId},{sourceVersionId:version.id,note:data.note});
 }
 return db.transaction(async tx=>{
  await tx.execute(sql`SELECT id FROM assistants WHERE id=${id} FOR UPDATE`);
  const assistant=await accessibleAssistant(actor,id,mode,tx);
  if(!assistant||assistant.latestVersionId!==data.versionId)throw new AssistantError('La versión ha cambiado. Recarga y revisa la última.',409);
  const version=await tx.query.assistantVersions.findFirst({where:and(eq(assistantVersions.id,data.versionId),eq(assistantVersions.assistantId,id))});
  if(!version)throw new AssistantError('Versión no disponible',404);
  const config=assistantConfigSchema.parse(version.config);
  if(data.action==='publish'){
   if(assistant.workflowStatus!=='REVIEW')throw new AssistantError('Envía esta versión a revisión antes de publicarla.',409);
   if(!config.centreId||!config.courseId||!config.activityId||![config.purpose,config.level,config.helpStyle,config.limitations,config.sourceNotes].every(s=>s.trim()))throw new AssistantError('Completa centro, curso, actividad y todos los campos de la ficha pedagógica.',400);
   const owner=await tx.query.users.findFirst({where:eq(users.id,assistant.createdById)});
   if(!owner||owner.approvalStatus!=='APPROVED'||(owner.role!=='ADMIN'&&(owner.role!=='TEACHER'||owner.centreId!==config.centreId)))throw new AssistantError('El responsable del asistente ya no está autorizado en ese centro.',400);
   const course=await tx.query.courses.findFirst({where:eq(courses.id,config.courseId)});
   const activity=await tx.query.academicActivities.findFirst({where:eq(academicActivities.id,config.activityId)});
   const module=activity?await tx.query.curricularModules.findFirst({where:eq(curricularModules.id,activity.moduleId)}):null;
   const period=activity?await tx.query.academicPeriods.findFirst({where:eq(academicPeriods.id,activity.periodId)}):null;
   if(!course||course.centreId!==config.centreId||!module||module.courseId!==config.courseId||!period||period.centreId!==config.centreId)throw new AssistantError('El contexto curricular requiere revisión.',400);
   if(!allowedModel(config.providerId,config.modelId,config.modelRevision))throw new AssistantError('El modelo ya no está permitido.',400);
  }
  if(data.action==='changes'&&assistant.workflowStatus!=='REVIEW')throw new AssistantError('La versión no está en revisión.',409);
  if(data.action==='review'&&assistant.workflowStatus==='REVIEW')throw new AssistantError('La versión ya está en revisión.',409);
  await tx.insert(assistantReviews).values({assistantId:id,versionId:version.id,actorId:actor.id,action:data.action.toUpperCase(),note:data.note});
  const state=data.action==='publish'?{workflowStatus:'PUBLISHED',publishedVersionId:version.id,isEnabled:true}:data.action==='disable'?{workflowStatus:'DISABLED',isEnabled:false}:{workflowStatus:data.action==='review'?'REVIEW':'DRAFT'};
  return (await tx.update(assistants).set({...state,updatedAt:new Date()}).where(eq(assistants.id,id)).returning())[0];
 });
}
export async function executionVersion(actor:Principal,assistantId:string,chatId?:string){
 const assistant=await accessibleAssistant(actor,assistantId);if(!assistant)throw new AssistantError('Recurso no disponible',404);
 const chat=chatId?await ownedChat(actor,chatId,assistantId):undefined;
 if(chatId&&!chat)throw new AssistantError('Conversación no disponible',404);
 const id=chat?.assistantVersionId||(actor.role==='STUDENT'?assistant.publishedVersionId:assistant.latestVersionId);
 if(!id)throw new AssistantError('El asistente necesita guardar una primera versión.',409);
 const version=await db.query.assistantVersions.findFirst({where:and(eq(assistantVersions.id,id),eq(assistantVersions.assistantId,assistantId))});
 if(!version)throw new AssistantError('Versión no disponible',409);
 const config=assistantConfigSchema.parse(version.config);
 if(config.providerId===LEGACY_PROVIDER)throw new AssistantError('Histórico anterior con modelo no registrado. Se conserva para consulta; inicia una conversación nueva con la versión local.',409);
 if(actor.role==='STUDENT'){
  const student=await db.query.users.findFirst({where:eq(users.id,actor.id)});
  const review=await db.query.assistantReviews.findFirst({where:and(eq(assistantReviews.versionId,id),eq(assistantReviews.action,'PUBLISH'))});
  if(!review||config.centreId!==actor.centreId||(config.courseId&&config.courseId!==student?.courseId))throw new AssistantError('Versión no disponible en tu ámbito',404);
 }
 return {assistant,chat,version,config};
}
export async function pinChat(chatId:string,versionId:string){
 const rows=await db.update(chats).set({assistantVersionId:versionId}).where(and(eq(chats.id,chatId),sql`${chats.assistantVersionId} IS NULL`)).returning();
 if(!rows.length){const chat=await db.query.chats.findFirst({where:eq(chats.id,chatId)});if(chat?.assistantVersionId!==versionId)throw new AssistantError('La conversación ya utiliza otra versión. Recarga antes de continuar.',409);}
}
export async function startRun(chatId:string,versionId:string,kind:'CHAT'|'QUIZ'|'GREETING'){
 return (await db.insert(assistantRuns).values({chatId,versionId,kind,status:'RUNNING'}).returning())[0];
}
export async function finishRun(id:string,status:'COMPLETE'|'ERROR') {
 const [run]=await db.update(assistantRuns).set({status,finishedAt:new Date()}).where(and(eq(assistantRuns.id,id),eq(assistantRuns.status,'RUNNING'))).returning();
 if(!run||run.kind!=='CHAT')return;
 const chat=await db.query.chats.findFirst({where:eq(chats.id,run.chatId)});
 const student=chat?await db.query.users.findFirst({where:eq(users.id,chat.userId)}):null;
 if(!student||student.role!=='STUDENT')return;
 const actor={id:student.id,role:student.role,centreId:student.centreId};
 const elapsed=Math.max(0,Date.now()-run.startedAt.getTime());
 await recordUsage(actor,run.chatId,'run:'+id,status==='ERROR'?'ERROR':'ASSISTANT_RESPONSE',status,elapsed).catch(()=>{});
 const retrieval=run.retrieval as {status?:string}|null;
 if(retrieval?.status)await recordUsage(actor,run.chatId,'rag:'+id,'RAG_RESULT',retrieval.status).catch(()=>{});
}
