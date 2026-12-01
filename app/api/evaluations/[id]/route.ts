import {libraryRoute,libraryBody,libraryJson,libraryId} from '@/lib/pedagogy/http';
import {evaluationDetail,evaluationResults,evaluationSources,exportEvaluation,actOnEvaluation} from '@/lib/evaluation/store';
import {LibraryError} from '@/lib/pedagogy/config';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){return libraryRoute(async a=>{
 const id=libraryId((await params).id),p=new URL(request.url).searchParams;
 if([...p.keys()].some(k=>!['version','sources','download','before'].includes(k)||p.getAll(k).length!==1))throw new LibraryError(422,'Parámetros no válidos.');
 const v=p.get('version');if(v){libraryId(v);if(p.has('before')||p.has('sources')&&p.has('download'))throw new LibraryError(422,'Elige una única consulta.');
  if(p.has('download')){if(p.get('download')!=='json')throw new LibraryError(422,'Formato no válido.');return Response.json(await exportEvaluation(a,id,v),{headers:{'Cache-Control':'private, no-store','Content-Disposition':'attachment; filename="mentoria-fp-evaluacion-sintetica.json"','X-Content-Type-Options':'nosniff'}});}
  if(p.has('sources')&&p.get('sources')!=='1')throw new LibraryError(422,'Consulta no válida.');return libraryJson(p.has('sources')?await evaluationSources(a,id,v):await evaluationResults(a,id,v));
 }
 if(p.has('sources')||p.has('download'))throw new LibraryError(422,'Selecciona una versión.');
 const before=p.get('before');if(before!==null&&!/^[1-9]\d{0,8}$/.test(before))throw new LibraryError(422,'Página no válida.');return libraryJson(await evaluationDetail(a,id,before?Number(before):undefined));
});}
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){return libraryRoute(async a=>libraryJson(await actOnEvaluation(a,libraryId((await params).id),await libraryBody(request))));}
