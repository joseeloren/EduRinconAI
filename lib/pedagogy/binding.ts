import {sql} from 'drizzle-orm';import {db} from '@/db';import type {Principal} from '@/lib/auth/policy';import {canManageResource} from '@/lib/auth/policy';import {LibraryError,rubricAnchors} from './config';import {pedagogicalBindingSchema,type PedagogicalBinding} from './binding-config';
type Store=Pick<typeof db,'execute'>;
async function currentActor(store:Store,a:Principal){const [u]=await store.execute(sql`SELECT id,role,centre_id,approval_status,username FROM users WHERE id=${a.id} FOR SHARE`);if(!u||u.approval_status!=='APPROVED'||u.role!==a.role||u.centre_id!==(a.centreId??null)||!['ADMIN','TEACHER'].includes(a.role)||a.role==='ADMIN'&&u.username!=='josefranciscolorenzo'||a.role==='TEACHER'&&!u.centre_id)throw new LibraryError(403,'Sesión no autorizada.');}
const eligible=(centre:string|null,ownerId:string)=>sql`t.centre_id IS NOT DISTINCT FROM ${centre}::uuid AND NOT t.archived AND r.decision='APPROVE' AND o.approval_status='APPROVED' AND (o.role='ADMIN' AND o.username='josefranciscolorenzo' OR o.role='TEACHER' AND o.centre_id=t.centre_id) AND (t.owner_id=${ownerId} OR (t.centre_id IS NOT NULL AND v.config->>'isShared'='true'))`;
export async function selectedBinding(store:Store,a:Principal,centre:string|null,ownerId:string,versionId:string):Promise<PedagogicalBinding>{
 await currentActor(store,a);const [v]=await store.execute(sql`SELECT v.id,v.template_id,v.number,v.sha256,v.config,t.centre_id,r.id review_id,r.note,r.created_at reviewed_at FROM pedagogical_template_versions v JOIN pedagogical_templates t ON t.id=v.template_id JOIN users o ON o.id=t.owner_id JOIN pedagogical_template_reviews r ON r.version_id=v.id WHERE v.id=${versionId} AND ${eligible(centre,ownerId)} FOR SHARE OF t,o`);
 if(!v)throw new LibraryError(404,'Plantilla aprobada no disponible para el responsable y centro del asistente.');
 return pedagogicalBindingSchema.parse({policy:'template-binding-v1',templateId:v.template_id,versionId:v.id,number:v.number,sha256:v.sha256,centreId:v.centre_id,config:v.config,rubric:{revision:'pedagogical-rubric-v1',anchors:[...rubricAnchors]},review:{id:v.review_id,decision:'APPROVE',note:v.note,date:new Date(String(v.reviewed_at)).toISOString()}});
}
/** Only previous server snapshots from this assistant may be retained/restored. Request snapshots are never trusted. */
export async function resolveBinding(store:Store,a:Principal,centre:string|null,ownerId:string,requested:string|null|undefined,previous:PedagogicalBinding|null|undefined){
 await currentActor(store,a);
 if(requested===null)return null;
 if(requested===undefined||requested===previous?.versionId){if(previous&&previous.centreId!==centre)throw new LibraryError(409,'Retira el vínculo anterior o selecciona una plantilla del nuevo centro.');return previous??null;}
 return selectedBinding(store,a,centre,ownerId,requested);
}
export async function bindingSelection(a:Principal,centre:string|null,assistantId?:string,versionId?:string){return db.transaction(async tx=>{
 await currentActor(tx,a);let ownerId=a.id;if(assistantId){const [row]=await tx.execute(sql`SELECT created_by_id,centre_id FROM assistants WHERE id=${assistantId} FOR SHARE`);if(!row||!canManageResource(a,{ownerId:String(row.created_by_id),centreId:row.centre_id as string|null}))throw new LibraryError(404,'Asistente no disponible.');if(row.centre_id!==null&&row.centre_id!==centre)throw new LibraryError(409,'El centro del asistente ha cambiado; recarga.');ownerId=String(row.created_by_id);}else if(a.role!=='ADMIN'&&centre!==a.centreId)throw new LibraryError(403,'Centro no autorizado.');
 if(versionId)return {binding:await selectedBinding(tx,a,centre,ownerId,versionId)};
 const options=await tx.execute(sql`SELECT v.id version_id,v.template_id,v.number,v.config->>'title' title,v.config->>'family' family,v.sha256 FROM pedagogical_template_versions v JOIN pedagogical_templates t ON t.id=v.template_id JOIN users o ON o.id=t.owner_id JOIN pedagogical_template_reviews r ON r.version_id=v.id WHERE ${eligible(centre,ownerId)} ORDER BY v.created_at DESC,v.id LIMIT 101`);return {options:options.slice(0,100),limited:options.length>100};
});}
