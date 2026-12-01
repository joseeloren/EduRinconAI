import {boundedBody} from '@/lib/http/body';

function service(){
    const endpoint=process.env.AVTR1_URL;
    const key=process.env.AVTR1_API_KEY;
    if(process.env.AVTR1_ENABLED!=='1'||!endpoint||!key||key.length<32)return null;
    try{
        const url=new URL(endpoint);
        if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)return null;
        return {url:url.origin,key};
    }catch{return null;}
}

async function request(path:string,timeout:number,signal?:AbortSignal,audio?:Buffer){
    const config=service();
    if(!config)return null;
    const deadline=AbortSignal.timeout(timeout);
    return fetch(config.url+path,{
        method:audio?'POST':'GET',
        headers:{Authorization:'Bearer '+config.key,...audio?{'Content-Type':'audio/wav'}:{}},
        body:audio?new Uint8Array(audio):undefined,
        signal:signal?AbortSignal.any([signal,deadline]):deadline,
        cache:'no-store',
        redirect:'error',
    });
}

export async function avtrReady(){
    try{
        const response=await request('/health',1200);
        return response?.ok===true&&(await response.json()).engine==='avtr-1';
    }catch{return false;}
}

async function media(path:string,contentType:string,limit:number,timeout:number,signal:AbortSignal,audio?:Buffer){
    try{
        const response=await request(path,timeout,signal,audio);
        if(!response)return null;
        if(!response.ok||response.headers.get('Content-Type')!==contentType){
            await response.body?.cancel();
            return null;
        }
        return await boundedBody(response,limit);
    }catch{return null;}
}

export async function avtrVideo(audio:Buffer,signal:AbortSignal){
    const video=await media('/render','video/mp4',16*1024*1024,75000,signal,audio);
    return video&&video.toString('ascii',4,8)==='ftyp'?video:null;
}

export async function avtrPortrait(signal:AbortSignal){
    const portrait=await media('/portrait','image/png',4*1024*1024,2000,signal);
    return portrait?.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?portrait:null;
}

export async function avtrIdle(signal:AbortSignal){
    const video=await media('/idle','video/mp4',16*1024*1024,5000,signal);
    return video&&video.toString('ascii',4,8)==='ftyp'?video:null;
}
