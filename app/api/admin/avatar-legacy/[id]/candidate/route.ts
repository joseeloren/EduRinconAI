import {auth} from '@/auth';
import {legacyCandidateDownload} from '@/lib/avatars/legacy-store';
import {AvatarError} from '@/lib/avatars/validate';
import {z} from 'zod';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});
 try{
  const id=z.string().uuid().parse((await params).id),revision=z.string().uuid().optional().parse(new URL(request.url).searchParams.get('revision')??undefined),row=await legacyCandidateDownload(session.user,id,revision);
  return new Response(new Uint8Array(row.candidate),{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="revisado-'+row.sourceName+'"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
 }catch(e){return new Response('Copia no disponible',{status:e instanceof AvatarError?e.status:404});}
}
