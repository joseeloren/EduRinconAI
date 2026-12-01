import { client } from '@/db';
import type { Principal } from '@/lib/auth/access';
import { ANALYTICS_POLICY,type PublishedCell } from './policy';
import { detectPatterns,patternTarget,patternDecision,PATTERN_POLICY } from './patterns';
import { LibraryError } from '@/lib/pedagogy/config';
import {currentThresholds} from './thresholds';

// Every read/write checks current approval, ownership, centre and publication under locks.
async function target(tx:any,actor:Principal,input:unknown){
 const data=patternTarget.parse(input);
 const [user]=await tx`SELECT id,role,centre_id,username FROM users WHERE id=${actor.id} AND approval_status='APPROVED' FOR SHARE`;
 if(!user||!['ADMIN','TEACHER'].includes(user.role)||(user.role==='ADMIN'&&user.username!=='josefranciscolorenzo'))throw new LibraryError(403,'Acceso denegado.');
 const [release]=await tx`SELECT id,payload FROM analytics_releases WHERE month=${data.month} AND policy=${ANALYTICS_POLICY} AND withdrawn_at IS NULL FOR SHARE`;
 const cell:PublishedCell|undefined=release?.payload.cells?.find((c:PublishedCell)=>c.id===data.cellId);
 if(!cell)throw new LibraryError(404,'Cohorte no disponible.');
 const [assistant]=await tx`SELECT id,created_by_id,centre_id FROM assistants WHERE id=${cell.dimensions.assistantId} AND NOT analytics_excluded FOR SHARE`;
 if(!assistant||(user.role!=='ADMIN'&&(assistant.created_by_id!==user.id||assistant.centre_id!==user.centre_id||cell.dimensions.ownerId!==user.id||cell.dimensions.centreId!==user.centre_id)))throw new LibraryError(404,'Cohorte no disponible.');
 await tx`SELECT id FROM centres WHERE id=${cell.dimensions.centreId} FOR SHARE`;
 const profile=await currentThresholds(tx,cell.dimensions.centreId);
 return {release,cell,signals:detectPatterns(cell.stats,profile.thresholds,true),user,profile};
}
export async function interventionReport(actor:Principal,input:unknown){
 return client.begin(async(tx:any)=>{
  const {release,cell,signals,profile}=await target(tx,actor,input);
  const items=[];
  for(const signal of signals){
   const history=await tx`SELECT i.revision,i.state,i.note,i.created_at,i.profile_id,i.thresholds,coalesce(p.revision,0) AS profile_revision FROM pedagogical_interventions i LEFT JOIN pedagogical_threshold_profiles p ON p.id=i.profile_id WHERE i.release_id=${release.id} AND i.cell_id=${cell.id} AND i.rule=${signal.rule} ORDER BY i.revision DESC LIMIT 50`;
   if(signal.active||history.length)items.push({...signal,revision:history[0]?.revision??0,state:history[0]?.profile_id===profile.id?history[0].state:'pending',history});
  }
  return {policy:PATTERN_POLICY,month:cell.month,cellId:cell.id,profile,items};
 });
}
export async function recordIntervention(actor:Principal,input:unknown){
 const data=patternDecision.parse(input);
 return client.begin(async(tx:any)=>{
  const {release,cell,signals,user,profile}=await target(tx,actor,{month:data.month,cellId:data.cellId});
  const signal=signals.find(s=>s.rule===data.rule);
  if(!signal)throw new LibraryError(409,'La señal no está disponible.');
  if(profile.id!==data.expectedProfileId)throw new LibraryError(409,'Los umbrales cambiaron. Recarga y contrasta la señal antes de decidir.');
  await tx`SELECT pg_advisory_xact_lock(hashtextextended(${release.id+'|'+cell.id+'|'+data.rule},0))`;
  const [last]=await tx`SELECT revision FROM pedagogical_interventions WHERE release_id=${release.id} AND cell_id=${cell.id} AND rule=${data.rule} ORDER BY revision DESC LIMIT 1`;
  if(!signal.active&&!last)throw new LibraryError(409,'La regla no está activada ni tiene seguimiento anterior.');
  if((last?.revision??0)!==data.expectedRevision)throw new LibraryError(409,'Otra revisión se ha adelantado. Recarga antes de guardar.');
  await tx`INSERT INTO pedagogical_interventions(release_id,cell_id,rule,policy,revision,state,note,actor_id,profile_id,thresholds) VALUES(${release.id},${cell.id},${data.rule},${PATTERN_POLICY},${data.expectedRevision+1},${data.state},${data.note},${user.id},${profile.id},${JSON.stringify(profile.thresholds)}::jsonb)`;
  return {saved:true,revision:data.expectedRevision+1};
 });
}
