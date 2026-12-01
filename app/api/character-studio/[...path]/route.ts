import {adaptKtx} from '@/lib/avatars/ktx-csp';
import {auth} from '@/auth';
import {currentAvatarActor} from '@/lib/avatars/store';
import {studioFile,studioCsp} from '@/lib/avatars/studio-files';
import {createReadStream} from 'node:fs';
import {Readable} from 'node:stream';
import fs from 'node:fs/promises';
import path from 'node:path';
export const runtime='nodejs';
const types:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.wav':'audio/wav','.mp3':'audio/mpeg','.hdr':'application/octet-stream','.vrm':'model/gltf-binary','.glb':'model/gltf-binary'};
export async function GET(request:Request,{params}:{params:Promise<{path:string[]}>}){
 const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});if(!['TEACHER','ADMIN'].includes(session.user.role)||session.user.role==='TEACHER'&&!session.user.centreId)return new Response('Forbidden',{status:403});try{await currentAvatarActor(session.user);}catch{return new Response('Forbidden',{status:403});}
 const parts=(await params).path,entry=await studioFile(parts);if(!entry)return new Response('Not found',{status:404});
 const headers:Record<string,string>={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':studioCsp,'Content-Type':types[path.extname(entry.filename)]??'application/octet-stream'};
 if(parts.at(-1)==='manifest.json'){
  const content=JSON.parse(await fs.readFile(entry.filename,'utf8'));const localize=(value:any):any=>typeof value==='string'?value.replaceAll('https://m3-org.github.io/loot-assets/','/character-studio/loot-assets/'):Array.isArray(value)?value.map(localize):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,localize(v)])):value;
  return Response.json(localize(content),{headers});
 }
 if(parts.length===2&&parts[0]==='assets'&&parts[1]==='index-Dn3Gwl1Q.js'){
  // Narrow, reproducible adaptation of the installed export bridge; no CDN build.
  const code=(await fs.readFile(entry.filename,'utf8')).replace('buffer:r,filename:e},"*")','buffer:r,filename:e},window.location.origin)');return new Response(code,{headers});
 }
 if(parts.join('/')==='ktx2/libktx.js')return new Response(adaptKtx(await fs.readFile(entry.filename,'utf8')),{headers});
 const range=request.headers.get('range');let start=0,end=entry.size-1,status=200;if(range){const match=/^bytes=(\d+)-(\d*)$/.exec(range);if(!match)return new Response(null,{status:416,headers:{...headers,'Content-Range':`bytes */${entry.size}`}});start=Number(match[1]);end=match[2]?Number(match[2]):end;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||start>=entry.size)return new Response(null,{status:416,headers:{...headers,'Content-Range':`bytes */${entry.size}`}});end=Math.min(end,entry.size-1);status=206;headers['Content-Range']=`bytes ${start}-${end}/${entry.size}`;}
 headers['Accept-Ranges']='bytes';headers['Content-Length']=String(end-start+1);return new Response(Readable.toWeb(createReadStream(entry.filename,{start,end})) as ReadableStream,{status,headers});
}
