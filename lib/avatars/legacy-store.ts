import {db} from '@/db';
import {avatarLegacyImports,avatarLegacyAdoptions,avatarLegacyCorrections,avatarAssets,users,centres} from '@/db/schema';
import {eq,and,desc} from 'drizzle-orm';
import {currentAvatarActor} from './store';
import {AvatarError,validateAvatar} from './validate';
import {isApproved} from '@/lib/auth/registration';
import type {Principal} from '@/lib/auth/access';
import {z} from 'zod';
import {visualReviewFor} from './visual-review';
export async function legacyAdmin(actor:Principal){await currentAvatarActor(actor);if(actor.role!=='ADMIN')throw new AvatarError(403,'Solo administración.');}
export async function legacyCatalogue(actor:Principal){
 await legacyAdmin(actor);const rows=await db.query.avatarLegacyImports.findMany({columns:{original:false,candidate:false}}),adoptions=await db.query.avatarLegacyAdoptions.findMany();
 const corrections=await db.query.avatarLegacyCorrections.findMany({columns:{candidate:false},orderBy:[desc(avatarLegacyCorrections.createdAt),desc(avatarLegacyCorrections.id)]});
 return rows.map(r=>{const history=corrections.filter(c=>c.legacyId===r.id).map(c=>({...c,visualReview:visualReviewFor(r.sourceName,r.sha256,c.sha256)})),correction=history[0]??null;return {...r,corrections:history,correctionId:correction?.id??null,visualReview:visualReviewFor(r.sourceName,r.sha256,correction?.sha256??r.candidateSha256),candidateSha256:correction?.sha256??r.candidateSha256,candidateMetadata:correction?.metadata??r.candidateMetadata,adoption:adoptions.find(a=>a.legacyId===r.id)??null};});
}
export async function legacyCandidateDownload(actor:Principal,id:string,revision?:string){
 await legacyAdmin(actor);const row=await db.query.avatarLegacyImports.findFirst({where:eq(avatarLegacyImports.id,id),columns:{original:false,candidate:false}});if(!row)throw new AvatarError(404,'Copia no disponible.');
 const correction=await db.query.avatarLegacyCorrections.findFirst({where:and(eq(avatarLegacyCorrections.legacyId,id),revision?eq(avatarLegacyCorrections.id,revision):undefined),orderBy:[desc(avatarLegacyCorrections.createdAt),desc(avatarLegacyCorrections.id)]});if(!correction)throw new AvatarError(404,'Copia no disponible.');
 const validation=await validateAvatar(correction.candidate,row.sourceName);if(validation.sha256!==correction.sha256)throw new AvatarError(422,'Huella no válida.');
 return {...correction,sourceName:row.sourceName};
}
export async function legacyOriginal(actor:Principal,name:string){await currentAvatarActor(actor);const row=await db.query.avatarLegacyImports.findFirst({where:eq(avatarLegacyImports.sourceName,name),columns:{original:false,candidate:false}});if(!row||actor.role!=='ADMIN'&&(actor.role!=='TEACHER'||row.originalOwnerId!==actor.id||!actor.centreId||row.centreId!==actor.centreId))throw new AvatarError(404,'Original no disponible.');const [binary]=await db.select({original:avatarLegacyImports.original}).from(avatarLegacyImports).where(eq(avatarLegacyImports.id,row.id));return {...row,original:binary.original};}
export async function adoptLegacy(actor:Principal,id:string,input:unknown){
 await legacyAdmin(actor);const fields=z.object({ownerId:z.string().uuid(),centreId:z.string().uuid().nullable(),name:z.string().trim().min(1).max(160),license:z.string().trim().min(3).max(500),provenance:z.string().trim().min(8).max(1000),permissionNote:z.string().trim().min(20).max(1000),correctionId:z.string().uuid().nullable().optional(),confirmed:z.literal(true)}).parse(input);
 return db.transaction(async tx=>{
  // The unique adoption and transaction make retries safe without altering originals.
  const previous=await tx.query.avatarLegacyAdoptions.findFirst({where:eq(avatarLegacyAdoptions.legacyId,id)});if(previous)throw new AvatarError(409,'Este original ya tiene una copia incorporada al catálogo.');
  const row=await tx.query.avatarLegacyImports.findFirst({where:eq(avatarLegacyImports.id,id),columns:{original:false}});if(!row)throw new AvatarError(404,'Original no disponible.');
  const correction=fields.correctionId?await tx.query.avatarLegacyCorrections.findFirst({where:and(eq(avatarLegacyCorrections.id,fields.correctionId),eq(avatarLegacyCorrections.legacyId,id))}):null;
  if(fields.correctionId&&!correction)throw new AvatarError(422,'Revisión no disponible para este original.');
  const candidate=correction?.candidate??row.candidate,candidateSha=correction?.sha256??row.candidateSha256;
  if(!candidate)throw new AvatarError(422,'Sin candidato técnicamente válido. Conserva el original y revisa el informe.');
  const owner=await tx.query.users.findFirst({where:eq(users.id,fields.ownerId)});if(!owner||!isApproved(owner)||!['ADMIN','TEACHER'].includes(owner.role)||owner.role==='TEACHER'&&(!fields.centreId||owner.centreId!==fields.centreId))throw new AvatarError(422,'El responsable debe estar aprobado y pertenecer al centro indicado.');
  if(fields.centreId&&!await tx.query.centres.findFirst({where:eq(centres.id,fields.centreId)}))throw new AvatarError(422,'Centro no disponible.');
  const validation=await validateAvatar(candidate,row.sourceName);if(validation.sha256!==candidateSha)throw new AvatarError(422,'La huella del candidato no coincide.');
  const [asset]=await tx.insert(avatarAssets).values({ownerId:owner.id,centreId:fields.centreId,name:fields.name,bytes:candidate,...validation,license:fields.license,provenance:fields.provenance+'\nOriginal '+row.sourceName+' · SHA-256 '+row.sha256+(correction?' · Revisión '+correction.id+' · SHA-256 copia '+correction.sha256:'')}).returning({id:avatarAssets.id});
  await tx.insert(avatarLegacyAdoptions).values({legacyId:row.id,assetId:asset.id,reviewerId:actor.id,permissionNote:fields.permissionNote});return asset;
 });
}
