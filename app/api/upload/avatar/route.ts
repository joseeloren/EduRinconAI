import {auth} from '@/auth';
import {uploadAvatar} from '@/lib/avatars/store';
import {AvatarError} from '@/lib/avatars/validate';
import {boundedBody,BodyLimitError} from '@/lib/http/body';
import {sameOrigin} from '@/lib/http/same-origin';
import {z} from 'zod';
import {MAX_AVATAR_UPLOAD_BYTES} from '@/lib/avatars/limits';
export const runtime='nodejs';
export async function POST(request:Request){
 const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});if(!['ADMIN','TEACHER'].includes(session.user.role)||session.user.role==='TEACHER'&&!session.user.centreId)return new Response('Forbidden',{status:403});if(!sameOrigin(request))return new Response('Forbidden',{status:403});
 try{const bytes=await boundedBody(request,MAX_AVATAR_UPLOAD_BYTES);const form=await new Request(request.url,{method:'POST',headers:{'Content-Type':request.headers.get('content-type')??''},body:new Uint8Array(bytes)}).formData();const file=form.get('file');if(!(file instanceof File))throw new AvatarError(400,'Selecciona un archivo.');
 const result=await uploadAvatar(session.user,file,{name:form.get('name'),provenance:form.get('provenance'),license:form.get('license'),confirmed:form.get('confirmed'),centreId:form.get('centreId')||null,importSource:form.get('importSource')??'generic'});return Response.json(result,{status:201,headers:{'Cache-Control':'private, no-store'}});
 }catch(e){return Response.json({error:e instanceof AvatarError?e.message:e instanceof BodyLimitError?'La carga supera el máximo de 50 MiB para VRM (GLB admite 10 MiB).':'Revisa el archivo, la procedencia y su licencia.'},{status:e instanceof AvatarError?e.status:e instanceof BodyLimitError?413:e instanceof z.ZodError?400:422});}
}
