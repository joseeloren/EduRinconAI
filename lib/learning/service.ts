import { client, db } from '@/db';
import { chats } from '@/db/schema';
import { and,eq } from 'drizzle-orm';
import { isDeepStrictEqual } from 'node:util';
import { chatScope, type Principal, validId } from '@/lib/auth/access';
import { INSTRUMENT, commandSchema, allowedCommand, observedSeconds, observationSchema, observationTime } from './instrument';

export class LearningError extends Error { constructor(message:string,public status=400){super(message);} }

// Lock authoritative principals/resources before checking access, including approval revocation.
async function context(tx:any, actor:Principal, chatId:string, observing=false) {
    if(!validId(chatId)) throw new LearningError('Not available / No disponible',404);
    const [user]=await tx`SELECT * FROM users WHERE id=${actor.id} FOR SHARE`;
    if(!user||user.approval_status!=='APPROVED') throw new LearningError('Access withdrawn / Acceso retirado',403);
    if(user.role!=='STUDENT') throw new LearningError('Students only / Solo alumnado',403);
    const [row]=await tx`SELECT a.id FROM assistants a JOIN chats c ON c.assistant_id=a.id WHERE c.id=${chatId} FOR SHARE OF a`;
    const principal={id:user.id,role:user.role,centreId:user.centre_id} as Principal;
    // Compile the shared access predicate, then execute on the already locked connection.
    // Starting another pool query here would deadlock under concurrent sessions.
    const query=db.select().from(chats).where(and(eq(chats.id,chatId),chatScope(principal))).toSQL();
    const [found]=row?await tx.unsafe(query.sql,query.params):[];
    const chat=found?{id:found.id,assistantId:found.assistant_id,assistantVersionId:found.assistant_version_id}:null;
    if(!chat||!chat.assistantVersionId) throw new LearningError('Not available / No disponible',404);
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${chatId},507209))`;
    let [session]=await tx`SELECT * FROM learning_sessions WHERE chat_id=${chatId} FOR UPDATE`;
    if(session){
        if(session.student_id!==user.id||session.centre_id!==user.centre_id||(session.course_id&&session.course_id!==user.course_id)) throw new LearningError('Context changed / Ámbito modificado',404);
        return session;
    }
    const [message]=await tx`SELECT id FROM messages WHERE chat_id=${chatId} AND role='user' AND content<>'[[INTRODUCE_YOURSELF]]' LIMIT 1`;
    if(!message){
        if(observing)return null;
        throw new LearningError('Send a message first / Envía primero un mensaje',409);
    }
    const [version]=await tx`SELECT config FROM assistant_versions WHERE id=${chat.assistantVersionId} AND assistant_id=${chat.assistantId}`;
    const cfg=version?.config;
    if(!cfg||cfg.centreId!==user.centre_id||(cfg.courseId&&cfg.courseId!==user.course_id)) throw new LearningError('Not available / No disponible',404);
    const courseId=cfg.courseId??user.course_id;
    const [course]=courseId?await tx`SELECT id FROM courses WHERE id=${courseId} AND centre_id=${user.centre_id}`:[];
    if(courseId&&!course) throw new LearningError('Invalid course / Curso no válido',409);
    const [activity]=cfg.activityId?await tx`SELECT a.id,a.module_id,a.period_id FROM academic_activities a JOIN curricular_modules m ON m.id=a.module_id JOIN academic_periods p ON p.id=a.period_id WHERE a.id=${cfg.activityId} AND m.course_id=${cfg.courseId} AND p.centre_id=${user.centre_id}`:[];
    if(cfg.activityId&&!activity) throw new LearningError('Invalid activity / Actividad no válida',409);
    const groups=await tx`SELECT DISTINCT g.id FROM student_groups g JOIN student_group_members gm ON gm.group_id=g.id JOIN assistant_group_access ga ON ga.group_id=g.id JOIN academic_periods p ON p.id=g.period_id JOIN courses c ON c.id=g.course_id JOIN assistants a ON a.id=ga.assistant_id JOIN users owner ON owner.id=a.created_by_id WHERE gm.user_id=${user.id} AND ga.assistant_id=${chat.assistantId} AND g.is_active AND g.centre_id=${user.centre_id} AND c.centre_id=g.centre_id AND p.centre_id=g.centre_id AND g.course_id=${user.course_id} AND owner.role='TEACHER' AND owner.approval_status='APPROVED' AND owner.centre_id=g.centre_id AND (g.created_by_id=owner.id OR EXISTS(SELECT 1 FROM teacher_group_access tga WHERE tga.group_id=g.id AND tga.teacher_id=owner.id)) AND (${activity?.period_id??null}::uuid IS NULL OR g.period_id=${activity?.period_id??null})`;
    [session]=await tx`INSERT INTO learning_sessions(chat_id,student_id,assistant_id,version_id,centre_id,course_id,activity_id,module_id,period_id,group_ids,instrument) VALUES(${chatId},${user.id},${chat.assistantId},${chat.assistantVersionId},${user.centre_id},${courseId},${activity?.id??null},${activity?.module_id??null},${activity?.period_id??null},${JSON.stringify(groups.map((g:any)=>g.id))}::jsonb,${INSTRUMENT}) RETURNING *`;
    await event(tx,session.id,'start','SESSION_STARTED');
    return session;
}
async function event(tx:any,id:string,key:string,kind:string,result:string|null=null,duration:number|null=null,seconds=0) {
    await tx`INSERT INTO learning_events(session_id,event_key,kind,result,duration_ms,observed_seconds) VALUES(${id},${key},${kind},${result},${duration},${seconds}) ON CONFLICT(session_id,event_key) DO NOTHING`;
}
function publicSession(s:any){return {id:s.id,context:s.activity_id?'activity':'session',instrument:s.instrument,status:s.status,revision:s.revision,answers:s.answers,finishedAt:s.finished_at,attempt:1};}
export async function readFeedback(actor:Principal,chatId:string){return client.begin(async (tx:any)=>publicSession(await context(tx,actor,chatId)));}

export async function changeFeedback(actor:Principal,chatId:string,input:unknown){
    const parsed=commandSchema.safeParse(input);if(!parsed.success)throw new LearningError('Invalid form / Revisa el formulario');const cmd=parsed.data;
    return client.begin(async (tx:any)=>{
        const s=await context(tx,actor,chatId);
        if(s.instrument!==cmd.instrument)throw new LearningError('Instrument changed / Instrumento modificado',409);
        const [prior]=await tx`SELECT action,answers FROM learning_feedback_revisions WHERE session_id=${s.id} AND command_id=${cmd.commandId}`;
        if(prior){if(prior.action!==cmd.action||!isDeepStrictEqual(prior.answers,cmd.answers??null))throw new LearningError('Command reused / Identificador reutilizado',409);return publicSession(s);}
        if(s.revision!==cmd.expectedRevision)throw new LearningError('Reload before editing / Recarga antes de corregir',409);
        if(!allowedCommand(s.status,cmd.action))throw new LearningError('Use explicit correction / Usa la corrección explícita',409);
        if(cmd.action==='finish'&&s.finished_at)return publicSession(s);
        const status=cmd.action==='finish'?s.status:cmd.action==='draft'?'DRAFT':cmd.action==='skip'?'SKIPPED':'SUBMITTED';
        const answers=cmd.answers??(cmd.action==='finish'?s.answers:null),rev=s.revision+1;
        await tx`INSERT INTO learning_feedback_revisions(session_id,revision,command_id,action,answers) VALUES(${s.id},${rev},${cmd.commandId},${cmd.action},${answers?JSON.stringify(answers):null}::jsonb)`;
        const [next]=await tx`UPDATE learning_sessions SET revision=${rev},status=${status},answers=${answers?JSON.stringify(answers):null}::jsonb,finished_at=coalesce(finished_at,now()),last_seen_at=NULL,updated_at=now() WHERE id=${s.id} RETURNING *`;
        if(!s.finished_at)await event(tx,s.id,'finish','SESSION_FINISHED');
        if(['submit','correct','skip'].includes(cmd.action))await event(tx,s.id,'feedback:'+rev,cmd.action==='skip'?'FEEDBACK_SKIPPED':'FEEDBACK_SUBMITTED',cmd.action);
        return publicSession(next);
    });
}
export async function observe(actor:Principal,chatId:string,input:unknown){
    const parsed=observationSchema.safeParse(input);if(!parsed.success)throw new LearningError('Invalid event / Evento no válido');
    return client.begin(async (tx:any)=>{
        const s=await context(tx,actor,chatId,true),data=parsed.data,key='browser:'+data.eventId;
        if(!s)return {accepted:false};
        const [prior]=await tx`SELECT id FROM learning_events WHERE session_id=${s.id} AND event_key=${key}`;
        if(prior||s.finished_at)return {accepted:true};
        const now=new Date(),previous=observationTime(s.last_seen_at),seconds=data.kind==='active'?observedSeconds(previous,now):0;
        // Frequent or replayed beacons cannot advance the observation clock.
        if(data.kind==='active'&&previous&&now.getTime()-previous.getTime()<10000)return {accepted:true};
        await event(tx,s.id,key,data.kind==='active'?'ACTIVE_OBSERVED':'SESSION_PAUSED',null,null,seconds);
        await tx`UPDATE learning_sessions SET last_seen_at=${data.kind==='active'?now.toISOString():null}::timestamp,observed_seconds=observed_seconds+${seconds} WHERE id=${s.id}`;
        return {accepted:true};
    });
}
// Technical tests, teacher previews and automatic greetings do not create student events.
export async function recordUsage(actor:Principal,chatId:string,key:string,kind:'STUDENT_MESSAGE'|'ASSISTANT_RESPONSE'|'RAG_RESULT'|'ERROR'|'SOURCE_OPENED',result:string|null=null,duration:number|null=null){
    if(actor.role!=='STUDENT')return;
    if(!/^[a-z0-9:_-]{1,120}$/i.test(key))throw new LearningError('Invalid event key');
    const results=['grounded','no_sources','no_match','embedding_unavailable','model_unavailable','unverified_answer','COMPLETE','ERROR'];
    if(result&&!results.includes(result))throw new LearningError('Invalid event result');
    await client.begin(async (tx:any)=>{const s=await context(tx,actor,chatId);await event(tx,s.id,key,kind,result,duration===null?null:Math.max(0,Math.min(2147483647,Math.floor(duration))));});
}

export async function feedbackSummary(actor:Principal,assistantId:string){
    if(!validId(assistantId))throw new LearningError('Not available / No disponible',404);
    return client.begin(async (tx:any)=>{
        const [user]=await tx`SELECT * FROM users WHERE id=${actor.id} FOR SHARE`;
        if(!user||user.approval_status!=='APPROVED'||!['ADMIN','TEACHER'].includes(user.role))throw new LearningError('Forbidden / Acceso denegado',403);
        const [a]=await tx`SELECT * FROM assistants WHERE id=${assistantId} FOR SHARE`;
        if(!a||(user.role!=='ADMIN'&&(a.created_by_id!==user.id||a.centre_id!==user.centre_id)))throw new LearningError('Not available / No disponible',404);
        const rows=await tx`SELECT instrument,count(*)::int eligible,count(*) FILTER(WHERE finished_at IS NOT NULL)::int finished,count(*) FILTER(WHERE status='SUBMITTED')::int responded,count(*) FILTER(WHERE status='SKIPPED')::int skipped FROM learning_sessions WHERE assistant_id=${a.id} AND (${user.role==='ADMIN'} OR centre_id=${user.centre_id}) GROUP BY instrument`;
        // Only denominators in S-A. No individual answers, comments or small-group scores.
        return {instruments:rows.map((r:any)=>({...r,pending:r.eligible-r.responded-r.skipped})),definition:'One eligible student chat = one attempt; current responses only; no grading or measured learning.'};
    });
}
