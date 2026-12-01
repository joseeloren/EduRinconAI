import {auth} from '@/auth';
import {readAvatar} from '@/lib/avatars/store';
import {AvatarError} from '@/lib/avatars/validate';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});
 try{const {id}=await params,q=new URL(request.url).searchParams;const row=await readAvatar(session.user,id,{assistantId:q.get('assistantId')??undefined,versionId:q.get('versionId')??undefined,chatId:q.get('chatId')??undefined,metadata:q.get('metadata')==='1'});if(q.get('metadata')==='1'){const metadata=row.metadata as {format?:string};return Response.json({name:row.name,license:row.license,format:metadata.format,...(session.user.role!=='STUDENT'?{provenance:row.provenance,sha256:row.sha256,metadata:row.metadata}: {})},{headers:{'Cache-Control':'private, no-store'}});}return new Response(new Uint8Array(row.bytes),{headers:{'Content-Type':'model/gltf-binary','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});}catch(e){return new Response('Modelo no disponible',{status:e instanceof AvatarError?e.status:503});}
}
