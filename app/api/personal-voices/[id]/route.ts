import {auth} from '@/auth';
import {sameOrigin} from '@/lib/http/same-origin';
import {ownedPersonalVoice,retirePersonalVoice} from '@/lib/tts/personal-store';
import {PersonalVoiceError} from '@/lib/tts/personal-config';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
function failure(e:unknown){return Response.json({error:e instanceof PersonalVoiceError?e.message:'No se pudo acceder a la voz.'},{status:e instanceof PersonalVoiceError?e.status:503,headers});}
export async function GET(_request:Request,{params}:Context){const s=await auth();if(!s?.user)return new Response('Unauthorized',{status:401});try{const row=await ownedPersonalVoice(s.user,(await params).id);return new Response(new Uint8Array(row.bytes),{headers:{...headers,'Content-Type':'audio/wav','Content-Disposition':'inline; filename="reference.wav"','Content-Security-Policy':"default-src 'none'; sandbox"}});}catch(e){return failure(e);}}
export async function DELETE(request:Request,{params}:Context){const s=await auth();if(!s?.user)return new Response('Unauthorized',{status:401});if(!sameOrigin(request))return new Response('Forbidden',{status:403});try{await retirePersonalVoice(s.user,(await params).id);return Response.json({retired:true},{headers});}catch(e){return failure(e);}}
