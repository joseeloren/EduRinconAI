import {personalVoiceId} from './personal-config';
import {referenceForChat} from './personal-store';
import {omniVoice} from './omni-catalogue';
import {omniReady,runOmni} from './omni-client';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {withMediaSlot,MediaQueueError,closeMediaPool} from '@/lib/inference/media-queue';
import {db} from '@/db';
import {messages,users,assistantVersions} from '@/db/schema';
import {eq,and,desc} from 'drizzle-orm';
import {ownedChat,validId,type Principal} from '@/lib/auth/access';
import {isApproved} from '@/lib/auth/registration';
import {speechChunks} from './text';
import {voiceFiles,voiceAvailable} from './config';
export {voiceAvailable} from './config';

export class VoiceError extends Error {constructor(public code:string,public status=400){super(code);}}
export async function voiceGuard(actor:Principal,chatId:string,voiceId?:string){
    const current=await db.query.users.findFirst({where:eq(users.id,actor.id)});
    if(!current||!isApproved(current)||current.role!==actor.role||current.centreId!==actor.centreId||!await ownedChat(current,chatId))throw new VoiceError('VOICE_NOT_FOUND',404);
    if(voiceId&&personalVoiceId(voiceId)){try{await referenceForChat(actor,chatId,voiceId);}catch{throw new VoiceError('VOICE_UNAVAILABLE',503);}}
}
export async function authorizedSpeech(actor:Principal,chatId:string,hash:string,chunk:number){
    if(!validId(chatId))throw new VoiceError('VOICE_NOT_FOUND',404);
    await voiceGuard(actor,chatId);
    const chat=await ownedChat(actor,chatId);
    if(!chat)throw new VoiceError('VOICE_NOT_FOUND',404);
    const version=chat.assistantVersionId?await db.query.assistantVersions.findFirst({where:and(eq(assistantVersions.id,chat.assistantVersionId),eq(assistantVersions.assistantId,chat.assistantId))}):null;
    if(chat.assistantVersionId&&!version)throw new VoiceError('VOICE_NOT_FOUND',404);
    const presentation=version?.config.avatarPresentation;
    if(presentation&&presentation.voiceSource==='browser')throw new VoiceError('VOICE_SOURCE',422);
    const voiceId=presentation?.voiceId??'';
    const source=presentation?.voiceSource??'piper';
    if(source==='omnivoice'? (!omniVoice(voiceId)&&!personalVoiceId(voiceId))||!await omniReady():!voiceAvailable(voiceId))throw new VoiceError('VOICE_UNAVAILABLE',503);
    if(source==='omnivoice'&&personalVoiceId(voiceId))await voiceGuard(actor,chatId,voiceId);
    // SDK-generated ids need not equal saved UUIDs; resolve by digest within the owner's chat only.
    const rows=await db.select({content:messages.content}).from(messages).where(and(eq(messages.chatId,chatId),eq(messages.role,'assistant'))).orderBy(desc(messages.createdAt)).limit(100);
    const message=rows.find(row=>createHash('sha256').update(row.content).digest('hex')===hash);
    if(!message)throw new VoiceError('VOICE_NOT_FOUND',404);
    let chunks:string[];try{chunks=speechChunks(message.content);}catch{throw new VoiceError('VOICE_TEXT_LIMIT',413);}
    if(!chunks[chunk])throw new VoiceError('VOICE_CHUNK',422);
    return {text:chunks[chunk],chunks:chunks.length,voiceId,source,avatarModel:presentation?.model};
}

// Dedicated bounded pool: queued audio must not exhaust the chat/authorization pool.
export const closeVoicePool=closeMediaPool;
export async function synthesizeSpeech(actor:Principal,chatId:string,text:string,rate:number,signal:AbortSignal,voiceId='',source='piper'){
 if(source==='omnivoice'?(!omniVoice(voiceId)&&!personalVoiceId(voiceId)):!voiceAvailable(voiceId))throw new VoiceError('VOICE_UNAVAILABLE',503);
 try{return await withMediaSlot('VOICE',signal,async childSignal=>source==='omnivoice'?runOmni(text,rate,childSignal,voiceId,personalVoiceId(voiceId)?await referenceForChat(actor,chatId,voiceId,true):undefined):runPiper(text,rate,childSignal,voiceId),{userId:actor.id,guard:()=>voiceGuard(actor,chatId,source==='omnivoice'?voiceId:undefined)});}
 catch(error){if(error instanceof MediaQueueError)throw new VoiceError(error.code,error.status);if(source==='omnivoice'){const code=signal.aborted?'VOICE_CANCELLED':error instanceof Error&&error.name==='TimeoutError'?'VOICE_TIMEOUT':error instanceof Error&&['VOICE_QUEUE_FULL','VOICE_AUDIO_LIMIT','VOICE_UNAVAILABLE'].includes(error.message)?error.message:'VOICE_FAILED';throw new VoiceError(code,signal.aborted?499:code==='VOICE_TIMEOUT'?504:code==='VOICE_QUEUE_FULL'?429:503);}throw error;}
}
export async function runPiper(text:string,rate:number,signal:AbortSignal,voiceId=''):Promise<Buffer>{
    const {python,model,speakerId}=voiceFiles(voiceId);
    return new Promise((resolve,reject)=>{
        const child=spawn(python,['scripts/tts/synthesize.py'],{stdio:['pipe','pipe','pipe'],windowsHide:true,env:{...process.env,OMP_NUM_THREADS:'2'}});
        const chunks:Buffer[]=[];let size=0,failure:Error|undefined;
        const stop=(error:Error)=>{if(failure)return;failure=error;child.stdin.destroy();if(process.platform==='win32'&&child.pid){const killer=spawn('C:\\Windows\\System32\\taskkill.exe',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});killer.on('error',()=>child.kill('SIGKILL'));}else child.kill('SIGKILL');};
        const abort=()=>stop(new VoiceError('VOICE_CANCELLED',499));
        const timer=setTimeout(()=>stop(new VoiceError('VOICE_TIMEOUT',504)),60000);
        child.stdout.on('data',(b:Buffer)=>{size+=b.length;if(size>8*1024*1024)stop(new VoiceError('VOICE_AUDIO_LIMIT',413));else chunks.push(b);});
        child.stderr.on('data',()=>{});child.stdin.on('error',()=>{});
        child.on('error',()=>{failure??=new VoiceError('VOICE_UNAVAILABLE',503);});
        child.on('close',code=>{clearTimeout(timer);signal.removeEventListener('abort',abort);child.stdin.destroy();const audio=Buffer.concat(chunks);if(failure)return reject(failure);if(code!==0||audio.length<44||audio.toString('ascii',0,4)!=='RIFF'||audio.toString('ascii',8,12)!=='WAVE')return reject(new VoiceError('VOICE_FAILED',503));resolve(audio);});
        signal.addEventListener('abort',abort,{once:true});
        // Keep pipe open; the child watches EOF to stop if its parent dies.
        child.stdin.write(JSON.stringify({model,text,rate,speakerId})+'\n');if(signal.aborted)abort();
    });
}
