import { auth } from '@/auth';
import { versionHistory,lifecycle } from '@/lib/assistants/versions';
import { AssistantError } from '@/lib/assistants/manage';
type Context={params:Promise<{id:string}>};
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
function failure(e:unknown){return response({error:e instanceof AssistantError?e.message:'No se pudo completar la operación de versiones.'},e instanceof AssistantError?e.status:503);}
export async function GET(_r:Request,{params}:Context){const session=await auth();if(!session?.user)return response({error:'Inicia sesión'},401);try{return response(await versionHistory(session.user,(await params).id));}catch(e){return failure(e);}}
export async function POST(r:Request,{params}:Context){const session=await auth();if(!session?.user)return response({error:'Inicia sesión'},401);try{const text=await r.text();if(Buffer.byteLength(text)>8192)return response({error:'Petición demasiado grande'},413);let body;try{body=JSON.parse(text);}catch{return response({error:'JSON inválido'},400);}return response(await lifecycle(session.user,(await params).id,body));}catch(e){return failure(e);}}
