import {client,db} from '@/db';
import {assistants,chats} from '@/db/schema';
import {assistantScope,chatScope,type Principal} from '@/lib/auth/access';
import {and,eq} from 'drizzle-orm';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {AdmissionError,controlSchema,publicControl,type InferenceControl} from './policy';
const LEASE_MS=15000;
type Target={id:string;assistantId:string;versionId:string;chatId?:string;kind:'CHAT'|'QUIZ';routeKey:string;routeCapacity?:number;providerId:string;modelId:string;modelRevision:string|null};
async function transaction<T>(fn:(tx:any)=>Promise<T>):Promise<T>{return client.begin(async(tx:any)=>{await tx.unsafe("SET LOCAL statement_timeout='5000ms'; SET LOCAL lock_timeout='3000ms'");return fn(tx);}) as Promise<T>;}
async function authorized(tx:any,actor:Principal,target:Target){
 const [u]=await tx`SELECT id,role,centre_id,approval_status,username FROM users WHERE id=${actor.id} FOR SHARE`;
 if(!u||u.approval_status!=='APPROVED'||(u.role==='ADMIN'&&u.username!=='josefranciscolorenzo'))throw new AdmissionError('AUTH_REVOKED',403);
 const fresh={id:u.id,role:u.role,centreId:u.centre_id} as Principal;
 await tx`SELECT id FROM assistants WHERE id=${target.assistantId} FOR SHARE`;
 const q=target.chatId?db.select().from(chats).where(and(eq(chats.id,target.chatId),eq(chats.assistantId,target.assistantId),chatScope(fresh))).toSQL():db.select().from(assistants).where(and(eq(assistants.id,target.assistantId),assistantScope(fresh))).toSQL();
 if(!(await tx.unsafe(q.sql,q.params)).length)throw new AdmissionError('AUTH_REVOKED',403);
 const [v]=await tx`SELECT config FROM assistant_versions WHERE id=${target.versionId} AND assistant_id=${target.assistantId}`;
 if(!v)throw new AdmissionError('AUTH_REVOKED',403);
 if(u.role==='STUDENT'){
  const [student]=await tx`SELECT course_id FROM users WHERE id=${u.id}`;
  const [review]=await tx`SELECT id FROM assistant_reviews WHERE version_id=${target.versionId} AND action='PUBLISH' LIMIT 1`;
  if(!review||v.config.centreId!==u.centre_id||(v.config.courseId&&v.config.courseId!==student.course_id))throw new AdmissionError('AUTH_REVOKED',403);
 }
}
async function locked(tx:any){await tx`SELECT pg_advisory_xact_lock(5072,701127)`;}
async function sweep(tx:any){
 await tx`UPDATE inference_requests SET state='EXPIRED',code=CASE WHEN wait_until<=now() THEN 'QUEUE_TIMEOUT' ELSE 'ABANDONED' END,finished_at=now() WHERE state='WAITING' AND (wait_until<=now() OR lease_until<=now())`;
 await tx`UPDATE inference_requests SET state='ORPHANED',code='LEASE_LOST' WHERE state IN ('RUNNING','STOPPING') AND lease_until<=now()`;
}
async function setting(tx:any){const [row]=await tx`SELECT * FROM inference_control WHERE id=1`;if(!row)throw new AdmissionError('CONTROL_MISSING');return publicControl(row);}
function checkAbort(signal:AbortSignal){if(signal.aborted)throw signal.reason instanceof AdmissionError?signal.reason:new AdmissionError('CANCELLED',499);}
async function pause(ms:number,signal:AbortSignal){checkAbort(signal);await new Promise<void>((resolve,reject)=>{const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);resolve();};const abort=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);reject(new AdmissionError('CANCELLED',499));};const timer=setTimeout(done,ms);signal.addEventListener('abort',abort,{once:true});});}

