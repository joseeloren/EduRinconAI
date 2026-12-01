import {currentVoiceOwner,personalVoiceForBinding,ownedPersonalVoice} from './personal-store';
import {personalVoiceId,PersonalVoiceError} from './personal-config';
import {localVoice} from './catalogue';
import {omniVoice} from './omni-catalogue';
import {voiceAvailable,runPiper} from './server';
import {omniReady,runOmni} from './omni-client';
import {withMediaSlot} from '@/lib/inference/media-queue';
import {type Principal} from '@/lib/auth/access';
import {voicePreviewText} from './preview-text';
export type PreviewSelection={source:'piper'|'omnivoice';voiceId:string;rate:number;centreId:string|null};
export async function previewSpeech(actor:Principal,selection:PreviewSelection,signal:AbortSignal){
 const {source,voiceId,rate,centreId}=selection,id=personalVoiceId(voiceId);
 const guard=async()=>{
  await currentVoiceOwner(actor);
  if(actor.role!=='ADMIN'&&centreId!==actor.centreId)throw new PersonalVoiceError(403,'Centro no autorizado.');
  if(source==='omnivoice'&&id)await personalVoiceForBinding(actor,id,centreId,true);
 };
 await guard();
 const profile=source==='piper'?localVoice(voiceId):omniVoice(voiceId);
 if(!profile&&!(source==='omnivoice'&&id))throw new PersonalVoiceError(400,'Elige una voz disponible del catálogo.');
 if(source==='piper'?!voiceAvailable(voiceId):!await omniReady())throw new PersonalVoiceError(503,'El motor de voz no está preparado.');
 return withMediaSlot('VOICE',signal,async childSignal=>{
  await guard();
  if(source==='omnivoice'&&id){
   const voice=await ownedPersonalVoice(actor,id);
   return runOmni(voicePreviewText(voice.language),rate,childSignal,voiceId,{audio:voice.bytes.toString('base64'),sha256:voice.sha256,transcript:voice.transcript,language:voice.language});
  }
  return source==='omnivoice'?runOmni(voicePreviewText(profile!.language),rate,childSignal,voiceId):runPiper(voicePreviewText(profile!.language),rate,childSignal,voiceId);
 },{userId:actor.id,guard});
}
