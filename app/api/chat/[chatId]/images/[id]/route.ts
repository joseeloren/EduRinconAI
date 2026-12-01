import {auth} from '@/auth';
import {ownedImage} from '@/lib/vision/chat';
import {ImageError} from '@/lib/vision/image';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{chatId:string;id:string}>}){
 const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});
 try{const {chatId,id}=await params;const image=await ownedImage(session.user,chatId,id);if(new URL(request.url).searchParams.get('ocr')==='1')return Response.json({ocr:image.ocr,originalHash:image.originalHash,normalizedHash:image.normalizedHash,width:image.width,height:image.height},{headers:{'Cache-Control':'private, no-store'}});return new Response(new Uint8Array(image.bytes),{headers:{'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});}catch(e){return new Response('Imagen no disponible',{status:e instanceof ImageError?e.status:503});}
}
