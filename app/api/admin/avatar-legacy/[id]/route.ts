import {auth} from '@/auth';
import {adoptLegacy} from '@/lib/avatars/legacy-store';
import {AvatarError} from '@/lib/avatars/validate';
import {sameOrigin} from '@/lib/http/same-origin';
import {boundedBody,BodyLimitError} from '@/lib/http/body';
import {z} from 'zod';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});if(session.user.role!=='ADMIN'||!sameOrigin(request))return new Response('Forbidden',{status:403});try{const id=z.string().uuid().parse((await params).id);return Response.json(await adoptLegacy(session.user,id,JSON.parse((await boundedBody(request,8192)).toString('utf8'))));}catch(e){return Response.json({error:e instanceof AvatarError?e.message:'Revisa el responsable, centro, licencia y permiso de uso.'},{status:e instanceof AvatarError?e.status:e instanceof BodyLimitError?413:e instanceof z.ZodError?400:422});}}
