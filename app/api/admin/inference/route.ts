import {auth} from '@/auth';
import {admissionStatus,updateAdmission} from '@/lib/inference/admission';
import {AdmissionError} from '@/lib/inference/policy';
async function handle(request:Request,write:boolean){
 const session=await auth();if(!session?.user)return Response.json({error:'Unauthorized'},{status:401});
 if(session.user.role!=='ADMIN')return Response.json({error:'Forbidden'},{status:403});
 try{let body;if(write){const text=await request.text();if(text.length>5000)return Response.json({error:'Too large'},{status:413});try{body=JSON.parse(text);}catch{return Response.json({error:'Invalid JSON'},{status:400});}}
  return Response.json(write?await updateAdmission(session.user,body):await admissionStatus(session.user),{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){return Response.json({error:e instanceof AdmissionError?e.code:'Servicio no disponible'},{status:e instanceof AdmissionError?e.status:503});}
}
export async function GET(r:Request){return handle(r,false);}
export async function POST(r:Request){return handle(r,true);}
