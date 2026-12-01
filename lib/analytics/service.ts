import { client } from '@/db';
import type { Principal } from '@/lib/auth/access';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { version } from '@/package.json';
import { ANALYTICS_POLICY,MIN_PARTICIPANTS,VOCABULARY,METRIC_DICTIONARY,buildCells,filterSchema,publishSchema,withdrawSchema,isClosedMonth,monthBounds,fold,matchesFilters,type PublishedCell,type SessionInput,type AnalyticsFilters } from './policy';

export class AnalyticsError extends Error{constructor(message:string,public status=400){super(message);}}
async function actorRecord(tx:any,actor:Principal,admin=false){
 const [user]=await tx`SELECT id,role,centre_id FROM users WHERE id=${actor.id} AND approval_status='APPROVED' FOR SHARE`;
 if(!user||!['ADMIN','TEACHER'].includes(user.role)||(admin&&user.role!=='ADMIN'))throw new AnalyticsError('Access denied / Acceso denegado',403);
 return user;
}
export async function publishAnalytics(actor:Principal,input:unknown){
 try{return await publishAttempt(actor,input);}catch(e){
  // A concurrent publisher can commit after a repeatable-read snapshot was taken.
  // Retry once in a fresh snapshot; the unique month returns the original publication.
  if(['40001','23505'].includes(String((e as {code?:string}).code)))return publishAttempt(actor,input);
  throw e;
 }
}
async function publishAttempt(actor:Principal,input:unknown){
 const parsed=publishSchema.safeParse(input);if(!parsed.success)throw new AnalyticsError('Review the month and vocabulary / Revisa el mes y el vocabulario');
 const data=parsed.data;if(!isClosedMonth(data.month))throw new AnalyticsError('Only closed UTC months / Solo meses UTC cerrados');
 return client.begin('isolation level repeatable read',async(tx:any)=>{
  const user=await actorRecord(tx,actor,true);await tx`SELECT pg_advisory_xact_lock(5072,701026)`;
  const [prior]=await tx`SELECT id,withdrawn_at FROM analytics_releases WHERE month=${data.month}`;
  if(prior){if(prior.withdrawn_at)throw new AnalyticsError('A withdrawn month cannot be republished / Un mes retirado no se puede republicar',409);return {published:true,month:data.month,id:prior.id,reused:true};}
  const {start,end}=monthBounds(data.month);
  const sessions=await tx`SELECT s.id,s.student_id,s.assistant_id,s.centre_id,s.course_id,s.module_id,s.activity_id,s.period_id,s.group_ids,s.version_id,s.instrument,
   (s.finished_at>=${start}::timestamp AND s.finished_at<${end}::timestamp) AS finished,
   (s.started_at>=${start}::timestamp) AS started,
   r.action,r.answers,a.created_by_id,co.cycle_id,ce.name AS centre_name,co.name AS course_name,cy.name AS cycle_name,m.name AS module_name,ac.name AS activity_name,p.name AS period_name,a.name AS assistant_name,v.number AS version_number
   FROM learning_sessions s JOIN users u ON u.id=s.student_id JOIN assistants a ON a.id=s.assistant_id JOIN assistant_versions v ON v.id=s.version_id AND v.assistant_id=a.id
   JOIN centres ce ON ce.id=s.centre_id LEFT JOIN courses co ON co.id=s.course_id LEFT JOIN training_cycles cy ON cy.id=co.cycle_id LEFT JOIN curricular_modules m ON m.id=s.module_id LEFT JOIN academic_activities ac ON ac.id=s.activity_id LEFT JOIN academic_periods p ON p.id=s.period_id
   LEFT JOIN LATERAL (SELECT action,answers FROM learning_feedback_revisions WHERE session_id=s.id AND created_at<${end}::timestamp ORDER BY revision DESC LIMIT 1) r ON true
   WHERE s.started_at<${end}::timestamp AND (s.started_at>=${start}::timestamp OR EXISTS(SELECT 1 FROM learning_events active_event WHERE active_event.session_id=s.id AND active_event.created_at>=${start}::timestamp AND active_event.created_at<${end}::timestamp))
   AND u.role='STUDENT' AND u.approval_status='APPROVED' AND NOT u.analytics_excluded AND NOT a.analytics_excluded
   AND u.centre_id=s.centre_id AND (s.course_id IS NULL OR u.course_id=s.course_id) AND a.centre_id=s.centre_id
   ORDER BY s.id LIMIT 20001`;
  if(sessions.length>20000)throw new AnalyticsError('Month exceeds the 20000-session publication limit / El mes supera el límite de publicación de 20000 sesiones',413);
  const events=sessions.length?await tx`SELECT e.session_id,e.kind,e.result,e.duration_ms,e.observed_seconds FROM learning_events e JOIN learning_sessions s ON s.id=e.session_id WHERE s.started_at<${end}::timestamp AND e.created_at>=${start}::timestamp AND e.created_at<${end}::timestamp ORDER BY e.id LIMIT 500001`:[];
  if(events.length>500000)throw new AnalyticsError('Too many monthly events / Demasiados eventos mensuales',413);
  const allNames=await tx`SELECT name,username FROM users`;
  const blocked=new Set<string>();for(const row of allNames){for(const word of fold(row.name+' '+(row.username??'')).match(/\p{L}+/gu)??[])blocked.add(word);}
  const groups=await tx`SELECT id,name FROM student_groups`;const groupNames=new Map(groups.map((g:any)=>[g.id,g.name]));
  const bySession=new Map<string,any[]>();for(const e of events){if(!bySession.has(e.session_id))bySession.set(e.session_id,[]);bySession.get(e.session_id)!.push({kind:e.kind,result:e.result,durationMs:e.duration_ms,observedSeconds:e.observed_seconds});}
  const inputRows:SessionInput[]=sessions.map((s:any)=>{
   const groupId=Array.isArray(s.group_ids)?s.group_ids.filter((id:unknown)=>z.string().uuid().safeParse(id).success).sort()[0]??null:null;
   return {id:s.id,studentId:s.student_id,finished:Boolean(s.finished),started:s.started,action:s.action,answers:s.answers,events:bySession.get(s.id)??[],dimensions:{ownerId:s.created_by_id,assistantId:s.assistant_id,centreId:s.centre_id,courseId:s.course_id,cycleId:s.cycle_id??null,moduleId:s.module_id,activityId:s.activity_id,periodId:s.period_id,groupId,versionId:s.version_id,instrument:s.instrument,labels:{centre:s.centre_name,course:s.course_name??'—',cycle:s.cycle_name??'—',module:s.module_name??'—',activity:s.activity_name??'—',period:s.period_name??'—',group:groupId?String(groupNames.get(groupId)??'—'):'—',assistant:s.assistant_name,version:String(s.version_number)}}};
  });
  const reviewed=[...new Set(data.reviewedTerms)];const cells=buildCells(data.month,inputRows,reviewed,blocked).map(cell=>({...cell,id:createHash('sha256').update(data.month+'|'+JSON.stringify(cell.dimensions)).digest('hex').slice(0,24)}));
  const payload={appVersion:version,reviewedTerms:reviewed,cells};
  const [release]=await tx`INSERT INTO analytics_releases(month,policy,payload,created_by_id) VALUES(${data.month},${ANALYTICS_POLICY},${JSON.stringify(payload)}::jsonb,${user.id}) RETURNING id`;
  return {published:true,month:data.month,id:release.id,reused:false};
 });
}
export async function withdrawAnalytics(actor:Principal,input:unknown){
 const parsed=withdrawSchema.safeParse(input);if(!parsed.success)throw new AnalyticsError('Invalid month / Mes no válido');
 return client.begin(async(tx:any)=>{await actorRecord(tx,actor,true);const rows=await tx`UPDATE analytics_releases SET withdrawn_at=coalesce(withdrawn_at,now()) WHERE month=${parsed.data.month} RETURNING id`;if(!rows.length)throw new AnalyticsError('Release not available / Informe no disponible',404);return {withdrawn:true};});
}
export async function analyticsReport(actor:Principal,input:unknown){
 const parsed=filterSchema.safeParse(input);if(!parsed.success)throw new AnalyticsError('Invalid filters: whole UTC months, up to 12 / Filtros no válidos: meses UTC completos, hasta 12');
 const filters=parsed.data;
 return client.begin('isolation level repeatable read',async(tx:any)=>{
  const user=await actorRecord(tx,actor);
  const releases=await tx`SELECT id,month,payload,created_at FROM analytics_releases WHERE withdrawn_at IS NULL AND month>=${filters.from} AND month<=${filters.to} AND policy=${ANALYTICS_POLICY} ORDER BY month`;
  const resources=await tx`SELECT id,created_by_id,centre_id,analytics_excluded FROM assistants`;
  const permitted=new Set(resources.filter((a:any)=>!a.analytics_excluded&&(user.role==='ADMIN'||(a.created_by_id===user.id&&a.centre_id===user.centre_id))).map((a:any)=>a.id));
  const visible:PublishedCell[]=releases.flatMap((r:any)=>(r.payload.cells??[]).filter((c:PublishedCell)=>permitted.has(c.dimensions.assistantId)&&(user.role==='ADMIN'||(c.dimensions.ownerId===user.id&&c.dimensions.centreId===user.centre_id))));
  const publicCell=(c:PublishedCell)=>{const {ownerId,...dimensions}=c.dimensions;return {...c,dimensions};};
  // Filters select existing atomic cells only. Never sum hidden cells into a total.
  return {schema:ANALYTICS_POLICY,appVersion:version,timezone:'UTC',minimumParticipants:MIN_PARTICIPANTS,filters,
   cells:visible.filter(c=>matchesFilters(c,filters)).map(publicCell),
   options:optionsFor(visible),dictionary:METRIC_DICTIONARY,
   releases:releases.filter((r:any)=>visible.some(c=>c.month===r.month)).map((r:any)=>({month:r.month,publishedAt:r.created_at,appVersion:r.payload.appVersion})),
   state:visible.some(c=>matchesFilters(c,filters))?'available':'insufficient_data',
  };
 });
}
function optionsFor(cells:PublishedCell[]){
 const keys=['centreId','cycleId','courseId','moduleId','activityId','groupId','assistantId','versionId','instrument'] as const;
 const labelKeys={centreId:'centre',cycleId:'cycle',courseId:'course',moduleId:'module',activityId:'activity',groupId:'group',assistantId:'assistant',versionId:'version',instrument:'instrument'};
 return Object.fromEntries(keys.map(key=>{const values=new Map<string,string>();for(const c of cells){const value=c.dimensions[key];if(value)values.set(value,key==='instrument'?value:key==='versionId'?c.dimensions.labels.assistant+' · v'+c.dimensions.labels.version:c.dimensions.labels[labelKeys[key]]);}return [key,[...values].map(([value,label])=>({value,label})).sort((a,b)=>a.label.localeCompare(b.label))];}));
}
export async function analyticsControls(actor:Principal){
 return client.begin(async(tx:any)=>{await actorRecord(tx,actor,true);return {vocabulary:VOCABULARY,
  releases:await tx`SELECT month,created_at,withdrawn_at FROM analytics_releases ORDER BY month DESC LIMIT 120`,
  users:await tx`SELECT id,name,username,role,analytics_excluded FROM users ORDER BY name LIMIT 500`,
  assistants:await tx`SELECT a.id,a.name,a.analytics_excluded,c.name AS centre FROM assistants a LEFT JOIN centres c ON c.id=a.centre_id ORDER BY a.name LIMIT 500`};});
}
const exclusionSchema=z.object({resource:z.enum(['user','assistant']),id:z.string().uuid(),excluded:z.boolean()}).strict();
export async function changeExclusion(actor:Principal,input:unknown){
 const data=exclusionSchema.safeParse(input);if(!data.success)throw new AnalyticsError('Invalid exclusion / Exclusión no válida');
 return client.begin(async(tx:any)=>{await actorRecord(tx,actor,true);const r=data.data;const rows=r.resource==='user'?await tx`UPDATE users SET analytics_excluded=${r.excluded} WHERE id=${r.id} RETURNING id`:await tx`UPDATE assistants SET analytics_excluded=${r.excluded} WHERE id=${r.id} RETURNING id`;if(!rows.length)throw new AnalyticsError('Not available / No disponible',404);return {updated:true};});
}
export function exportReport(report:Awaited<ReturnType<typeof analyticsReport>>){const {options,...exported}=report;return {...exported,exportedAt:new Date().toISOString(),source:'learning_sessions + learning_feedback_revisions + learning_events; monthly immutable cohorts'};}
