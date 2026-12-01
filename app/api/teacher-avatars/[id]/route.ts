import {auth} from '@/auth';
import {db} from '@/db';
import {avatarAssets} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {currentAvatarActor} from '@/lib/avatars/store';
import {validId} from '@/lib/auth/access';
import {sameOrigin} from '@/lib/http/same-origin';
import {boundedBody} from '@/lib/http/body';
import {z} from 'zod';
async function change(request:Request,params:Promise<{id:string}>,retired=false){
 const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});if(!sameOrigin(request))return new Response('Forbidden',{status:403});
 try{await currentAvatarActor(session.user);if(!['ADMIN','TEACHER'].includes(session.user.role))return new Response('Forbidden',{status:403});const {id}=await params;if(!validId(id))return new Response('Not found',{status:404});const body=retired?{retired:true}:z.object({name:z.string().trim().min(1).max(160)}).strict().parse(JSON.parse((await boundedBody(request,1024)).toString('utf8')));
 const [row]=await db.update(avatarAssets).set(body).where(and(eq(avatarAssets.id,id),eq(avatarAssets.ownerId,session.user.id),session.user.role==='ADMIN'?undefined:eq(avatarAssets.centreId,session.user.centreId!))).returning({id:avatarAssets.id,name:avatarAssets.name,retired:avatarAssets.retired});return row?Response.json(row):new Response('Not found',{status:404});
 }catch{return new Response('No se pudo actualizar el modelo.',{status:400});}
}
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){return change(request,params);}
export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){return change(request,params,true);}
