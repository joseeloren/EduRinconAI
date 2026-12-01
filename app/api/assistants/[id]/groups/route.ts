import {auth} from '@/auth';
import {assignmentGroups} from '@/lib/assistants/group-assignments';
import {changeCurriculum,CurriculumError} from '@/lib/curriculum/manage';
import {validId} from '@/lib/auth/access';
import {boundedBody,BodyLimitError} from '@/lib/http/body';
import {z} from 'zod';
type Context={params:Promise<{id:string}>};
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
function failure(e:unknown){return response({error:e instanceof CurriculumError?e.message:'No se pudo completar la operación.'},e instanceof CurriculumError?e.status:e instanceof BodyLimitError?413:e instanceof z.ZodError||e instanceof SyntaxError?400:503);}
export async function GET(_request:Request,{params}:Context){
 const session=await auth();if(!session?.user)return response({error:'Inicia sesión.'},401);
 const {id}=await params;if(!validId(id))return response({error:'Identificador inválido.'},400);
 try{return response(await assignmentGroups(session.user,id));}catch(e){return failure(e);}
}
async function change(request:Request,{params}:Context,remove:boolean){
 const session=await auth();if(!session?.user)return response({error:'Inicia sesión.'},401);
 const {id}=await params;if(!validId(id))return response({error:'Identificador inválido.'},400);
 try{
  const {groupId}=z.object({groupId:z.string().uuid()}).strict().parse(JSON.parse((await boundedBody(request,1024)).toString('utf8')));
  return response(await changeCurriculum(session.user,{kind:'assistant',id:groupId,assistantId:id,remove}));
 }catch(e){return failure(e);}
}
export const POST=(request:Request,context:Context)=>change(request,context,false);
export const DELETE=(request:Request,context:Context)=>change(request,context,true);
