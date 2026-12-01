import { authorizedDocumentAuthor } from '@/lib/ingestion/authorization';
import {personalVoiceId,PersonalVoiceError} from '@/lib/tts/personal-config';
import {personalVoiceForBinding} from '@/lib/tts/personal-store';
import {omniVoice} from '@/lib/tts/omni-catalogue';
import {omniReady} from '@/lib/tts/omni-client';
import {localVoice} from '@/lib/tts/catalogue';
import {resolveAssistantPresentation,voiceSelectionChanged} from '@/lib/tts/assistant-voice';
import {avatarPresentationSchema} from '@/lib/avatars/config';
import {avatarForSelection} from '@/lib/avatars/store';
import {avatarAssets} from '@/db/schema';
import { z } from 'zod';
import { db } from '@/db';
import { assistants, centres, courses, academicActivities, curricularModules, assistantVersions, assistantReviews } from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import { assistantConfigSchema, type AssistantConfig } from './config';
import { modelOptions, allowedModel,supportsVision } from '@/lib/llm/providers';
import { accessibleAssistant, canManageResource, type Principal } from '@/lib/auth/access';
import {resolveBinding} from '@/lib/pedagogy/binding';
import {LibraryError} from '@/lib/pedagogy/config';
import type {PedagogicalBinding} from '@/lib/pedagogy/binding-config';
export class AssistantError extends Error {
    constructor(message: string, public status: number) { super(message); }
}
const fields = z.object({
    retrievalPolicy:z.enum(['extractive-v1','socratic-v1','socratic-context-v2']).optional(),
    templateVersionId:z.string().uuid().nullable().optional(),
    imageMode:z.enum(['disabled','ocr','vision']).optional(),
    baseVersionId:z.string().uuid().nullish(),
    purpose:z.string().trim().max(4000).optional(),level:z.string().trim().max(500).optional(),helpStyle:z.string().trim().max(2000).optional(),limitations:z.string().trim().max(4000).optional(),sourceNotes:z.string().trim().max(4000).optional(),initialMessage:z.string().trim().min(1).max(4000).optional(),providerId:z.string().min(1).max(80).optional(),modelId:z.string().min(1).max(255).optional(),modelRevision:z.string().max(255).nullable().optional(),retrievalMode:z.enum(['disabled','required']).optional(),
    name: z.string().trim().min(1).max(255),
    systemPrompt: z.string().trim().min(1).max(30000),
    description: z.string().max(4000).nullish(),
    isPublic: z.boolean().optional(),
    temperature: z.number().min(0).max(1).optional(),
    avatarPresentation:avatarPresentationSchema.nullable().optional(),
    avatar: z.string().max(255).refine(v => /^\/models\/[\w./-]+\.(glb|gltf|vrm)$/.test(v) && !v.includes('..')).nullish(),
    centreId: z.string().uuid().nullish(),
    courseId: z.string().uuid().nullish(),
    activityId: z.string().uuid().nullish(),
});
function parse(input: unknown) {
    const result = fields.safeParse(input);
    if (!result.success) throw new AssistantError('Revisa el nombre, instrucciones y configuración del asistente', 400);
    return result.data;
}
async function targetCentre(actor: Principal, requested?: string | null) {
    const centreId = actor.role === 'ADMIN' ? (requested === undefined ? actor.centreId ?? null : requested) : actor.centreId;
    if (actor.role !== 'ADMIN' && (!centreId || (requested !== undefined && requested !== centreId))) throw new AssistantError('Forbidden: centro no autorizado', 403);
    if (centreId && !await db.query.centres.findFirst({ where: eq(centres.id, centreId) })) throw new AssistantError('Centro inexistente', 400);
    return centreId ?? null;
}
async function context(actor:Principal,centreId:string|null,courseId:string|null,activityId:string|null) {
    if(courseId){
        const course=await db.query.courses.findFirst({where:eq(courses.id,courseId)});
        if(!course||course.centreId!==centreId)throw new AssistantError('El curso no pertenece al centro del asistente.',400);
    }
    if(activityId){
        const activity=await db.query.academicActivities.findFirst({where:eq(academicActivities.id,activityId)});
        const module=activity?await db.query.curricularModules.findFirst({where:eq(curricularModules.id,activity.moduleId)}):null;
        if(!courseId||!activity||!module||module.courseId!==courseId||(actor.role!=='ADMIN'&&activity.createdById!==actor.id))throw new AssistantError('La actividad no está disponible en este curso.',400);
    }
    return {courseId,activityId};
}
async function snapshot(actor:Principal,data:z.infer<typeof fields>,base:typeof assistants.$inferSelect,previous?:AssistantConfig,restore=false,store:Pick<typeof db,'query'|'execute'>=db,bindingOrigin:PedagogicalBinding|null=previous?.pedagogicalBinding??null):Promise<AssistantConfig> {
 const model=modelOptions()[0];
 const config=assistantConfigSchema.parse({...previous,avatarPresentation:data.avatarPresentation===undefined?previous?.avatarPresentation??null:data.avatarPresentation,imageMode:data.imageMode??previous?.imageMode??'disabled',imagePolicy:'image-input-v1',name:base.name,description:base.description,systemPrompt:base.systemPrompt,centreId:base.centreId,courseId:base.courseId,activityId:base.activityId,isPublic:base.isPublic===1,temperature:base.temperature/100,avatar:base.avatar,
 purpose:data.purpose??previous?.purpose??'',level:data.level??previous?.level??'',helpStyle:data.helpStyle??previous?.helpStyle??'',limitations:data.limitations??previous?.limitations??'',sourceNotes:data.sourceNotes??previous?.sourceNotes??'',initialMessage:data.initialMessage??previous?.initialMessage??'Hola, soy tu asistente de aprendizaje. ¿En qué puedo ayudarte?',providerId:data.providerId??previous?.providerId??model.providerId,modelId:data.modelId??previous?.modelId??model.modelId,modelRevision:data.modelRevision===undefined?(previous?.modelRevision??model.modelRevision):data.modelRevision,retrievalMode:data.retrievalMode??previous?.retrievalMode??'disabled',retrievalSources:[],retrievalPolicy:data.retrievalPolicy??previous?.retrievalPolicy??'extractive-v1'});
 const personalId=config.avatarPresentation?.voiceSource==='omnivoice'?personalVoiceId(config.avatarPresentation.voiceId):null;
 if(personalId){try{const voice=await personalVoiceForBinding(actor,personalId,base.centreId,!restore&&(previous?.avatarPresentation?.voiceSource!=='omnivoice'||previous?.avatarPresentation?.voiceId!==config.avatarPresentation!.voiceId),store);config.avatarPresentation!.voiceName=voice.name;}catch(e){if(e instanceof PersonalVoiceError)throw new AssistantError(e.message,e.status);throw e;}}
 else if(config.avatarPresentation)delete config.avatarPresentation.voiceName;
 if(config.avatarPresentation?.model==='asset'){
  const asset=await store.query.avatarAssets.findFirst({where:eq(avatarAssets.id,config.avatarPresentation.assetId!),columns:{id:true,centreId:true,ownerId:true,retired:true}});
  if(!asset||asset.centreId!==base.centreId)throw new AssistantError('Modelo no disponible en este centro.',404);
  if(!restore&&previous?.avatarPresentation?.assetId!==asset.id){try{await avatarForSelection(actor,asset.id,base.centreId,store);}catch{throw new AssistantError('El modelo no está disponible en tu catálogo y centro.',404);}}
 }
 if(config.retrievalPolicy.startsWith('socratic-')&&config.retrievalMode!=='required')throw new AssistantError('La tutoría socrática requiere fuentes obligatorias con guías de preguntas y pistas.',400);
 if(config.imageMode==='vision'&&(!supportsVision(config)||config.retrievalMode==='required'))throw new AssistantError('La visión nativa requiere un modelo declarado compatible y consulta documental desactivada. Para consultar imágenes con RAG utiliza OCR.',400);
 if(config.retrievalMode==='required'){
  const rows=await store.execute(sql`SELECT v.id FROM document_versions v JOIN assistant_documents d ON d.current_version_id=v.id JOIN users u ON u.id=v.authorized_by_id WHERE d.assistant_id=${base.id} AND d.status='ready' AND v.status='ready' AND v.extraction_complete AND v.extraction_warning IS NULL AND ${authorizedDocumentAuthor(sql`${base.id}`,sql`${base.createdById}`,sql`${base.centreId}`)} ORDER BY v.id LIMIT 1000`);
  config.retrievalSources=rows.map(r=>String(r.id));
 }
 if(!allowedModel(config.providerId,config.modelId,config.modelRevision))throw new AssistantError('Elige un modelo permitido por la instalación.',400);
 try{config.pedagogicalBinding=await resolveBinding(store,actor,config.centreId,base.createdById,restore?undefined:data.templateVersionId,bindingOrigin);}catch(e){if(e instanceof LibraryError)throw new AssistantError(e.message,e.status);throw e;}
 return config;
}
async function validateVoiceSelection(presentation:z.infer<typeof avatarPresentationSchema>|null|undefined){
 if(presentation?.voiceSource==='piper'&&!localVoice(presentation.voiceId))throw new AssistantError('Elige una voz local del catálogo.',400);
 if(presentation?.voiceSource==='omnivoice'){
  if(!omniVoice(presentation.voiceId)&&!personalVoiceId(presentation.voiceId))throw new AssistantError('Elige una voz OmniVoice del catálogo.',400);
  if(!await omniReady())throw new AssistantError('OmniVoice no está preparado en esta instalación.',503);
 }
}
export async function createAssistant(actor: Principal, input: unknown) {
 if(!['ADMIN','TEACHER'].includes(actor.role))throw new AssistantError('Forbidden',403);
 const data=parse(input);await validateVoiceSelection(data.avatarPresentation);const centreId=await targetCentre(actor,data.centreId);
 const curricular=await context(actor,centreId,data.courseId??null,data.activityId??null);
 return db.transaction(async tx=>{
  const [assistant]=await tx.insert(assistants).values({...curricular,name:data.name,systemPrompt:data.systemPrompt,description:data.description,createdById:actor.id,centreId,isPublic:data.isPublic?1:0,temperature:Math.round((data.temperature??0.7)*100),avatar:data.avatar}).returning();
  const config=await snapshot(actor,data,assistant,undefined,false,tx);
  const [version]=await tx.insert(assistantVersions).values({assistantId:assistant.id,number:1,config,createdById:actor.id}).returning();
  return (await tx.update(assistants).set({latestVersionId:version.id}).where(eq(assistants.id,assistant.id)).returning())[0];
 });
}
export async function updateAssistant(actor:Principal,id:string,input:unknown,restored?:{sourceVersionId:string;note:string}){
 if(!await accessibleAssistant(actor,id,'edit'))throw new AssistantError('Recurso no disponible',404);
 const data=parse(input);
 return db.transaction(async tx=>{
  await tx.execute(sql`SELECT id FROM assistants WHERE id=${id} FOR UPDATE`);
  const existing=await accessibleAssistant(actor,id,'edit',tx);
  if(!existing)throw new AssistantError('Recurso no disponible',404);
  if(data.baseVersionId!==undefined&&data.baseVersionId!==existing.latestVersionId)throw new AssistantError('Hay una versión nueva. Recarga antes de guardar.',409);
  const centreId=data.centreId===undefined?existing.centreId:await targetCentre(actor,data.centreId);
  if(existing.centreId&&centreId!==existing.centreId)throw new AssistantError('No se puede trasladar un asistente entre centros. Crea una copia revisada.',409);
  const courseId=data.courseId===undefined?existing.courseId:data.courseId;
  const activityId=data.activityId===undefined?existing.activityId:data.activityId;
  const delegated=!canManageResource(actor,{ownerId:existing.createdById,centreId:existing.centreId});
  if(delegated&&(courseId!==existing.courseId||activityId!==existing.activityId||
      (data.isPublic!==undefined&&data.isPublic!==(existing.isPublic===1))||data.templateVersionId!==undefined))
   throw new AssistantError('La revisión delegada conserva el contexto, la visibilidad y la plantilla.',403);
  const curricular=delegated?{courseId,activityId}:await context(actor,centreId,courseId,activityId);
  const previous=existing.latestVersionId?await tx.query.assistantVersions.findFirst({where:eq(assistantVersions.id,existing.latestVersionId)}):undefined;
  const [updated]=await tx.update(assistants).set({...curricular,name:data.name,systemPrompt:data.systemPrompt,description:data.description,centreId,isPublic:data.isPublic===undefined?existing.isPublic:data.isPublic?1:0,temperature:data.temperature===undefined?existing.temperature:Math.round(data.temperature*100),avatar:data.avatar===undefined?existing.avatar:data.avatar,workflowStatus:'DRAFT',updatedAt:new Date()}).where(eq(assistants.id,id)).returning();
  const restoredSource=restored?await tx.query.assistantVersions.findFirst({where:eq(assistantVersions.id,restored.sourceVersionId)}):null;
  if(restored&&(!restoredSource||restoredSource.assistantId!==id))throw new AssistantError('Versión no disponible',404);
  data.avatarPresentation=restored?restoredSource!.config.avatarPresentation??null:resolveAssistantPresentation(data.avatarPresentation,previous?.config.avatarPresentation??null);
  if(!restored&&voiceSelectionChanged(data.avatarPresentation,previous?.config.avatarPresentation??null))await validateVoiceSelection(data.avatarPresentation);
 const config=await snapshot(actor,data,updated,previous?.config,Boolean(restored),tx,restored?restoredSource?.config.pedagogicalBinding??null:previous?.config.pedagogicalBinding??null);
  const [version]=await tx.insert(assistantVersions).values({assistantId:id,sourceVersionId:restored?.sourceVersionId,changeNote:restored?.note??'',number:(previous?.number??0)+1,config,createdById:actor.id}).returning();
  return (await tx.update(assistants).set({latestVersionId:version.id}).where(eq(assistants.id,id)).returning())[0];
 });
}
export async function deleteAssistant(actor:Principal,id:string){
 if(!await accessibleAssistant(actor,id,'manage'))throw new AssistantError('Recurso no disponible',404);
 // Lifecycle retirement preserves versions, messages and assignments.
 await db.transaction(async tx=>{await tx.execute(sql`SELECT id FROM assistants WHERE id=${id} FOR UPDATE`);const row=await tx.query.assistants.findFirst({where:eq(assistants.id,id)});if(row?.latestVersionId)await tx.insert(assistantReviews).values({assistantId:id,versionId:row.latestVersionId,actorId:actor.id,action:'DISABLE',note:'Desactivación solicitada desde la gestión del asistente.'});await tx.update(assistants).set({isEnabled:false,workflowStatus:'DISABLED',updatedAt:new Date()}).where(eq(assistants.id,id));});
}
