import { auth } from '@/auth';
import { curriculumOverview, groupDetail, changeCurriculum, CurriculumError } from '@/lib/curriculum/manage';
import { validId } from '@/lib/auth/access';
export const runtime='nodejs';
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
function failure(error:unknown){
    if(error instanceof CurriculumError)return response({error:error.message},error.status);
    const code=(error as {code?:string;cause?:{code?:string}})?.cause?.code??(error as {code?:string})?.code;
    return code==='23505'?response({error:'Ya existe ese nombre en el catálogo seleccionado.'},409):response({error:'No se pudo completar la operación. Revisa la conexión y las migraciones.'},503);
}
export async function GET(request:Request){
    const session=await auth();
    if(!session?.user)return response({error:'Inicia sesión.'},401);
    if(!['ADMIN','TEACHER'].includes(session.user.role))return response({error:'Acceso denegado.'},403);
    try{
        const id=new URL(request.url).searchParams.get('groupId');
        if(id&&!validId(id))return response({error:'Grupo inválido.'},400);
        return response(id?await groupDetail(session.user,id):await curriculumOverview(session.user));
    }catch(error){return failure(error);}
}
export async function POST(request:Request){
    const session=await auth();
    if(!session?.user)return response({error:'Inicia sesión.'},401);
    if(!['ADMIN','TEACHER'].includes(session.user.role))return response({error:'Acceso denegado.'},403);
    try{
        const reader=request.body?.getReader();if(!reader)return response({error:'Faltan los datos.'},400);
        let text='';let size=0;const decoder=new TextDecoder('utf-8',{fatal:true});
        try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return response({error:'Petición demasiado grande.'},413);}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}
        let input;try{input=JSON.parse(text);}catch{return response({error:'JSON inválido.'},400);}
        return response({result:await changeCurriculum(session.user,input)});
    }catch(error){return failure(error);}
}
