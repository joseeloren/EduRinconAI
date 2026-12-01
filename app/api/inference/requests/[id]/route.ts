import {auth} from '@/auth';
import {ownRequest} from '@/lib/inference/admission';
import {AdmissionError} from '@/lib/inference/policy';
const headers={'Cache-Control':'private, no-store'};
async function handle(params:Promise<{id:string}>,cancel:boolean,poll=false){
 const session=await auth();if(!session?.user)return Response.json({error:'Unauthorized'},{status:401});
 try{return Response.json(await ownRequest(session.user,(await params).id,cancel),{headers});}catch(e){
  // Polling can reach the server before the chat request commits its reservation.
  // Return the same result for a missing reservation and one belonging to another user.
  if(poll&&e instanceof AdmissionError&&e.code==='NOT_FOUND')return new Response(null,{status:204,headers});
  return Response.json({error:'Solicitud no disponible'},{status:e instanceof AdmissionError?e.status:503,headers});
 }
}
export async function GET(r:Request,{params}:{params:Promise<{id:string}>}){return handle(params,false,new URL(r.url).searchParams.get('poll')==='1');}
export async function DELETE(_r:Request,{params}:{params:Promise<{id:string}>}){return handle(params,true);}
