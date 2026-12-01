import {db} from '@/db';
import {personalVoices,users,centres,assistantVersions} from '@/db/schema';
import {and,eq,desc,sql} from 'drizzle-orm';
import {isApproved} from '@/lib/auth/registration';
import {ownedChat,validId,type Principal} from '@/lib/auth/access';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {personalVoiceId,PersonalVoiceError,type VoiceReference} from './personal-config';
import {normalizeReference} from './reference-audio';
type Store=Pick<typeof db,'query'|'execute'>;
export async function currentVoiceOwner(actor:Principal,store:Store=db){
 const user=await store.query.users.findFirst({where:eq(users.id,actor.id)});
 if(!user||!isApproved(user)||!['ADMIN','TEACHER'].includes(user.role)||user.role!==actor.role||user.centreId!==actor.centreId||user.role==='TEACHER'&&!user.centreId)throw new PersonalVoiceError(403,'Solo docentes aprobados con centro y administración.');
 return user;
}
export async function listPersonalVoices(actor:Principal,requested?:string|null){
 await currentVoiceOwner(actor);const centreId=actor.role==='ADMIN'?requested??null:actor.centreId!;
 if(requested&& !validId(requested)||actor.role!=='ADMIN'&&requested!=null&&requested!==centreId)throw new PersonalVoiceError(403,'Centro no autorizado.');
 return db.select({id:personalVoices.id,name:personalVoices.name,language:personalVoices.language,centreId:personalVoices.centreId,durationMs:personalVoices.durationMs,retiredAt:personalVoices.retiredAt}).from(personalVoices).where(and(eq(personalVoices.ownerId,actor.id),centreId?eq(personalVoices.centreId,centreId):sql`${personalVoices.centreId} IS NULL`)).orderBy(desc(personalVoices.createdAt));
}
export async function savePersonalVoice(actor:Principal,bytes:Buffer,fields:unknown,signal:AbortSignal){
 await currentVoiceOwner(actor);
 const input=z.object({name:z.string().trim().min(1).max(100),language:z.enum(['es','en']),transcript:z.string().trim().min(10).max(2000),centreId:z.string().uuid().nullable(),confirmed:z.literal('true')}).strict().parse(fields);
 if(actor.role!=='ADMIN'&&input.centreId!==actor.centreId)throw new PersonalVoiceError(403,'Centro no autorizado.');
 try{return await db.transaction(async tx=>{
  const [locked]=await tx.execute(sql`SELECT pg_try_advisory_xact_lock(701130,1) locked`);if(!locked.locked)throw new PersonalVoiceError(429,'Se está preparando otra voz. Inténtalo de nuevo en unos segundos.');
  await tx.execute(sql`SELECT id FROM users WHERE id=${actor.id} FOR SHARE`);await currentVoiceOwner(actor,tx);
  if(input.centreId&&!await tx.query.centres.findFirst({where:eq(centres.id,input.centreId)}))throw new PersonalVoiceError(400,'Centro inexistente.');
  const [count]=await tx.execute(sql`SELECT count(*)::int n FROM personal_voices WHERE owner_id=${actor.id}`);if(Number(count.n)>=20)throw new PersonalVoiceError(409,'Máximo 20 voces por propietario, incluidas las retiradas.');
  const normalized=await normalizeReference(bytes,signal);if(signal.aborted)throw new PersonalVoiceError(499,'Guardado cancelado.');
  await currentVoiceOwner(actor,tx);
  const [row]=await tx.insert(personalVoices).values({...normalized,ownerId:actor.id,centreId:input.centreId,name:input.name,language:input.language,transcript:input.transcript,sha256:createHash('sha256').update(normalized.bytes).digest('hex'),consentPolicy:'own-voice-v1'}).returning({id:personalVoices.id,name:personalVoices.name,language:personalVoices.language,durationMs:personalVoices.durationMs});return row;
 });}catch(error){if((error as {code?:string}).code==='23505'||(error as {cause?:{code?:string}}).cause?.code==='23505')throw new PersonalVoiceError(409,'Ya tienes una voz con ese nombre. Elige otro para conservar ambas muestras.');throw error;}
}
export async function ownedPersonalVoice(actor:Principal,id:string){
 await currentVoiceOwner(actor);if(!validId(id))throw new PersonalVoiceError(404,'Voz no disponible.');
 const row=await db.query.personalVoices.findFirst({where:and(eq(personalVoices.id,id),eq(personalVoices.ownerId,actor.id))});
 if(!row||actor.role!=='ADMIN'&&row.centreId!==actor.centreId)throw new PersonalVoiceError(404,'Voz no disponible.');return row;
}
export async function retirePersonalVoice(actor:Principal,id:string){
 await ownedPersonalVoice(actor,id);await db.transaction(async tx=>{await tx.execute(sql`SELECT id FROM users WHERE id=${actor.id} FOR SHARE`);await currentVoiceOwner(actor,tx);await tx.update(personalVoices).set({retiredAt:new Date()}).where(and(eq(personalVoices.id,id),sql`${personalVoices.retiredAt} IS NULL`));});
}
export async function personalVoiceForBinding(actor:Principal,id:string,centreId:string|null,newSelection:boolean,store:Store=db){
 if(!validId(id))throw new PersonalVoiceError(404,'Voz no disponible.');
 await store.execute(sql`SELECT id FROM personal_voices WHERE id=${id} FOR SHARE`);
 const row=await store.query.personalVoices.findFirst({where:eq(personalVoices.id,id),columns:{bytes:false,transcript:false}});
 if(!row||row.centreId!==centreId)throw new PersonalVoiceError(404,'Voz no disponible en este centro.');
 if(newSelection){await currentVoiceOwner(actor,store);if(row.ownerId!==actor.id||row.retiredAt)throw new PersonalVoiceError(404,'Elige una voz activa de tu biblioteca del centro.');}
 return row;
}
export async function referenceForChat(actor:Principal,chatId:string,voiceId:string,includeAudio=false):Promise<VoiceReference|undefined>{
 const id=personalVoiceId(voiceId);if(!id)throw new PersonalVoiceError(404,'Voz no disponible.');
 const chat=await ownedChat(actor,chatId);if(!chat?.assistantVersionId)throw new PersonalVoiceError(404,'Voz no disponible.');
 const version=await db.query.assistantVersions.findFirst({where:and(eq(assistantVersions.id,chat.assistantVersionId),eq(assistantVersions.assistantId,chat.assistantId))});
 const presentation=version?.config.avatarPresentation;
 if(presentation?.voiceSource!=='omnivoice'||presentation.voiceId!==voiceId)throw new PersonalVoiceError(404,'Voz no disponible.');
 const voice=await db.query.personalVoices.findFirst({where:eq(personalVoices.id,id),columns:{bytes:false,transcript:false}});
 if(!voice||voice.retiredAt||voice.centreId!==version!.config.centreId)throw new PersonalVoiceError(404,'Voz no disponible.');
 const owner=await db.query.users.findFirst({where:eq(users.id,voice.ownerId)});
 if(!owner||!isApproved(owner)||owner.role!=='ADMIN'&&(owner.role!=='TEACHER'||owner.centreId!==voice.centreId))throw new PersonalVoiceError(404,'Voz no disponible.');
 if(includeAudio){const data=await db.query.personalVoices.findFirst({where:eq(personalVoices.id,id),columns:{bytes:true,transcript:true}});if(!data)throw new PersonalVoiceError(404,'Voz no disponible.');return {audio:data.bytes.toString('base64'),sha256:voice.sha256,transcript:data.transcript,language:voice.language};}
}
