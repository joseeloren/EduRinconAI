import { auth } from '@/auth';
import { feedbackSummary,LearningError } from '@/lib/learning/service';
export async function GET(_r:Request,{params}:{params:Promise<{id:string}>}){
    const session=await auth();if(!session?.user)return Response.json({error:'Unauthorized'},{status:401});
    try{return Response.json(await feedbackSummary(session.user,(await params).id),{headers:{'Cache-Control':'private, no-store'}});}
    catch(e){return Response.json({error:e instanceof LearningError?e.message:'Unavailable / No disponible'},{status:e instanceof LearningError?e.status:503});}
}
