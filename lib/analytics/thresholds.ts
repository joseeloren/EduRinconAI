import {client} from '@/db';
import type {Principal} from '@/lib/auth/policy';
import {LibraryError} from '@/lib/pedagogy/config';
import {z} from 'zod';
import {DEFAULT_THRESHOLDS,thresholdSchema,thresholdChange} from './threshold-config';

export async function thresholdActor(tx:any,actor:Principal,admin=false){
 const [user]=await tx`SELECT id,role,centre_id,username FROM users WHERE id=${actor.id} AND approval_status='APPROVED' FOR SHARE`;
 if(!user||!['ADMIN','TEACHER'].includes(user.role)||(admin&&user.role!=='ADMIN')||(user.role==='ADMIN'&&user.username!=='josefranciscolorenzo'))throw new LibraryError(403,'Acceso denegado.');
 return user;
}
export async function currentThresholds(tx:any,centreId:string){
 // Callers hold a shared/exclusive centre lock. A decision cannot race a new profile.
 const [row]=await tx`SELECT id,revision,thresholds,note,created_at FROM pedagogical_threshold_profiles WHERE centre_id=${centreId} ORDER BY revision DESC LIMIT 1`;
 return row?{...row,thresholds:thresholdSchema.parse(row.thresholds)}:{id:null,revision:0,thresholds:{...DEFAULT_THRESHOLDS},note:'Criterios iniciales de la aplicación.',created_at:null};
}
export async function thresholdReport(actor:Principal,input:unknown){
 const parsed=z.object({centreId:z.string().uuid().optional()}).strict().safeParse(input);
 if(!parsed.success)throw new LibraryError(422,'Revisa el centro solicitado.');
 const data=parsed.data;
 return client.begin(async(tx:any)=>{
  const user=await thresholdActor(tx,actor);
  if(!data.centreId)return {centres:user.role==='ADMIN'?await tx`SELECT id,name FROM centres ORDER BY name LIMIT 500`:await tx`SELECT id,name FROM centres WHERE id=${user.centre_id}`,current:null,history:[]};
  if(user.role!=='ADMIN'&&user.centre_id!==data.centreId)throw new LibraryError(404,'Centro no disponible.');
  const [centre]=await tx`SELECT id,name FROM centres WHERE id=${data.centreId} FOR SHARE`;
  if(!centre)throw new LibraryError(404,'Centro no disponible.');
  return {centres:[centre],current:await currentThresholds(tx,centre.id),history:await tx`SELECT id,revision,thresholds,note,created_at FROM pedagogical_threshold_profiles WHERE centre_id=${centre.id} ORDER BY revision DESC LIMIT 50`};
 });
}
export async function changeThresholds(actor:Principal,input:unknown){
 const parsed=thresholdChange.safeParse(input);
 if(!parsed.success)throw new LibraryError(422,'Revisa los cinco umbrales, la revisión y el motivo.');
 const data=parsed.data;
 return client.begin(async(tx:any)=>{
  const user=await thresholdActor(tx,actor,true);
  const [centre]=await tx`SELECT id FROM centres WHERE id=${data.centreId} FOR UPDATE`;
  if(!centre)throw new LibraryError(404,'Centro no disponible.');
  const current=await currentThresholds(tx,centre.id);
  if(current.revision!==data.expectedRevision)throw new LibraryError(409,'Los umbrales cambiaron. Recarga antes de guardar.');
  const [saved]=await tx`INSERT INTO pedagogical_threshold_profiles(centre_id,revision,thresholds,note,actor_id) VALUES(${centre.id},${current.revision+1},${JSON.stringify(data.thresholds)}::jsonb,${data.note},${user.id}) RETURNING id,revision`;
  return saved;
 });
}
