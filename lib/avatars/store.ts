import {db} from '@/db';
import {avatarAssets,assistantVersions,users} from '@/db/schema';
import {and,eq,desc} from 'drizzle-orm';
import {accessibleAssistant,ownedChat,validId,type Principal} from '@/lib/auth/access';
import {AvatarError,validateAvatar} from './validate';
import {isApproved} from '@/lib/auth/registration';
import {z} from 'zod';
import {inspectVRoid} from './vroid-import';
export async function currentAvatarActor(actor:Principal){const row=await db.query.users.findFirst({where:eq(users.id,actor.id)});if(!row||!isApproved(row)||row.role!==actor.role||row.centreId!==actor.centreId)throw new AvatarError(403,'Sesión no autorizada.');return row;}
export async function avatarForSelection(actor:Principal,id:string,centreId:string|null,store:Pick<typeof db,'query'>=db){
 const asset=await store.query.avatarAssets.findFirst({where:eq(avatarAssets.id,id),columns:{id:true,ownerId:true,centreId:true,retired:true}});
 if(!asset||asset.ownerId!==actor.id||asset.centreId!==centreId||asset.retired)throw new AvatarError(404,'El modelo no está disponible en este centro y catálogo propio.');return asset;
}
export async function listAvatars(actor:Principal){await currentAvatarActor(actor);if(!['ADMIN','TEACHER'].includes(actor.role)||actor.role==='TEACHER'&&!actor.centreId)throw new AvatarError(403,'Solo docentes y administración.');return db.select({id:avatarAssets.id,name:avatarAssets.name,metadata:avatarAssets.metadata,centreId:avatarAssets.centreId,license:avatarAssets.license,provenance:avatarAssets.provenance,retired:avatarAssets.retired}).from(avatarAssets).where(and(eq(avatarAssets.ownerId,actor.id),eq(avatarAssets.retired,false),actor.role==='ADMIN'?undefined:eq(avatarAssets.centreId,actor.centreId!))).orderBy(desc(avatarAssets.createdAt));}
export async function uploadAvatar(actor:Principal,file:File,fields:unknown){
 await currentAvatarActor(actor);if(!['ADMIN','TEACHER'].includes(actor.role)||actor.role==='TEACHER'&&!actor.centreId)throw new AvatarError(403,'Solo docentes con centro y administración.');
 const input=z.object({name:z.string().trim().min(1).max(160),provenance:z.string().trim().min(8).max(1000),license:z.string().trim().min(3).max(500),confirmed:z.literal('true'),centreId:z.string().uuid().nullable(),importSource:z.enum(['generic','vroid-studio']).default('generic')}).parse(fields);
 const centreId=actor.role==='ADMIN'?input.centreId:actor.centreId??null;if(actor.role!=='ADMIN'&&input.centreId!==centreId)throw new AvatarError(403,'Centro no autorizado.');
 const bytes=Buffer.from(await file.arrayBuffer()),validated=await validateAvatar(bytes,file.name);
 if(input.importSource==='vroid-studio'){
  if(!/\.vrm$/i.test(file.name)||validated.metadata.format!=='vrm')throw new AvatarError(422,'VRoid Studio requiere una exportación .vrm, no un GLB renombrado.');
  try{const info=inspectVRoid(bytes);Object.assign(validated.metadata,{importSource:'vroid-studio',vrmVersion:info.version,vrmTitle:info.title,vrmAuthors:info.authors});}catch(e){throw new AvatarError(422,e instanceof Error?e.message:'Metadatos VRM no válidos.');}
 }
 await currentAvatarActor(actor);
 const [row]=await db.insert(avatarAssets).values({ownerId:actor.id,centreId,name:input.name,bytes,...validated,provenance:input.provenance,license:input.license}).returning({id:avatarAssets.id,name:avatarAssets.name,metadata:avatarAssets.metadata});return row;
}
export async function readAvatar(actor:Principal,id:string,scope:{assistantId?:string;versionId?:string;chatId?:string;metadata?:boolean}){
 if(!validId(id))throw new AvatarError(404,'Modelo no disponible.');await currentAvatarActor(actor);
 const row=await db.query.avatarAssets.findFirst({where:eq(avatarAssets.id,id),columns:{bytes:false}});if(!row)throw new AvatarError(404,'Modelo no disponible.');
 const deliver=async()=>{if(scope.metadata)return {...row,bytes:Buffer.alloc(0)};const [data]=await db.select({bytes:avatarAssets.bytes}).from(avatarAssets).where(eq(avatarAssets.id,id));if(!data)throw new AvatarError(404,'Modelo no disponible.');return {...row,bytes:data.bytes};};
 const owner=await db.query.users.findFirst({where:eq(users.id,row.ownerId)});if(!owner||!isApproved(owner)||owner.role!=='ADMIN'&&(owner.role!=='TEACHER'||owner.centreId!==row.centreId))throw new AvatarError(404,'Modelo no disponible.');
 if(!scope.assistantId&&!scope.versionId&&!scope.chatId&&row.ownerId===actor.id&&(actor.role==='ADMIN'||row.centreId===(actor.centreId??null))&&['TEACHER','ADMIN'].includes(actor.role))return deliver();
 if(!validId(scope.assistantId)||!validId(scope.versionId)||!await accessibleAssistant(actor,scope.assistantId))throw new AvatarError(404,'Modelo no disponible.');
 const version=await db.query.assistantVersions.findFirst({where:and(eq(assistantVersions.id,scope.versionId),eq(assistantVersions.assistantId,scope.assistantId))});
 const assistant=await accessibleAssistant(actor,scope.assistantId);const presentation=version?.config.avatarPresentation;
 const chat=scope.chatId?await ownedChat(actor,scope.chatId,scope.assistantId):null;
 const chosen=chat?.assistantVersionId??(actor.role==='STUDENT'?assistant?.publishedVersionId:assistant?.latestVersionId);
 const managed=actor.role!=='STUDENT'&&Boolean(await accessibleAssistant(actor,scope.assistantId,'manage'));
 if(!version||!assistant||!managed&&chosen!==version.id||(scope.chatId&&!chat)||presentation?.assetId!==id||presentation.model!=='asset'||row.centreId!==version.config.centreId)throw new AvatarError(404,'Modelo no disponible.');
 return deliver(); // Retiring removes selection, not immutable versions that already refer to it.
}
