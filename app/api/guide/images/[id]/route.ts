import {auth} from '@/auth';
import {canReadGuide,guideImage} from '@/lib/guide/content';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const session=await auth();
 if(!session?.user)return new Response('No autenticado',{status:401,headers});
 if(!canReadGuide(session.user.role))return new Response('No autorizado',{status:403,headers});
 try{const image=guideImage(session.user.role,(await params).id);if(!image)return new Response('Captura no disponible',{status:404,headers});
 return new Response(new Uint8Array(image.bytes),{headers:{...headers,'Content-Type':'image/jpeg'}});
 }catch{return new Response('Captura no disponible',{status:503,headers});}
}
