import { z } from 'zod';
import { answersSchema,INSTRUMENT } from '@/lib/learning/instrument';

export const ANALYTICS_POLICY='monthly-cohorts-v1';
export const MIN_PARTICIPANTS=5;
export const VOCABULARY=['ayuda','claridad','comprensión','autonomía','práctica','ejemplos','explicación','pasos','dudas','tiempo','documentación','fuentes','código','redes','seguridad','cocina','administración','contabilidad','programación','accesibilidad','utilidad','mejora','lento','rápido','confuso','preciso','útil','help','clarity','understanding','autonomy','practice','examples','explanation','sources','code','accessibility','useful','slow','clear'] as const;
export const monthSchema=z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/);
export const filterSchema=z.object({from:monthSchema,to:monthSchema,centreId:z.string().uuid().optional(),cycleId:z.string().uuid().optional(),courseId:z.string().uuid().optional(),moduleId:z.string().uuid().optional(),activityId:z.string().uuid().optional(),groupId:z.string().uuid().optional(),assistantId:z.string().uuid().optional(),versionId:z.string().uuid().optional(),instrument:z.string().min(1).max(40).optional()}).strict().refine(f=>f.from<=f.to&&monthNumber(f.to)-monthNumber(f.from)<12,'Choose 1–12 calendar months / Elige entre 1 y 12 meses');
export type AnalyticsFilters=z.infer<typeof filterSchema>;
export const publishSchema=z.object({action:z.literal('publish'),month:monthSchema,reviewedTerms:z.array(z.enum(VOCABULARY)).max(VOCABULARY.length),reviewConfirmed:z.literal(true)}).strict();
export const withdrawSchema=z.object({action:z.literal('withdraw'),month:monthSchema}).strict();
export function monthNumber(value:string){const [y,m]=value.split('-').map(Number);return y*12+m-1;}
export function monthBounds(month:string){const [y,m]=monthSchema.parse(month).split('-').map(Number);return {start:new Date(Date.UTC(y,m-1,1)).toISOString(),end:new Date(Date.UTC(y,m,1)).toISOString()};}
export function lastClosedMonth(now=new Date()){return new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1)).toISOString().slice(0,7);}
export function isClosedMonth(month:string,now=new Date()){return month<=lastClosedMonth(now);}
export const fold=(s:string)=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('es');
const STOP=new Set('el la los las un una unos unas de del a al en por para con sin que se es son y o no si mi me tu su the a an and or of to in on for with without is are it i my your'.split(' '));
export function commentTerms(text:string,reviewed:readonly string[],blocked:ReadonlySet<string>) {
 const approved=new Map(reviewed.map(label=>[fold(label),label]));
 const clean=text.normalize('NFKC').replace(/\S+@\S+|(?:https?:\/\/|www\.)\S+|\b\S*\d\S*\b/giu,' ');
 const tokens=fold(clean).match(/\p{L}+/gu)??[];
 return [...new Set(tokens.filter(w=>!STOP.has(w)&&!blocked.has(w)&&approved.has(w)).map(w=>approved.get(w)!))];
}
export type Dimensions={ownerId:string;assistantId:string;centreId:string;cycleId:string|null;courseId:string|null;moduleId:string|null;activityId:string|null;periodId:string|null;groupId:string|null;versionId:string;instrument:string;labels:Record<string,string>};
export type SessionInput={id:string;studentId:string;dimensions:Dimensions;finished:boolean;started?:boolean;action:string|null;answers:unknown;events:EventInput[]};
export type EventInput={kind:string;result:string|null;durationMs:number|null;observedSeconds:number};
const QUESTION_KEYS=['usefulness','understanding','autonomy','satisfaction'] as const;
export function percentile(values:number[],p:number){if(!values.length)return null;const sorted=[...values].sort((a,b)=>a-b),index=(sorted.length-1)*p,lo=Math.floor(index);return sorted[lo]+(sorted[Math.ceil(index)]-sorted[lo])*(index-lo);}
function safePartition(sets:Set<string>[]){return sets.every(s=>s.size===0||s.size>=MIN_PARTICIPANTS);}
export function cohortKey(d:Dimensions){return JSON.stringify([d.ownerId,d.assistantId,d.centreId,d.cycleId,d.courseId,d.moduleId,d.activityId,d.periodId,d.groupId,d.versionId,d.instrument]);}
export function summarizeCohort(rows:SessionInput[],reviewed:readonly string[],blocked:ReadonlySet<string>){
 const participants=new Set(rows.map(r=>r.studentId));if(participants.size<MIN_PARTICIPANTS)return null;
 const attempts=new Map<string,number>();for(const r of rows)attempts.set(r.studentId,(attempts.get(r.studentId)??0)+1);
 const submitted=rows.filter(r=>['submit','correct'].includes(r.action??'')),skipped=rows.filter(r=>r.action==='skip'),pending=rows.filter(r=>!['submit','correct','skip'].includes(r.action??''));
 const participationSafe=safePartition([submitted,skipped,pending].map(part=>new Set(part.map(r=>r.studentId))));
 const scored=submitted.flatMap(r=>{const parsed=answersSchema.safeParse(r.answers);return parsed.success&&r.dimensions.instrument===INSTRUMENT?[{studentId:r.studentId,answers:parsed.data}]:[];});
 const ratings=Object.fromEntries(QUESTION_KEYS.map(key=>{
  const sets=Array.from({length:6},()=>new Set<string>()),counts=Array(6).fill(0),values:number[]=[];
  for(const r of scored){const v=r.answers[key],bin=v===null?5:v-1;sets[bin].add(r.studentId);counts[bin]++;if(v!==null)values.push(v);}
  const safe=new Set(scored.map(r=>r.studentId)).size>=MIN_PARTICIPANTS&&safePartition(sets);
  return [key,safe?{distribution:counts.slice(0,5),unable:counts[5],rated:values.length,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,median:percentile(values,.5)}:null];
 }));
 const achieved=['yes','partly','no','unable'],achievementSets=achieved.map(v=>new Set(scored.filter(r=>r.answers.achievement===v).map(r=>r.studentId)));
 const achievement=new Set(scored.map(r=>r.studentId)).size>=MIN_PARTICIPANTS&&safePartition(achievementSets)?Object.fromEntries(achieved.map(v=>[v,scored.filter(r=>r.answers.achievement===v).length])):null;
 const words=new Map<string,Set<string>>();
 for(const r of scored){if(r.answers.wordCloudConsent!==true)continue;for(const word of commentTerms(r.answers.comment,reviewed,blocked)){if(!words.has(word))words.set(word,new Set());words.get(word)!.add(r.studentId);}}
 const terms=[...words].filter(([,ids])=>ids.size>=MIN_PARTICIPANTS).map(([term,ids])=>({term,participants:ids.size})).sort((a,b)=>b.participants-a.participants||a.term.localeCompare(b.term));
 const events=rows.flatMap(r=>r.events),latencyRows=rows.filter(r=>r.events.some(e=>['ASSISTANT_RESPONSE','ERROR'].includes(e.kind)&&e.durationMs!==null));
 const durations=events.filter(e=>['ASSISTANT_RESPONSE','ERROR'].includes(e.kind)&&e.durationMs!==null&&e.durationMs>=0).map(e=>e.durationMs!);
 const latencySafe=new Set(latencyRows.map(r=>r.studentId)).size>=MIN_PARTICIPANTS;
 const ragStatuses=['grounded','no_sources','no_match','unverified_answer','embedding_unavailable','model_unavailable'];
 return {participants:participants.size,sessions:rows.length,sessionsStarted:rows.filter(r=>r.started!==false).length,tasksStarted:rows.filter(r=>r.dimensions.activityId!==null&&r.started!==false).length,tasksFinished:rows.filter(r=>r.dimensions.activityId!==null&&r.finished).length,sessionsFinished:rows.filter(r=>r.finished).length,
  returningParticipants:[...attempts.values()].filter(n=>n>1).length,
  studentMessages:events.filter(e=>e.kind==='STUDENT_MESSAGE').length,assistantResponses:events.filter(e=>e.kind==='ASSISTANT_RESPONSE').length,errors:events.filter(e=>e.kind==='ERROR').length,sourceOpens:events.filter(e=>e.kind==='SOURCE_OPENED').length,
  observedSeconds:events.reduce((s,e)=>s+(e.kind==='ACTIVE_OBSERVED'?Math.max(0,Math.min(20,e.observedSeconds)):0),0),rag:Object.fromEntries(ragStatuses.map(status=>[status,events.filter(e=>e.kind==='RAG_RESULT'&&e.result===status).length])),
  latency:latencySafe?{n:durations.length,p50:percentile(durations,.5),p95:percentile(durations,.95)}:null,
  participation:participationSafe?{eligible:rows.length,responded:submitted.length,skipped:skipped.length,pending:pending.length,responseRate:submitted.length/rows.length}:null,ratings,achievement,terms};
}
export type CohortStats=NonNullable<ReturnType<typeof summarizeCohort>>;
export type PublishedCell={id:string;month:string;dimensions:Dimensions;stats:CohortStats};
export function buildCells(month:string,rows:SessionInput[],reviewed:readonly string[],blocked:ReadonlySet<string>){
 const cohorts=new Map<string,SessionInput[]>();for(const row of rows){const key=cohortKey(row.dimensions);if(!cohorts.has(key))cohorts.set(key,[]);cohorts.get(key)!.push(row);}
 const cells:PublishedCell[]=[];
 for(const part of cohorts.values()){const stats=summarizeCohort(part,reviewed,blocked);if(stats)cells.push({id:String(cells.length+1),month,dimensions:part[0].dimensions,stats});}
 return cells;
}
export function matchesFilters(cell:PublishedCell,filters:AnalyticsFilters){return cell.month>=filters.from&&cell.month<=filters.to&&Object.entries(filters).every(([key,value])=>['from','to'].includes(key)||cell.dimensions[key as keyof Dimensions]===value);}
export const METRIC_DICTIONARY={
 cohort:'Mes UTC + propietario/asistente + centro/ciclo/curso/módulo/actividad/periodo + primer grupo UUID ordenado (o sin grupo) + versión + instrumento. Los filtros seleccionan cohortes completas.',
 participants:'Alumnos distintos dentro de la cohorte; no sumar entre cohortes. No hay identificadores individuales en la publicación.',
 sessions:'Conversaciones elegibles nuevas o con eventos de uso en el mes UTC. Nuevas = iniciadas en ese mes. Una conversación es un intento, no una entrega académica. Eventos contados exclusivamente dentro del mes.',
 recurrence:'Alumnos con más de una conversación dentro de la misma cohorte/mes; no es recurrencia entre meses.',
 outcomes:'Tareas iniciadas = sesiones con actividad; finalización explícita declarada antes del cierre. No acredita aprendizaje.',
 time:'Suma de intervalos ACTIVE_OBSERVED registrados antes del cierre; aproximación del navegador, no tiempo real de estudio.',
 events:'Mensajes de alumno, respuestas, errores y aperturas explícitas de fuentes. Saludos y quiz excluidos; telemetría de mejor esfuerzo.',
 rag:'Estados de recuperación registrados: grounded, no_sources, no_match, unverified_answer, embedding_unavailable, model_unavailable.',
 latency:'p50/p95 con interpolación lineal de duración completa de ejecuciones CHAT finalizadas (incluye errores medidos), en ms. No mide primer token ni disponibilidad del servidor. Requiere cinco participantes con ejecuciones medidas.',
 satisfaction:'Última revisión anterior al cierre de cada conversación activa en el mes; puede ser una respuesta de un mes anterior. Escala 1–5 por instrumento. Null significa no valoración, nunca cero. Media/mediana ponderadas por conversación. Se suprime el ítem completo si alguna categoría no vacía tiene menos de cinco participantes.',
 participation:'Respuestas vigentes/elegibles por conversación. Corrección no duplica. Se suprime el bloque cuando una categoría no vacía tiene menos de cinco participantes.',
 words:'Solo comentarios con autorización explícita, vocabulario revisado y término presente en cinco participantes distintos por cohorte. Una persona aporta una presencia por término aunque lo repita. No se analizan chats.',
 privacy:'Publicación mensual única e inmutable; no hay total que incluya cohortes ocultas, filtros diarios ni agrupaciones alternativas. No constituye privacidad diferencial ni garantiza anonimato frente a todo conocimiento externo.',
 exclusions:'Usuarios/asistentes marcados como prueba y sesiones actuales de cuentas no aprobadas/no alumnado quedan fuera al publicar; no se usan salud HTTP o salud de motores. Las marcas posteriores no reescriben informes; retirar el mes si es necesario.',
};
