import {passwordChangeSession} from '@/auth';
import {changeOwnPassword,changePasswordInput,PasswordChangeError} from '@/lib/auth/change-password';

const headers={'Cache-Control':'no-store'};
export async function POST(request:Request){
 const session=await passwordChangeSession();
 if(!session?.user)return Response.json({error:'Inicia sesión de nuevo.'},{status:401,headers});
 let origin:URL;
 try{origin=new URL(request.headers.get('origin')??'');}catch{return Response.json({error:'Origen no permitido.'},{status:403,headers});}
 if(origin.host!==request.headers.get('host'))return Response.json({error:'Origen no permitido.'},{status:403,headers});
 const body=await request.text();
 if(body.length>2048)return Response.json({error:'Solicitud demasiado grande.'},{status:413,headers});
 let input;try{input=changePasswordInput.safeParse(JSON.parse(body));}catch{return Response.json({error:'Solicitud inválida.'},{status:400,headers});}
 if(!input.success)return Response.json({error:'Usa una contraseña distinta de entre 8 caracteres y 72 bytes.'},{status:400,headers});
 try{
  await changeOwnPassword(session.user.id,input.data);
  return Response.json({success:true},{headers});
 }catch(error){
  if(error instanceof PasswordChangeError)return Response.json({error:error.message},{status:error.status,headers});
  return Response.json({error:'No se pudo cambiar la contraseña. Inténtalo más tarde.'},{status:503,headers});
 }
}
