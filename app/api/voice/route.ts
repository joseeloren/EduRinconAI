import {omniVoices} from '@/lib/tts/omni-catalogue';
import {omniReady} from '@/lib/tts/omni-client';
import {auth} from '@/auth';
import {z} from 'zod';
import {authorizedSpeech,synthesizeSpeech,voiceAvailable,voiceGuard,VoiceError} from '@/lib/tts/server';
import {boundedBody,BodyLimitError} from '@/lib/http/body';
import {localVoices} from '@/lib/tts/catalogue';
import {sameOrigin} from '@/lib/http/same-origin';
import {avtrReady,avtrVideo} from '@/lib/avatars/avtr1-client';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const input=z.object({chatId:z.string().uuid(),hash:z.string().regex(/^[a-f0-9]{64}$/),chunk:z.number().int().min(0).max(500),rate:z.number().min(0.75).max(1.5),video:z.literal('avtr-1').optional()}).strict();
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function GET(){
    if(!(await auth())?.user)return new Response('Unauthorized',{status:401});
    const [omniAvailable,avtrAvailable]=await Promise.all([omniReady(),avtrReady()]);
    return Response.json({avtrAvailable,providers:[{id:'browser',available:true},{id:'piper',available:voiceAvailable(),voice:'es_ES-davefx-medium',language:'es-ES',voices:localVoices.map(voice=>({...voice,available:voiceAvailable(voice.id)}))},{id:'omnivoice',available:omniAvailable,voices:omniVoices}]},{headers});
}
export async function POST(request:Request){
    const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});
    if(!sameOrigin(request))return new Response('Forbidden',{status:403});
    try{
        const body=input.parse(JSON.parse((await boundedBody(request,2048)).toString('utf8')));
        const speech=await authorizedSpeech(session.user,body.chatId,body.hash,body.chunk);
        if(body.video&&speech.avatarModel!=='avtr-1')throw new VoiceError('AVATAR_VIDEO_UNAVAILABLE',422);
        const audio=await synthesizeSpeech(session.user,body.chatId,speech.text,body.rate,request.signal,speech.voiceId,speech.source);
        const video=body.video?await avtrVideo(audio,request.signal):null;
        if(request.signal.aborted)return new Response(null,{status:499,headers});
        if(body.video)await voiceGuard(session.user,body.chatId,speech.voiceId);
        return new Response(new Uint8Array(video??audio),{headers:{...headers,'Content-Type':video?'video/mp4':'audio/wav','X-Voice-Chunks':String(speech.chunks),'Content-Security-Policy':"default-src 'none'; sandbox"}});
    }catch(error){const status=error instanceof VoiceError?error.status:error instanceof BodyLimitError?413:request.signal.aborted?499:error instanceof z.ZodError||error instanceof SyntaxError?400:503;return Response.json({error:error instanceof VoiceError?error.code:'VOICE_FAILED'},{status,headers:{...headers,...(status===429?{'Retry-After':'2'}:{})}});}
}
