import { auth } from '@/auth';
import { readFeedback, changeFeedback, observe, LearningError } from '@/lib/learning/service';
const headers={'Cache-Control':'private, no-store'};
async function handle(request:Request,params:Promise<{chatId:string}>,write:boolean){
    const session=await auth();if(!session?.user)return Response.json({error:'Unauthorized'},{status:401,headers});
    try{
        const {chatId}=await params;
        if(!write)return Response.json(await readFeedback(session.user,chatId),{headers});
        if(Number(request.headers.get('content-length')??0)>8192)return Response.json({error:'Too large / Demasiado grande'},{status:413,headers});
        const text=await request.text();if(text.length>8192)return Response.json({error:'Too large / Demasiado grande'},{status:413,headers});
        let body;try{body=JSON.parse(text);}catch{return Response.json({error:'Invalid JSON'},{status:400,headers});}
        const result=request.method==='PATCH'?await observe(session.user,chatId,body):await changeFeedback(session.user,chatId,body);
        return Response.json(result,{headers});
    }catch(e){return Response.json({error:e instanceof LearningError?e.message:'Could not save / No se pudo guardar'},{status:e instanceof LearningError?e.status:503,headers});}
}
export async function GET(r:Request,{params}:{params:Promise<{chatId:string}>}){return handle(r,params,false);}
export async function POST(r:Request,{params}:{params:Promise<{chatId:string}>}){return handle(r,params,true);}
export async function PATCH(r:Request,{params}:{params:Promise<{chatId:string}>}){return handle(r,params,true);}
