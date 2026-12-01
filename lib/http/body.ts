export class BodyLimitError extends Error{constructor(){super('REQUEST_TOO_LARGE');}}
export async function boundedBody(request:Pick<Request,'headers'|'body'>,limit:number){
 if(Number(request.headers.get('content-length'))>limit)throw new BodyLimitError();
 const reader=request.body?.getReader();if(!reader)return Buffer.alloc(0);
 const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new BodyLimitError();}chunks.push(value);}}finally{reader.releaseLock();}
 return Buffer.concat(chunks,size);
}
