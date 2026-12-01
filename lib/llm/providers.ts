import { createOpenAI } from '@ai-sdk/openai';
import { z } from 'zod';
import { Agent,fetch as providerFetch } from 'undici';
import {createHash} from 'node:crypto';
const duration=(value:string|undefined,fallback:number)=>{const n=Number(value);return Number.isFinite(n)&&n>0?n:fallback;};
const headersTimeout=duration(process.env.LLM_HEADERS_TIMEOUT_MS,900000);
const bodyTimeout=duration(process.env.LLM_BODY_TIMEOUT_MS,1800000);
const dispatcher=new Agent({headersTimeout,bodyTimeout,connect:{timeout:300000}});
const endpointSchema=z.string().url().refine(v=>{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&!u.search&&!u.hash;});
const modelSchema=z.object({id:z.string().min(1).max(255),label:z.string().min(1).max(120),revision:z.string().max(255).nullable().default(null),baseURL:endpointSchema.optional(),apiKeyEnv:z.string().regex(/^[A-Z][A-Z0-9_]*$/).optional(),nativeVision:z.boolean().default(false),maxConcurrency:z.number().int().min(1).max(256).optional(),admissionGroup:z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).optional()}).strict();
const providerSchema=z.object({id:z.string().regex(/^[a-z0-9_-]{1,80}$/),label:z.string().min(1).max(120),baseURL:endpointSchema,apiKeyEnv:z.string().regex(/^[A-Z][A-Z0-9_]*$/).optional(),models:z.array(modelSchema).min(1).max(40)}).strict();
function providers(){
 if(process.env.ASSISTANT_PROVIDERS_JSON){const rows=z.array(providerSchema).min(1).max(10).parse(JSON.parse(process.env.ASSISTANT_PROVIDERS_JSON));if(new Set(rows.map(p=>p.id)).size!==rows.length||rows.some(p=>new Set(p.models.map(m=>m.id)).size!==p.models.length))throw Error('Catálogo de proveedores inválido');return rows;}
 const names=[...new Set((process.env.LLM_ALLOWED_MODELS||process.env.LLM_MODEL_NAME||'llama3.2').split(',').map(s=>s.trim()).filter(Boolean))];
 return [providerSchema.parse({id:'configured',label:'Proveedor configurado',baseURL:process.env.LLM_API_BASE_URL||'http://localhost:11434/v1',apiKeyEnv:'LLM_API_KEY',models:names.map(id=>({id,label:id,revision:null}))})];
}
export function modelOptions(){return providers().flatMap(p=>p.models.map(m=>({providerId:p.id,providerLabel:p.label,modelId:m.id,modelLabel:m.label,modelRevision:m.revision,imageCapabilities:{transport:m.nativeVision?'image-and-text':'text-only',adapter:'ocr-local-v1',maxImages:2,maxBytesPerImage:5242880,maxPixelsPerImage:12000000}})));}
export function allowedModel(providerId:string,modelId:string,revision?:string|null){return modelOptions().some(m=>m.providerId===providerId&&m.modelId===modelId&&(revision===undefined||m.modelRevision===revision));}
export function modelDescriptor(config:{providerId:string;modelId:string;modelRevision:string|null}){
 const provider=providers().find(p=>p.id===config.providerId),model=provider?.models.find(m=>m.id===config.modelId&&m.revision===config.modelRevision);
 if(!provider||!model)throw Error('Modelo retirado del catálogo permitido');
 const base=(model.baseURL??provider.baseURL).replace(/\/+$/,'');const endpoint=base.endsWith('/v1')?base:base+'/v1';
 return {providerId:provider.id,modelId:model.id,modelRevision:model.revision,routeCapacity:model.maxConcurrency??1,routeKey:createHash('sha256').update(model.admissionGroup?'group:'+model.admissionGroup:endpoint).digest('hex')};
}
export function assistantModel(config:{providerId:string;modelId:string;modelRevision:string|null}){
 const provider=providers().find(p=>p.id===config.providerId);
 if(!provider||!allowedModel(config.providerId,config.modelId,config.modelRevision))throw Error('Modelo retirado del catálogo permitido');
 const configuredModel=provider.models.find(m=>m.id===config.modelId)!;
 const baseURL=(configuredModel.baseURL??provider.baseURL).replace(/\/+$/,'');
 const keyEnv=configuredModel.apiKeyEnv??provider.apiKeyEnv;
 return createOpenAI({baseURL:baseURL.endsWith('/v1')?baseURL:baseURL+'/v1',apiKey:(keyEnv?process.env[keyEnv]:undefined)||'local',fetch:async(input,init)=>providerFetch(input as any,{...init,dispatcher,signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(bodyTimeout)]):AbortSignal.timeout(bodyTimeout)} as any) as unknown as Promise<Response>})(config.modelId);
}

export function supportsVision(config:{providerId:string;modelId:string;modelRevision:string|null}){return providers().some(p=>p.id===config.providerId&&p.models.some(m=>m.id===config.modelId&&m.revision===config.modelRevision&&m.nativeVision));}
export async function visionRuntimeAvailable(config:{providerId:string;modelId:string;modelRevision:string|null},signal:AbortSignal){
 const provider=providers().find(p=>p.id===config.providerId),model=provider?.models.find(m=>m.id===config.modelId&&m.revision===config.modelRevision&&m.nativeVision);if(!provider||!model)return false;
 const keyEnv=model.apiKeyEnv??provider.apiKeyEnv;
 const base=(model.baseURL??provider.baseURL).replace(/\/+$/,'');try{const r=await providerFetch((base.endsWith('/v1')?base:base+'/v1')+'/models',{headers:{Authorization:'Bearer '+(keyEnv?process.env[keyEnv]||'local':'local')},signal:AbortSignal.any([signal,AbortSignal.timeout(5000)]),dispatcher} as any);if(!r.ok)return false;const data=await r.json() as any;return data.data?.some((m:any)=>m.id===config.modelId)===true;}catch{signal.throwIfAborted();return false;}
}
