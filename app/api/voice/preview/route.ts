import {auth} from '@/auth';
import {sameOrigin} from '@/lib/http/same-origin';
import {boundedBody,BodyLimitError} from '@/lib/http/body';
import {currentVoiceOwner} from '@/lib/tts/personal-store';
import {PersonalVoiceError} from '@/lib/tts/personal-config';
import {previewSpeech} from '@/lib/tts/preview-server';
import {MediaQueueError} from '@/lib/inference/media-queue';
import {VoiceError} from '@/lib/tts/server';
import {z} from 'zod';
export const runtime='nodejs';export const dynamic='force-dynamic';
const input=z.object({source:z.enum(['piper','omnivoice']),voiceId:z.string().max(150),rate:z.number().min(.75).max(1.5),centreId:z.string().uuid().nullable()}).strict();
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function POST(request:Request){
 const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});
 if(!sameOrigin(request))return new Response('Forbidden',{status:403});
 try{
  await currentVoiceOwner(session.user);
  const selection=input.parse(JSON.parse((await boundedBody(request,2048)).toString('utf8')));
  const audio=await previewSpeech(session.user,selection,request.signal);
  return new Response(new Uint8Array(audio),{headers:{...headers,'Content-Type':'audio/wav','Content-Security-Policy':"default-src 'none'; sandbox"}});
 }catch(error){const status=error instanceof PersonalVoiceError||error instanceof MediaQueueError||error instanceof VoiceError?error.status:request.signal.aborted?499:error instanceof BodyLimitError?413:error instanceof z.ZodError||error instanceof SyntaxError?400:503;
  return Response.json({error:status===429?'Hay otra reproducción en curso o la cola está llena.':error instanceof PersonalVoiceError?error.message:'No se pudo preparar la prueba de voz. Inténtalo de nuevo.'},{status,headers});
 }
}
