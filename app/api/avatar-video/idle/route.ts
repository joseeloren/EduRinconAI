import {auth} from '@/auth';
import {avtrIdle} from '@/lib/avatars/avtr1-client';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request:Request){
    if(!(await auth())?.user)return new Response(null,{status:401});
    const video=await avtrIdle(request.signal);
    if(!video)return new Response(null,{status:503});
    const size=video.byteLength;
    const headers={
        'Content-Type':'video/mp4',
        'Accept-Ranges':'bytes',
        'Cache-Control':'private, max-age=300',
        'X-Content-Type-Options':'nosniff',
    };
    const range=request.headers.get('Range');
    const match=range?.match(/^bytes=(\d+)-(\d*)$/);
    if(match){
        const start=Number(match[1]);
        const end=Math.min(match[2]?Number(match[2]):size-1,size-1);
        if(start>end)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
        return new Response(new Uint8Array(video.subarray(start,end+1)),{status:206,headers:{
            ...headers,'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':String(end-start+1),
        }});
    }
    return new Response(new Uint8Array(video),{headers:{...headers,'Content-Length':String(size)}});
}
