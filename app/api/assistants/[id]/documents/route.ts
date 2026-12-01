import { auth } from '@/auth';
import { documentAccess,enqueueDocument,listDocuments } from '@/lib/ingestion/store';
import { IngestionError,FILE_MAX } from '@/lib/ingestion/input';
export const runtime='nodejs';
import { response,ingestionFailure } from '@/lib/ingestion/http';
async function form(request:Request){
 const limit=FILE_MAX+65536;if(Number(request.headers.get('content-length'))>limit)throw new IngestionError('INVALID_FILE',413);
 const reader=request.body?.getReader();if(!reader)throw new IngestionError('INVALID_FILE');const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new IngestionError('INVALID_FILE',413);}chunks.push(value);}}finally{reader.releaseLock();}
 try{return await new Request(request.url,{method:'POST',headers:{'Content-Type':request.headers.get('content-type')??''},body:Buffer.concat(chunks)}).formData();}catch{throw new IngestionError('INVALID_FILE');}
}
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const session=await auth();if(!session?.user)return response({error:'Inicia sesión.'},401);
 try{const {id}=await params;await documentAccess(session.user,id);const data=await form(request);const file=data.get('file');if(!(file instanceof File))throw new IngestionError('INVALID_FILE');const documentId=data.get('documentId');if(documentId!==null&&typeof documentId!=='string')throw new IngestionError('INVALID_FILE');
  return response(await enqueueDocument(session.user,id,{name:file.name,bytes:Buffer.from(await file.arrayBuffer()),documentId:documentId||undefined,authorized:data.get('authorized')==='true',provenance:data.get('provenance')}),202);
 }catch(error){return ingestionFailure(error);}
}
export async function GET(_r:Request,{params}:{params:Promise<{id:string}>}){const session=await auth();if(!session?.user)return response({error:'Inicia sesión.'},401);try{return response({documents:await listDocuments(session.user,(await params).id)});}catch(error){return ingestionFailure(error);}}
