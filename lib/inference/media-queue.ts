import postgres from 'postgres';

type Kind='OCR'|'VOICE';
export class MediaQueueError extends Error {
    constructor(public code:string,public status:number){super(code);}
}
function integer(value:string|undefined,fallback:number,min:number,max:number){
    const n=Number(value);return value!==undefined&&Number.isInteger(n)&&n>=min&&n<=max?n:fallback;
}
export function mediaQueueConfig(kind:Kind){
    const prefix=kind==='VOICE'?'TTS':'OCR';
    return {
        workers:integer(process.env[prefix+'_CONCURRENCY'],1,1,8),
        capacity:integer(process.env[prefix+'_QUEUE_LIMIT'],32,1,64),
        waitMs:integer(process.env[prefix+'_QUEUE_WAIT_MS'],120000,1000,300000),
    };
}
let pool:ReturnType<typeof postgres>|undefined;
function queuePool(){return pool??=postgres(process.env.DATABASE_URL!,{max:36,connect_timeout:5,idle_timeout:5,onnotice:()=>{}});}
export async function closeMediaPool(){if(pool){await pool.end({timeout:2});pool=undefined;}}

// A late reservation must be returned even when the HTTP request has already ended.
export function reserveBefore<T extends {release:()=>unknown}>(reserve:()=>Promise<T>,signal:AbortSignal,waitMs:number,kind:Kind):Promise<T>{
    return new Promise((resolve,reject)=>{
        let ended=false;
        const finish=(error:Error)=>{if(ended)return;ended=true;clearTimeout(timer);signal.removeEventListener('abort',abort);reject(error);};
        const abort=()=>finish(new MediaQueueError(kind+'_CANCELLED',499));
        const timer=setTimeout(()=>finish(new MediaQueueError(kind+'_WAIT_TIMEOUT',504)),Math.max(0,waitMs));
        signal.addEventListener('abort',abort,{once:true});
        if(signal.aborted){abort();return;}
        Promise.resolve().then(reserve).then(connection=>{if(ended){connection.release();return;}ended=true;clearTimeout(timer);signal.removeEventListener('abort',abort);resolve(connection);},()=>finish(new MediaQueueError(kind+'_UNAVAILABLE',503)));
    });
}

/** Bounded, cross-process queue. No text or audio is stored; SQL sessions own the leases. */
export async function withMediaSlot<T>(kind:Kind,signal:AbortSignal,run:(signal:AbortSignal)=>Promise<T>,options:{userId?:string;guard?:()=>Promise<unknown>}={}):Promise<T>{
    const config=mediaQueueConfig(kind),deadline=Date.now()+config.waitMs;
    const connection=await reserveBefore(()=>queuePool().reserve(),signal,config.waitMs,kind);
    const namespace=kind==='OCR'?701128:701129;
    let slot=-1,worker=-1,userLocked=false;
    const workerKey=(index:number)=>kind==='OCR'?[5072,701128+index]:[701129,100+index];
    const guard=async()=>{if(signal.aborted)throw new MediaQueueError(kind+'_CANCELLED',499);await options.guard?.();await connection`SELECT 1`;};
    try{
        await guard();
        if(options.userId){const [row]=await connection`SELECT pg_try_advisory_lock(hashtextextended(${options.userId},${namespace})) AS locked`;userLocked=row.locked;if(!userLocked)throw new MediaQueueError(kind+'_USER_BUSY',429);}
        for(let i=0;i<config.capacity;i++){const [row]=await connection`SELECT pg_try_advisory_lock(${namespace},${i}) AS locked`;if(row.locked){slot=i;break;}}
        if(slot<0)throw new MediaQueueError(kind+'_QUEUE_FULL',429);
        await guard();if(Date.now()>=deadline)throw new MediaQueueError(kind+'_WAIT_TIMEOUT',504);
        // Fixed lanes use PostgreSQL's blocking lock wait queue. Polling try-locks
        // let newly arriving jobs repeatedly overtake older waiting students.
        worker=slot%config.workers;
        const [a,b]=workerKey(worker);
        await connection`SELECT set_config('statement_timeout',${String(Math.max(1,deadline-Date.now()))},false)`;
        const pending=connection`SELECT pg_advisory_lock(${a},${b})`.execute();
        let waiting=true,waitFailure:unknown,waitCheck:Promise<void>|null=null;
        const cancelWait=(error:unknown)=>{if(!waiting)return;waitFailure??=error;pending.cancel();};
        const abortWait=()=>cancelWait(new MediaQueueError(kind+'_CANCELLED',499));
        signal.addEventListener('abort',abortWait,{once:true});if(signal.aborted)abortWait();
        const waitTimer=setInterval(()=>{if(waitCheck||!options.guard)return;waitCheck=options.guard().then(()=>{}).catch(cancelWait).finally(()=>{waitCheck=null;});},500);
        waitTimer.unref();
        try{await pending;}
        catch(error){throw waitFailure??new MediaQueueError(kind+((error as {code?:string}).code==='57014'?'_WAIT_TIMEOUT':'_UNAVAILABLE'),(error as {code?:string}).code==='57014'?504:503);}
        finally{waiting=false;clearInterval(waitTimer);signal.removeEventListener('abort',abortWait);await waitCheck;await connection`SELECT set_config('statement_timeout','0',false)`;}
        if(waitFailure)throw waitFailure;
        const controller=new AbortController();let failure:unknown;
        const abort=()=>{failure??=new MediaQueueError(kind+'_CANCELLED',499);controller.abort();};
        signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
        let checking:Promise<void>|null=null;
        const heartbeat=setInterval(()=>{if(checking)return;checking=guard().catch(error=>{failure??=error;controller.abort();}).finally(()=>{checking=null;});},500);
        heartbeat.unref();
        try{const value=await run(controller.signal);await guard();if(failure)throw failure;return value;}
        catch(error){throw failure??error;}
        finally{clearInterval(heartbeat);await checking;signal.removeEventListener('abort',abort);if(failure)throw failure;}
    }finally{
        // Release only after run() confirms the child has exited, including cancellation.
        try{if(worker>=0){const [a,b]=workerKey(worker);await connection`SELECT pg_advisory_unlock(${a},${b})`;}if(slot>=0)await connection`SELECT pg_advisory_unlock(${namespace},${slot})`;if(userLocked)await connection`SELECT pg_advisory_unlock(hashtextextended(${options.userId!},${namespace}))`;}
        finally{connection.release();}
    }
}
