import { libraryRoute,libraryBody,libraryJson } from '@/lib/pedagogy/http';
import { interventionReport,recordIntervention } from '@/lib/analytics/interventions';
export async function GET(request:Request){return libraryRoute(async actor=>{
 const params=new URL(request.url).searchParams;
 if([...params.keys()].some(key=>params.getAll(key).length!==1))return libraryJson({error:'Parámetros repetidos.'},422);
 return libraryJson(await interventionReport(actor,Object.fromEntries(params)));
});}
export async function POST(request:Request){return libraryRoute(async actor=>libraryJson(await recordIntervention(actor,await libraryBody(request))));}
