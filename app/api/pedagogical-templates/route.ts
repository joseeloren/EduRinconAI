import {libraryRoute,libraryJson,libraryBody} from '@/lib/pedagogy/http';import {listTemplates,newTemplate} from '@/lib/pedagogy/store';
export const runtime='nodejs';
export function GET(){return libraryRoute(async a=>libraryJson(await listTemplates(a)));}
export function POST(request:Request){return libraryRoute(async a=>libraryJson(await newTemplate(a,await libraryBody(request)),201));}
