import {omniReady} from '@/lib/tts/omni-client';
import {voiceAvailable} from '@/lib/tts/config';
import {visionOcrReady} from '@/lib/vision/vision-ocr';
import {mediaQueueConfig} from '@/lib/inference/media-queue';
import postgres from 'postgres';
import { readFile, statfs } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { z } from 'zod';
import manifest from '@/package.json';

const stamp=z.object({at:z.string().datetime(),status:z.enum(['ok','error']),durationMs:z.number().nonnegative()});
const backupSchema=z.object({backup:stamp.optional(),restore:stamp.extend({tables:z.number().optional(),assets:z.number().optional(),version:z.string().optional()}).optional()});
export type CheckState='ok'|'warning'|'error'|'unknown';
export type OperationCheck={id:string;label:string;state:CheckState;detail:string};
export type OperationsReport={version:string;checkedAt:string;checks:OperationCheck[];metrics:{uptimeSeconds:number;processMemoryMB:number;systemFreeMemoryMB:number;systemTotalMemoryMB:number;storageFreeMB:number|null};backup:z.infer<typeof backupSchema>|null};

async function databaseCheck(): Promise<OperationCheck> {
    if(!process.env.DATABASE_URL)return {id:'database',label:'PostgreSQL y pgvector',state:'error',detail:'No se ha configurado la base de datos.'};
    const client=postgres(process.env.DATABASE_URL,{max:1,connect_timeout:2,connection:{statement_timeout:2500},onnotice:()=>{}});
    try {
        const [row]=await client`SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname='vector') AS vector, to_regclass('public.operational_incidents') IS NOT NULL AS migrated`;
        return {id:'database',label:'PostgreSQL y pgvector',state:row.vector&&row.migrated?'ok':'error',detail:row.vector&&row.migrated?'Conexión correcta, extensión vectorial y migración operativa disponibles.':'Falta pgvector o la migración operativa.'};
    } catch { return {id:'database',label:'PostgreSQL y pgvector',state:'error',detail:'No se pudo comprobar la conexión. Revisa el servicio y las migraciones.'}; }
    finally { await client.end({timeout:1}); }
}
async function inferenceCheck(): Promise<OperationCheck> {
    try {
        const chatBase=(process.env.LLM_API_BASE_URL || 'http://localhost:11434/v1').replace(/\/$/,'');
        const embedBase=(process.env.EMBEDDING_API_BASE_URL || chatBase).replace(/\/$/,'');
        const chatKey=process.env.LLM_API_KEY || 'local';const embedKey=process.env.EMBEDDING_API_KEY || chatKey;
        const list=async(base:string,key:string)=>{const response=await fetch((base.endsWith('/v1')?base:base+'/v1')+'/models',{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(2500),cache:'no-store'});if(!response.ok)throw Error('unavailable');const body=await response.json();return Array.isArray(body.data)?body.data.map((entry:{id?:string})=>entry?.id).filter((id:unknown):id is string=>typeof id==='string'):[];};
        const chatNames=await list(chatBase,chatKey);const embedNames=chatBase===embedBase&&chatKey===embedKey?chatNames:await list(embedBase,embedKey);
        const available=(names:string[],name:string)=>names.some(id=>id===name||id.replace(/:latest$/,'')===name.replace(/:latest$/,''));
        const chat=available(chatNames,process.env.LLM_MODEL_NAME || 'llama3.2');
        const embeddings=available(embedNames,process.env.LLM_EMBEDDING_MODEL || 'nomic-embed-text');
        return {id:'inference',label:'Proveedor de IA y modelos',state:chat&&embeddings?'ok':'warning',detail:chat&&embeddings?'El proveedor anuncia los modelos configurados de chat y embeddings. No se ha ejecutado inferencia.':`Proveedor accesible. Modelo de chat: ${chat?'anunciado':'no anunciado'}; embeddings: ${embeddings?'anunciado':'no anunciado'}. No se ha ejecutado inferencia.`};
    } catch { return {id:'inference',label:'Proveedor de IA y modelos',state:'error',detail:'El proveedor no responde a la consulta de modelos. Esto no comprueba la calidad ni la capacidad de inferencia.'}; }
}
export async function getOperations(): Promise<OperationsReport> {
    const checks=await Promise.all([databaseCheck(),inferenceCheck()]);
    let backup:OperationsReport['backup']=null;
    try { backup=backupSchema.parse(JSON.parse(await readFile(path.join(process.env.BACKUP_DIR || 'backups','status.json'),'utf8'))); } catch {}
    const ageHours=Number(process.env.OP_BACKUP_MAX_AGE_HOURS || 24);
    for(const [id,label] of [['backup','Última copia'],['restore','Última restauración de prueba']] as const) {
        const entry=backup?.[id];
        const stale=id==='backup' && entry && Date.now()-Date.parse(entry.at)>((Number.isFinite(ageHours)&&ageHours>0?ageHours:24)*3600000);
        checks.push({id,label,state:!entry?'unknown':entry.status==='error'?'error':stale?'warning':'ok',detail:!entry?'Sin registro: todavía no hay una ejecución registrada.':`${entry.status==='ok'?'Completada':'Fallida'} el ${entry.at}${stale?'. Supera el intervalo de revisión configurado.':'.'}`});
    }
    const ocrQueue=mediaQueueConfig('OCR'),voiceQueue=mediaQueueConfig('VOICE');
    const visualReader=await visionOcrReady();
    checks.push({id:'ocr',label:'Lector visual local de imágenes y escaneos',state:visualReader?'warning':'unknown',detail:visualReader?`El servicio anuncia el modelo visual fijado. Perfil: ${ocrQueue.workers} lectores, ${ocrQueue.capacity} admitidos; espera máxima ${ocrQueue.waitMs/1000} s. No se ha ejecutado una lectura ni se acredita calidad. No ofrece confianza calibrada ni regiones por palabra; para PDF escaneado también se necesita Poppler.`:'Lector visual no disponible. Revisa su configuración privada y el servicio local; el chat de texto puede seguir funcionando.'});
    checks.push({id:'tts',label:'Voz local Piper (CPU)',state:voiceAvailable()?'warning':'unknown',detail:voiceAvailable()?`Runtime y voz española presentes. Cola independiente: ${voiceQueue.workers} trabajos simultáneos, ${voiceQueue.capacity} admitidos entre espera y ejecución, uno por usuario; espera máxima ${voiceQueue.waitMs/1000} s. No acredita síntesis, calidad percibida ni capacidad de aula.`:'Voz local no preparada. Ejecuta npm run tts:setup; las voces del navegador siguen disponibles.'});
    const omni=await omniReady();checks.push({id:'omnivoice',label:'OmniVoice local experimental',state:omni?'warning':'unknown',detail:omni?'Servicio privado y archivos verificados disponibles; un trabajo de síntesis a la vez. No acredita voz generada, calidad de escucha ni 25 alumnos.':'Servicio no preparado o no accesible. Piper y Navegador conservan su configuración.'});
    let storageFreeMB:number|null=null;
    try { const disk=await statfs(process.cwd()); storageFreeMB=Math.floor(disk.bavail*disk.bsize/1048576); } catch {}
    const storageThreshold=Number(process.env.OP_STORAGE_MIN_FREE_MB || 512);
    checks.push({id:'storage',label:'Almacenamiento de la aplicación',state:storageFreeMB===null?'unknown':storageFreeMB<(Number.isFinite(storageThreshold)&&storageThreshold>0?storageThreshold:512)?'warning':'ok',detail:storageFreeMB===null?'No se pudo medir el almacenamiento.':`${storageFreeMB} MB disponibles en el volumen de la aplicación.`});
    return {version:manifest.version,checkedAt:new Date().toISOString(),checks,backup,metrics:{uptimeSeconds:Math.floor(process.uptime()),processMemoryMB:Math.round(process.memoryUsage().rss/1048576),systemFreeMemoryMB:Math.round(os.freemem()/1048576),systemTotalMemoryMB:Math.round(os.totalmem()/1048576),storageFreeMB}};
}
