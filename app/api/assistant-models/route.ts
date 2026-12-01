import { auth } from '@/auth';
import { modelOptions } from '@/lib/llm/providers';
export async function GET(){const session=await auth();if(!session?.user)return Response.json({error:'Inicia sesión'},{status:401});if(!['ADMIN','TEACHER'].includes(session.user.role))return Response.json({error:'Acceso denegado'},{status:403});try{return Response.json({models:modelOptions()},{headers:{'Cache-Control':'private, no-store'}});}catch{return Response.json({error:'El catálogo de modelos requiere revisión técnica.'},{status:503});}}
