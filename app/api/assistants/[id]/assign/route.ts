import { auth } from '@/auth';
import { db } from '@/db';
import { assistantAccess, users } from '@/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { accessibleAssistant, validId } from '@/lib/auth/access';
import { isEligibleAssistantStudent } from '@/lib/auth/policy';
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const assistant = await accessibleAssistant(session.user, id, 'edit');
    if (!assistant) return Response.json({ error: 'Recurso no disponible' }, { status: 404 });
    const assignments = await db.query.assistantAccess.findMany({ where: eq(assistantAccess.assistantId, id), with: { user: { columns: { id: true, name: true, email: true, username: true, centreId: true, courseId: true, role: true, approvalStatus: true } } } });
    // Old assignments are never an exception to current centre/approval restrictions.
    return Response.json(assignments.map(({user,...item})=>{const active=isEligibleAssistantStudent(assistant,user);return {...item,active,user:active?{id:user.id,name:user.name,username:user.username}:{id:item.userId,name:'Asignación fuera del ámbito actual',username:null}};}),{headers:{'Cache-Control':'private, no-store'}});
}
export async function POST(request: Request, { params }: Context) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    if (!await accessibleAssistant(session.user, id, 'edit')) return Response.json({ error: 'Recurso no disponible' }, { status: 404 });
    const body = await request.json().catch(() => null);
    if (!validId(body?.studentId)) return Response.json({ error: 'Alumno inválido' }, { status: 400 });
    return db.transaction(async tx => {
        await tx.execute(sql`SELECT id FROM assistants WHERE id=${id} FOR UPDATE`);
        const assistant = await accessibleAssistant(session.user, id, 'edit', tx);
        if (!assistant) return Response.json({ error: 'Recurso no disponible' }, { status: 404 });
        const student = await tx.query.users.findFirst({ where: eq(users.id, body.studentId) });
        if (!student || !isEligibleAssistantStudent(assistant, student)) return Response.json({ error: 'Alumno no disponible en este centro' }, { status: 403 });
        const existing = await tx.query.assistantAccess.findFirst({ where: and(eq(assistantAccess.assistantId, id), eq(assistantAccess.userId, student.id)) });
        if (existing) return Response.json({ error: 'El alumno ya está asignado' }, { status: 409 });
        const [assignment] = await tx.insert(assistantAccess).values({ assistantId: id, userId: student.id, grantedById: session.user.id }).returning();
        return Response.json(assignment, { status: 201 });
    });
}
export async function DELETE(request: Request, { params }: Context) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    if (!await accessibleAssistant(session.user, id, 'edit')) return Response.json({ error: 'Recurso no disponible' }, { status: 404 });
    const studentId = new URL(request.url).searchParams.get('studentId');
    if (!validId(studentId)) return Response.json({ error: 'Alumno inválido' }, { status: 400 });
    return db.transaction(async tx => {
        await tx.execute(sql`SELECT id FROM assistants WHERE id=${id} FOR SHARE`);
        if (!await accessibleAssistant(session.user, id, 'edit', tx)) return Response.json({ error: 'Recurso no disponible' }, { status: 404 });
        await tx.delete(assistantAccess).where(and(eq(assistantAccess.assistantId, id), eq(assistantAccess.userId, studentId)));
        return Response.json({ success: true });
    });
}
