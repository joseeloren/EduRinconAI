import {auth} from '@/auth';
import {sameOrigin} from '@/lib/http/same-origin';
import {boundedBody,BodyLimitError} from '@/lib/http/body';
import {currentVoiceOwner,listPersonalVoices,savePersonalVoice} from '@/lib/tts/personal-store';
import {PersonalVoiceError} from '@/lib/tts/personal-config';
import {z} from 'zod';
export const runtime='nodejs';export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
function failure(e:unknown){return Response.json({error:e instanceof PersonalVoiceError?e.message:'Revisa el audio, nombre, transcripción y autorización.'},{status:e instanceof PersonalVoiceError?e.status:e instanceof BodyLimitError?413:e instanceof z.ZodError?400:503,headers});}
export async function GET(request:Request){const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});try{return Response.json(await listPersonalVoices(session.user,new URL(request.url).searchParams.get('centreId')),{headers});}catch(e){return failure(e);}}
export async function POST(request:Request){const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});if(!sameOrigin(request))return new Response('Forbidden',{status:403});try{
 await currentVoiceOwner(session.user);
 const contentType=request.headers.get('content-type')??'';if(!contentType.startsWith('multipart/form-data;'))return new Response('Multipart required',{status:400});
 const bytes=await boundedBody(request,10*1024*1024+16384);const form=await new Request(request.url,{method:'POST',headers:{'Content-Type':contentType},body:new Uint8Array(bytes)}).formData();
 const file=form.get('file');if(!(file instanceof File))return new Response('Audio required',{status:400});
 if([...form.keys()].some(k=>!['file','name','language','transcript','centreId','confirmed'].includes(k)||form.getAll(k).length!==1))return new Response('Invalid fields',{status:400});
 return Response.json(await savePersonalVoice(session.user,Buffer.from(await file.arrayBuffer()),{name:form.get('name'),language:form.get('language'),transcript:form.get('transcript'),centreId:form.get('centreId')||null,confirmed:form.get('confirmed')},request.signal),{headers});
 }catch(e){return failure(e);}}
