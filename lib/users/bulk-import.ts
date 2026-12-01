import { createHmac } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { centres, courses, csvUserImports, users } from '@/db/schema';
import { CSV_MAX_BYTES, inspectCsv } from './bulk-csv';

export const bulkInput=z.object({
    mode:z.enum(['preview','import']),centreId:z.string().uuid(),defaultCourseId:z.string().uuid().optional(),
    approve:z.boolean().default(false),importId:z.string().uuid(),csv:z.string().min(1).max(CSV_MAX_BYTES),
}).strict();
export type BulkInput=z.infer<typeof bulkInput>;
export class BulkError extends Error {
    constructor(public status:number,message:string,public preview?:ReturnType<typeof inspectCsv>['preview']){super(message);}
}
async function inspect(database:Pick<typeof db,'select'>,input:BulkInput,lock=false) {
    const centreQuery=database.select({id:centres.id}).from(centres).where(eq(centres.id,input.centreId));
    const centre=await(lock?centreQuery.for('share'):centreQuery);
    if(!centre.length)throw new BulkError(400,'El centro seleccionado no existe.');
    const courseQuery=database.select({id:courses.id,name:courses.name}).from(courses).where(eq(courses.centreId,input.centreId));
    const catalogue=await(lock?courseQuery.for('share'):courseQuery);
    if(input.defaultCourseId&&!catalogue.some(course=>course.id===input.defaultCourseId))throw new BulkError(400,'El curso predeterminado no pertenece al centro.');
    let parsed:ReturnType<typeof inspectCsv>;
    try {parsed=inspectCsv(input.csv,{centreId:input.centreId,defaultCourseId:input.defaultCourseId,courses:catalogue,occupied:new Set()});}
    catch(error){throw new BulkError(400,error instanceof Error?error.message:'CSV inválido.');}
    const usernames=[...new Set(parsed.preview.rows.map(row=>row.username).filter(Boolean))];
    const existing=usernames.length?await database.select({username:users.username,email:users.email}).from(users).where(or(inArray(sql`lower(${users.username})`,usernames),inArray(users.email,usernames.map(name=>`${name}@users.invalid`)))):[];
    const occupied=new Set<string>();
    for(const user of existing){if(user.username)occupied.add(user.username.toLowerCase());for(const name of usernames)if(user.email===`${name}@users.invalid`)occupied.add(name);}
    return inspectCsv(input.csv,{centreId:input.centreId,defaultCourseId:input.defaultCourseId,courses:catalogue,occupied});
}
export async function previewUsers(input:BulkInput) {return (await inspect(db,input)).preview;}
export async function importUsers(actorId:string,input:BulkInput) {
    const secret=process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
    if(!secret)throw new BulkError(503,'No está disponible la configuración segura de importación.');
    const digest=createHmac('sha256',secret).update(JSON.stringify([actorId,input.centreId,input.defaultCourseId??null,input.approve,input.csv])).digest('hex');
    return db.transaction(async tx=>{
        await tx.execute(sql`SELECT pg_advisory_xact_lock(5073, hashtext(${input.importId}))`);
        const [previous]=await tx.select().from(csvUserImports).where(eq(csvUserImports.id,input.importId));
        if(previous){
            if(previous.actorId!==actorId||previous.digest!==digest)throw new BulkError(409,'La revisión ha cambiado. Revisa de nuevo el archivo antes de importarlo.');
            return {importId:previous.id,created:previous.rowCount,approvalStatus:previous.approved?'APPROVED':'PENDING',replayed:true};
        }
        const {preview,candidates}=await inspect(tx,input,true);
        if(!preview.valid)throw new BulkError(422,'Corrige todas las filas y vuelve a revisar el archivo.',preview);
        const values=[];
        for(const candidate of candidates){
            const {password,...data}=candidate;
            values.push({...data,mustChangePassword:data.role==='STUDENT',passwordHash:await bcrypt.hash(password,12),email:`${data.username}@users.invalid`,approvalStatus:input.approve?'APPROVED':'PENDING'});
        }
        await tx.insert(users).values(values);
        await tx.insert(csvUserImports).values({id:input.importId,actorId,centreId:input.centreId,digest,approved:input.approve,rowCount:values.length});
        return {importId:input.importId,created:values.length,approvalStatus:input.approve?'APPROVED':'PENDING',replayed:false};
    });
}
