import {libraryRoute,libraryBody,libraryJson} from '@/lib/pedagogy/http';
import {evaluationCatalogue,createEvaluation} from '@/lib/evaluation/store';
export async function GET(){return libraryRoute(async a=>libraryJson(await evaluationCatalogue(a)));}
export async function POST(request:Request){return libraryRoute(async a=>libraryJson(await createEvaluation(a,await libraryBody(request)),201));}
