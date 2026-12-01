import { assistantConfigSchema,type AssistantConfig } from './config';
export const LEGACY_PROVIDER='legacy-unrecorded';
export type LocalTarget={providerId:string;modelId:string;modelRevision:string|null};
export function historicalConfiguration(row:any):AssistantConfig{
 return {imageMode:'disabled',imagePolicy:'ocr-local-v1',name:row.name,description:row.description,systemPrompt:row.systemPrompt,centreId:row.centreId,courseId:row.courseId,activityId:row.activityId,isPublic:row.isPublic===1,temperature:row.temperature/100,avatar:row.avatar,purpose:'',level:'',helpStyle:'',limitations:'',sourceNotes:'',initialMessage:'Saludo anterior no registrado.',providerId:LEGACY_PROVIDER,modelId:'modelo-no-registrado',modelRevision:null,retrievalMode:'disabled',retrievalPolicy:'extractive-v1',retrievalSources:[]};
}
export function localConfiguration(previous:AssistantConfig,target:LocalTarget,sources:string[]){
 return assistantConfigSchema.parse({...previous,...target,retrievalMode:'required',retrievalPolicy:'extractive-v1',retrievalSources:[...new Set(sources)].sort(),initialMessage:previous.providerId===LEGACY_PROVIDER?'Hola. Consulta las fuentes disponibles o pide ayuda a tu docente si faltan documentos.':previous.initialMessage});
}
export function sameLocalConfiguration(previous:AssistantConfig,next:AssistantConfig){return previous.providerId===next.providerId&&previous.modelId===next.modelId&&previous.modelRevision===next.modelRevision&&previous.retrievalMode===next.retrievalMode&&previous.retrievalPolicy===next.retrievalPolicy&&JSON.stringify([...previous.retrievalSources].sort())===JSON.stringify(next.retrievalSources);}

export function modelConfiguration(previous:AssistantConfig,target:LocalTarget){return assistantConfigSchema.parse({...previous,...target});}