export async function acquireAdmission(actor:Principal,target:Target,external:AbortSignal){
 if(!z.string().uuid().safeParse(target.id).success)throw new AdmissionError('INVALID_REQUEST_ID',400);
 const token=randomUUID();
 const config=await transaction(async(tx:any)=>{
  await authorized(tx,actor,target);await locked(tx);await sweep(tx);const cfg=await setting(tx);
  if(cfg.paused)throw new AdmissionError('DRAINING');
  if((await tx`SELECT id FROM inference_requests WHERE id=${target.id}`).length)throw new AdmissionError('REQUEST_REUSED',409);
  if((await tx`SELECT id FROM inference_requests WHERE user_id=${actor.id} AND state IN ('WAITING','RUNNING','STOPPING','ORPHANED')`).length)throw new AdmissionError('USER_BUSY',429);
  const [count]=await tx`SELECT count(*) FILTER(WHERE state IN ('RUNNING','STOPPING','ORPHANED'))::int busy,count(*) FILTER(WHERE state='WAITING')::int queued FROM inference_requests`;
  const [route]=await tx`SELECT count(*)::int n,coalesce(min(route_capacity),${target.routeCapacity??1})::int cap FROM inference_requests WHERE route_key=${target.routeKey} AND state IN ('RUNNING','STOPPING','ORPHANED')`;
  if(count.queued>=cfg.queueLimit&&(count.busy>=cfg.capacity||count.queued>0||route.n>=Math.min(route.cap,target.routeCapacity??1)))throw new AdmissionError('QUEUE_FULL',429);
  await tx`INSERT INTO inference_requests(id,user_id,assistant_id,version_id,chat_id,kind,state,token,route_key,route_capacity,wait_until,lease_until,provider_id,model_id,model_revision) VALUES(${target.id},${actor.id},${target.assistantId},${target.versionId},${target.chatId??null},${target.kind},'WAITING',${token},${target.routeKey},${target.routeCapacity??1},now()+${cfg.maxWaitMs}::int*interval '1 millisecond',now()+${LEASE_MS}::int*interval '1 millisecond',${target.providerId},${target.modelId},${target.modelRevision})`;
  return cfg;
 });
 const controller=new AbortController();const abort=()=>controller.abort(new AdmissionError('CANCELLED',499));external.addEventListener('abort',abort,{once:true});if(external.aborted)abort();
 let heartbeat:ReturnType<typeof setInterval>|undefined,deadline:ReturnType<typeof setTimeout>|undefined,closed=false,pumping=false;
 const finish=async(state:'COMPLETE'|'FAILED'|'CANCELLED',code:string|null=null)=>{
  if(closed)return;closed=true;if(heartbeat)clearInterval(heartbeat);if(deadline)clearTimeout(deadline);external.removeEventListener('abort',abort);
  const reason=controller.signal.reason;
  const lost=code==='LEASE_LOST'||reason instanceof AdmissionError&&reason.code==='LEASE_LOST';
  await client`UPDATE inference_requests SET state=CASE WHEN ${lost} THEN 'ORPHANED' ELSE ${state} END,code=${lost?'LEASE_LOST':code},finished_at=CASE WHEN ${lost} THEN NULL ELSE now() END WHERE id=${target.id} AND token=${token} AND state IN ('WAITING','RUNNING','STOPPING')`.catch(()=>{});
 };
 try{
  while(true){
   checkAbort(controller.signal);
   const running=await transaction(async(tx:any)=>{
    await authorized(tx,actor,target);await locked(tx);await sweep(tx);const cfg=await setting(tx);
    const [job]=await tx`SELECT state FROM inference_requests WHERE id=${target.id} AND token=${token}`;
    if(!job||job.state==='ORPHANED')throw new AdmissionError('LEASE_LOST');
    if(job.state==='EXPIRED')throw new AdmissionError('QUEUE_TIMEOUT',408);
    if(job.state==='CANCELLED'||job.state==='STOPPING')throw new AdmissionError('CANCELLED',499);
    if(cfg.paused)throw new AdmissionError('DRAINING');
    const [busy]=await tx`SELECT count(*)::int n FROM inference_requests WHERE state IN ('RUNNING','STOPPING','ORPHANED')`;
    const [head]=await tx`SELECT w.id FROM inference_requests w WHERE w.state='WAITING' AND (SELECT count(*) FROM inference_requests b WHERE b.route_key=w.route_key AND b.state IN ('RUNNING','STOPPING','ORPHANED')) < LEAST(w.route_capacity,coalesce((SELECT min(b.route_capacity) FROM inference_requests b WHERE b.route_key=w.route_key AND b.state IN ('RUNNING','STOPPING','ORPHANED')),w.route_capacity)) ORDER BY w.sequence LIMIT 1`;
    if(busy.n<cfg.capacity&&head?.id===target.id){await tx`UPDATE inference_requests SET state='RUNNING',started_at=now(),lease_until=now()+${LEASE_MS}::int*interval '1 millisecond' WHERE id=${target.id} AND token=${token}`;return true;}
    await tx`UPDATE inference_requests SET lease_until=now()+${LEASE_MS}::int*interval '1 millisecond' WHERE id=${target.id} AND token=${token} AND state='WAITING'`;return false;
   });
   if(running)break;await pause(200,controller.signal);
  }
  const guard=async(tx:any)=>{
   await authorized(tx,actor,target);
   const [job]=await tx`SELECT state,lease_until>now() AS alive FROM inference_requests WHERE id=${target.id} AND token=${token} FOR UPDATE`;
   if(job?.state==='STOPPING')throw new AdmissionError('CANCELLED',499);
   if(!job||job.state!=='RUNNING'||!job.alive)throw new AdmissionError('LEASE_LOST');checkAbort(controller.signal);
  };
  heartbeat=setInterval(()=>{if(pumping||closed)return;pumping=true;transaction(async(tx:any)=>{await guard(tx);await tx`UPDATE inference_requests SET lease_until=now()+${LEASE_MS}::int*interval '1 millisecond' WHERE id=${target.id} AND token=${token}`;}).catch(error=>controller.abort(error instanceof AdmissionError?error:new AdmissionError('LEASE_LOST'))).finally(()=>{pumping=false;});},2000);heartbeat.unref();
  deadline=setTimeout(()=>controller.abort(new AdmissionError('RUN_TIMEOUT',504)),config.runTimeoutMs);deadline.unref();
  return {id:target.id,config,signal:controller.signal,
   async bind(chatId:string,runId:string){target.chatId=chatId;await transaction(async(tx:any)=>{await guard(tx);await tx`UPDATE inference_requests SET chat_id=${chatId},run_id=${runId} WHERE id=${target.id} AND token=${token}`;});},
   async commitImage(input:{bytes:Buffer;originalHash:string;hash:string;width:number;height:number;ocr:unknown}){return transaction(async(tx:any)=>{await guard(tx);const [row]=await tx`INSERT INTO chat_images(chat_id,run_id,bytes,original_hash,normalized_hash,width,height,ocr) SELECT chat_id,run_id,${input.bytes},${input.originalHash},${input.hash},${input.width},${input.height},${JSON.stringify(input.ocr)}::jsonb FROM inference_requests WHERE id=${target.id} AND token=${token} RETURNING id,ocr`;return row;});},
   async commitMessage(chatId:string,text:string,runId:string){await transaction(async(tx:any)=>{await guard(tx);await tx`INSERT INTO messages(chat_id,role,content,run_id) VALUES(${chatId},'assistant',${text},${runId})`;});},
   async assert(){await transaction(async(tx:any)=>{await guard(tx);});},finish,
   async metrics(usage:{promptTokens?:number;completionTokens?:number}){const safe=(n:number|undefined)=>Number.isInteger(n)&&n!>=0&&n!<=2147483647?n!:null;await transaction(async(tx:any)=>{await guard(tx);await tx`UPDATE inference_requests SET prompt_tokens=${safe(usage.promptTokens)},completion_tokens=${safe(usage.completionTokens)} WHERE id=${target.id} AND token=${token}`;});},
  };
 }catch(error){await finish('CANCELLED',error instanceof AdmissionError?error.code:'ADMISSION_FAILED');throw error;}
}
export type AdmissionTicket=Awaited<ReturnType<typeof acquireAdmission>>;
export async function ownRequest(actor:Principal,id:string,cancel=false){
 if(!z.string().uuid().safeParse(id).success)throw new AdmissionError('NOT_FOUND',404);
 return transaction(async(tx:any)=>{
  const [job]=await tx`SELECT * FROM inference_requests WHERE id=${id} AND user_id=${actor.id}`;if(!job)throw new AdmissionError('NOT_FOUND',404);
  await authorized(tx,actor,{id,assistantId:job.assistant_id,versionId:job.version_id,chatId:job.chat_id??undefined,kind:job.kind,routeKey:job.route_key,providerId:job.provider_id,modelId:job.model_id,modelRevision:job.model_revision});await locked(tx);await sweep(tx);
  if(cancel)await tx`UPDATE inference_requests SET state=CASE WHEN state='WAITING' THEN 'CANCELLED' ELSE 'STOPPING' END,code='CANCELLED',finished_at=CASE WHEN state='WAITING' THEN now() ELSE NULL END WHERE id=${id} AND state IN ('WAITING','RUNNING')`;
  const [current]=await tx`SELECT state,code,chat_id FROM inference_requests WHERE id=${id}`;
  const [position]=await tx`SELECT count(*)::int n FROM inference_requests WHERE state='WAITING' AND sequence<=${job.sequence}`;
  return {id,state:current.state,code:current.code,position:current.state==='WAITING'?position.n:null,chatId:current.chat_id};
 });
}
async function admin(tx:any,actor:Principal){const [u]=await tx`SELECT id FROM users WHERE id=${actor.id} AND role='ADMIN' AND username='josefranciscolorenzo' AND approval_status='APPROVED' FOR SHARE`;if(!u)throw new AdmissionError('FORBIDDEN',403);}
export async function admissionStatus(actor:Principal){return transaction(async(tx:any)=>{await admin(tx,actor);await locked(tx);await sweep(tx);const config=await setting(tx);const counts=await tx`SELECT state,count(*)::int n FROM inference_requests GROUP BY state`;const routes=await tx`SELECT provider_id,model_id,model_revision,route_key,count(*)::int requests FROM inference_requests GROUP BY provider_id,model_id,model_revision,route_key ORDER BY requests DESC LIMIT 40`;return {config,counts,routes};});}
export async function updateAdmission(actor:Principal,input:unknown){
 const recovery=z.object({action:z.literal('recover'),backendsStoppedConfirmed:z.literal(true)}).strict().safeParse(input);
 const data=controlSchema.safeParse(input);if(!recovery.success&&!data.success)throw new AdmissionError('INVALID_SETTINGS',400);
 return transaction(async(tx:any)=>{
  await admin(tx,actor);await locked(tx);await sweep(tx);
  if(recovery.success){const cfg=await setting(tx);const [busy]=await tx`SELECT count(*)::int n FROM inference_requests WHERE state IN ('RUNNING','STOPPING')`;if(!cfg.paused||busy.n)throw new AdmissionError('DRAIN_FIRST',409);
   await tx`UPDATE assistant_runs SET status='ERROR',finished_at=now() WHERE id IN(SELECT run_id FROM inference_requests WHERE state='ORPHANED') AND status='RUNNING'`;
   await tx`UPDATE inference_requests SET state='FAILED',code='OPERATOR_RECOVERED',finished_at=now() WHERE state='ORPHANED'`;
  }else if(data.success){const c=data.data;await tx`UPDATE inference_control SET capacity=${c.capacity},queue_limit=${c.queueLimit},max_wait_ms=${c.maxWaitMs},run_timeout_ms=${c.runTimeoutMs},max_output_tokens=${c.maxOutputTokens},max_input_chars=${c.maxInputChars},paused=${c.paused},ingestion_paused=${c.ingestionPaused},updated_at=now() WHERE id=1`;
   if(c.paused)await tx`UPDATE inference_requests SET state='CANCELLED',code='DRAINING',finished_at=now() WHERE state='WAITING'`;
  }
  await tx`INSERT INTO inference_audit(actor_id,action,settings) VALUES(${actor.id},${recovery.success?'RECOVER':'CONFIGURE'},${JSON.stringify(recovery.success?{backendsStoppedConfirmed:true}:data.data)}::jsonb)`;
  return {updated:true};
 });
}
