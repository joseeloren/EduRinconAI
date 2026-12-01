import {libraryRoute,libraryBody,libraryJson} from '@/lib/pedagogy/http';
import {thresholdReport,changeThresholds} from '@/lib/analytics/thresholds';
export async function GET(request:Request){return libraryRoute(async actor=>{const p=new URL(request.url).searchParams;if([...p.keys()].some(k=>p.getAll(k).length!==1))return libraryJson({error:'Parámetros repetidos.'},422);return libraryJson(await thresholdReport(actor,Object.fromEntries(p)));});}
export async function POST(request:Request){return libraryRoute(async actor=>libraryJson(await changeThresholds(actor,await libraryBody(request))));}
