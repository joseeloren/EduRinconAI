import { auth } from '@/auth';
import { analyticsControls,changeExclusion,AnalyticsError } from '@/lib/analytics/service';
const headers={'Cache-Control':'private, no-store'};
async function handle(request:Request,write:boolean){
 const session=await auth();if(!session?.user)return Response.json({error:'Unauthorized'},{status:401,headers});
 if(session.user.role!=='ADMIN')return Response.json({error:'Forbidden'},{status:403,headers});
 try{let data;if(write){const text=await request.text();if(text.length>1000)throw new AnalyticsError('Too large',413);try{data=JSON.parse(text);}catch{throw new AnalyticsError('Invalid JSON');}}
  return Response.json(write?await changeExclusion(session.user,data):await analyticsControls(session.user),{headers});
 }catch(e){return Response.json({error:e instanceof AnalyticsError?e.message:'Unavailable / No disponible'},{status:e instanceof AnalyticsError?e.status:503,headers});}
}
export async function GET(r:Request){return handle(r,false);}
export async function POST(r:Request){return handle(r,true);}
