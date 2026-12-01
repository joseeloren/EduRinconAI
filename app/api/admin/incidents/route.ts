import { auth } from '@/auth';
import { db } from '@/db';
import { operationalIncidents } from '@/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import { incidentInput, resolveInput } from '@/lib/operations/validation';

async function administrator() {
    const session=await auth();
    return session?.user?.role==='ADMIN' ? session.user : null;
}
const failure=() => Response.json({error:'No se pudo completar la operación.'},{status:503});
const privateHeaders={'Cache-Control':'private, no-store'};
export async function GET() {
    if(!await administrator())return Response.json({error:'No autorizado'},{status:403});
    try {
        const incidents=await db.select().from(operationalIncidents).orderBy(desc(operationalIncidents.createdAt)).limit(100);
        return Response.json({incidents}, {headers:privateHeaders});
    } catch { return failure(); }
}
export async function POST(request: Request) {
    const user=await administrator();
    if(!user)return Response.json({error:'No autorizado'},{status:403});
    const input=incidentInput.safeParse(await request.json().catch(()=>null));
    if(!input.success)return Response.json({error:'Revisa el título y la descripción (máximo 160 y 2000 caracteres).'}, {status:400});
    try {
        const [incident]=await db.insert(operationalIncidents).values({...input.data,createdById:user.id}).returning();
        return Response.json({incident},{status:201,headers:privateHeaders});
    } catch { return failure(); }
}
export async function PATCH(request: Request) {
    if(!await administrator())return Response.json({error:'No autorizado'},{status:403});
    const input=resolveInput.safeParse(await request.json().catch(()=>null));
    if(!input.success)return Response.json({error:'Indica la incidencia y una resolución de 3 a 2000 caracteres.'},{status:400});
    try {
        const [incident]=await db.update(operationalIncidents).set({status:'RESOLVED',resolution:input.data.resolution,resolvedAt:new Date()}).where(and(eq(operationalIncidents.id,input.data.id),eq(operationalIncidents.status,'OPEN'))).returning();
        if(!incident)return Response.json({error:'La incidencia no existe o ya está resuelta.'},{status:409});
        return Response.json({incident},{headers:privateHeaders});
    } catch { return failure(); }
}
