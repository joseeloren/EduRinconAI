import { auth } from '@/auth';
import { analyticsReport,publishAnalytics,withdrawAnalytics,exportReport,AnalyticsError } from '@/lib/analytics/service';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
export async function GET(request:Request){
 const session=await auth();if(!session?.user)return Response.json({error:'Unauthorized'},{status:401,headers});
 try{const params=new URL(request.url).searchParams,download=params.get('download');params.delete('download');
  if(download!==null&&download!=='json')throw new AnalyticsError('Invalid download / Descarga no válida');
  if([...new Set(params.keys())].some(key=>params.getAll(key).length>1))throw new AnalyticsError('Repeated filters / Filtros repetidos');
  const report=await analyticsReport(session.user,Object.fromEntries(params));
  return Response.json(download?exportReport(report):report,{headers:{...headers,...(download?{'Content-Disposition':'attachment; filename="mentoria-fp-indicadores.json"'}:{})}});
 }catch(e){return failure(e);}
}
export async function POST(request:Request){
 const session=await auth();if(!session?.user)return Response.json({error:'Unauthorized'},{status:401,headers});
 if(session.user.role!=='ADMIN')return Response.json({error:'Forbidden'},{status:403,headers});
 try{const text=await request.text();if(text.length>10000)throw new AnalyticsError('Too large / Demasiado grande',413);let body;try{body=JSON.parse(text);}catch{throw new AnalyticsError('Invalid JSON');}
  return Response.json(body.action==='withdraw'?await withdrawAnalytics(session.user,body):await publishAnalytics(session.user,body),{headers});
 }catch(e){return failure(e);}
}
function failure(e:unknown){return Response.json({error:e instanceof AnalyticsError?e.message:'Report unavailable / Informe no disponible'},{status:e instanceof AnalyticsError?e.status:503,headers});}
