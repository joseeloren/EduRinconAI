import {z} from 'zod';
export const rubricAnchors=['1 · Insuficiente','2 · Parcial','3 · Adecuado','4 · Sólido','No observable'] as const;
export const templateConfig=z.object({title:z.string().trim().min(3).max(180),family:z.string().trim().min(2).max(120),purpose:z.string().trim().min(8).max(2000),content:z.string().trim().min(8).max(30000),changeNote:z.string().trim().min(8).max(2000),isShared:z.boolean(),criteria:z.array(z.object({name:z.string().trim().min(3).max(100),guidance:z.string().trim().min(8).max(500)}).strict()).min(2).max(12)}).strict().superRefine((v,ctx)=>{if(new Set(v.criteria.map(c=>c.name.toLocaleLowerCase('es'))).size!==v.criteria.length)ctx.addIssue({code:'custom',path:['criteria'],message:'Los criterios deben tener nombres distintos.'});});
export type TemplateConfig=z.infer<typeof templateConfig>;
export const createTemplate=z.object({centreId:z.string().uuid().nullable(),reviewerId:z.string().uuid().nullable(),config:templateConfig}).strict();
export const templateAction=z.discriminatedUnion('action',[
 z.object({action:z.literal('version'),baseVersionId:z.string().uuid(),reviewerId:z.string().uuid().nullable(),config:templateConfig}).strict(),
 z.object({action:z.literal('review'),versionId:z.string().uuid(),decision:z.enum(['APPROVE','REQUEST_CHANGES']),note:z.string().trim().min(8).max(4000)}).strict(),
 z.object({action:z.literal('archive'),archived:z.boolean()}).strict()
]);
export class LibraryError extends Error {constructor(public status:number,message:string){super(message);}}
