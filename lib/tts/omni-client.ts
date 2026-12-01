import {personalVoiceId,type VoiceReference} from './personal-config';
import {omniVoice} from './omni-catalogue';
// The endpoint is installation configuration, never an assistant/client URL.
export function omniConfiguration(){
 const endpoint=process.env.OMNIVOICE_URL,key=process.env.OMNIVOICE_API_KEY;
 if(process.env.OMNIVOICE_ENABLED!=='1'||!endpoint||!key||key.length<32)return null;
 try{const url=new URL(endpoint);if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.username||url.password||url.search||url.hash||url.pathname!=='/')return null;return {url:url.origin,key};}catch{return null;}
}
export async function omniReady(){
 const config=omniConfiguration();if(!config)return false;
 try{const response=await fetch(config.url+'/health',{headers:{Authorization:'Bearer '+config.key},signal:AbortSignal.timeout(1500),cache:'no-store',redirect:'error'});if(!response.ok)return false;const body=await response.json();return body.ready===true&&body.engine==='omnivoice';}catch{return false;}
}
export async function runOmni(text:string,rate:number,signal:AbortSignal,voiceId:string,reference?:VoiceReference):Promise<Buffer>{
 const config=omniConfiguration();if(!config||(!omniVoice(voiceId)&&!(personalVoiceId(voiceId)&&reference))||Boolean(personalVoiceId(voiceId))!==Boolean(reference))throw Error('VOICE_UNAVAILABLE');
 const response=await fetch(config.url+'/speech',{method:'POST',headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json'},body:JSON.stringify({text,rate,voiceId,...reference?{reference}:{}}),signal:AbortSignal.any([signal,AbortSignal.timeout(120000)]),redirect:'error',cache:'no-store'});
 if(!response.ok||response.headers.get('content-type')!=='audio/wav'){await response.body?.cancel();if(response.status===504)throw new DOMException('VOICE_TIMEOUT','TimeoutError');throw Error(response.status===429?'VOICE_QUEUE_FULL':'VOICE_FAILED');}
 if(!response.body)throw Error('VOICE_FAILED');
 const reader=response.body.getReader(),chunks:Buffer[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8*1024*1024){await reader.cancel();throw Error('VOICE_AUDIO_LIMIT');}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const audio=Buffer.concat(chunks);if(audio.length<44||audio.toString('ascii',0,4)!=='RIFF'||audio.toString('ascii',8,12)!=='WAVE')throw Error('VOICE_FAILED');return audio;
}
