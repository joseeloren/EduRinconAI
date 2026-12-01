import { accessibleAssistant } from '@/lib/auth/access';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { db } from '@/db';
import { users, courses } from '@/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ADMIN_USERNAME, registrationSchema, passwordSchema } from '@/lib/auth/registration';
const publicColumns = { id: true, name: true, email: true, username: true, role: true, approvalStatus: true, centreId: true, courseId: true, createdAt: true } as const;
export async function GET(request: Request) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: 'Acceso denegado' }, { status: 401 });
    if (!['ADMIN', 'TEACHER'].includes(session.user.role)) return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
    const role = new URL(request.url).searchParams.get('role');
    if (role && !['ADMIN', 'TEACHER', 'STUDENT'].includes(role)) return NextResponse.json({ error: 'Rol inválido' }, { status: 400 });
    const assistantId = new URL(request.url).searchParams.get('assistantId');
    if (assistantId) {
        const assistant = await accessibleAssistant(session.user, assistantId, 'edit');
        if (!assistant) return NextResponse.json({ error: 'Recurso no disponible' }, { status: 404 });
        if (!assistant.centreId) return NextResponse.json([]);
        return NextResponse.json(await db.query.users.findMany({ columns: { id: true, name: true, email: true, username: true }, where: and(eq(users.role, 'STUDENT'), eq(users.approvalStatus, 'APPROVED'), eq(users.centreId, assistant.centreId),assistant.courseId?eq(users.courseId,assistant.courseId):undefined) }));
    }
    if (session.user.role === 'TEACHER') {
        if (!session.user.centreId) return NextResponse.json([]);
        return NextResponse.json(await db.query.users.findMany({ columns: { id: true, name: true, email: true, username: true }, where: and(eq(users.role, 'STUDENT'), eq(users.approvalStatus, 'APPROVED'), eq(users.centreId, session.user.centreId!)) }));
    }
    return NextResponse.json(await db.query.users.findMany({ columns: publicColumns, where: role ? eq(users.role, role as 'ADMIN' | 'TEACHER' | 'STUDENT') : undefined }));
}
export async function POST(request: Request) {
    const session = await auth();
    if (session?.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
    const parsed = registrationSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    const { password, ...data } = parsed.data;
    if (!await db.query.courses.findFirst({ where: and(eq(courses.id, data.courseId), eq(courses.centreId, data.centreId)) })) return NextResponse.json({ error: 'Centro o curso inválido' }, { status: 400 });
    const result = await db.insert(users).values({ ...data, mustChangePassword:data.role==='STUDENT', email: `${data.username}@users.invalid`, passwordHash: await bcrypt.hash(password, 12), approvalStatus: 'APPROVED' }).onConflictDoNothing().returning({ id: users.id });
    return result.length ? NextResponse.json(result[0], { status: 201 }) : NextResponse.json({ error: 'Usuario ocupado' }, { status: 409 });
}
const updateSchema = z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(80), role: z.enum(['TEACHER', 'STUDENT']), centreId: z.string().uuid(), courseId: z.string().uuid(), password: z.union([z.literal(''), passwordSchema]).optional() });
export async function PUT(request: Request) {
    const session = await auth();
    if (session?.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
    const parsed = updateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Revisa los datos. La contraseña debe tener al menos 8 caracteres.' }, { status: 400 });
    const { id, password, ...data } = parsed.data;
    const existing = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!existing) return NextResponse.json({ error: 'Usuario inexistente' }, { status: 404 });
    if (existing.username === ADMIN_USERNAME) return NextResponse.json({ error: 'La cuenta del administrador está protegida' }, { status: 400 });
    if (!await db.query.courses.findFirst({ where: and(eq(courses.id, data.courseId), eq(courses.centreId, data.centreId)) })) return NextResponse.json({ error: 'Centro o curso inválido' }, { status: 400 });
    await db.update(users).set({ ...data,mustChangePassword:data.role==='STUDENT'&&(Boolean(password)||existing.role!=='STUDENT'||existing.mustChangePassword), ...(password ? { passwordHash: await bcrypt.hash(password, 12),sessionVersion:sql`${users.sessionVersion}+1` } : {}), updatedAt: new Date() }).where(eq(users.id, id));
    return NextResponse.json({ success: true });
}
export async function PATCH(request: Request) {
    const session = await auth();
    if (session?.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
    const parsed = z.object({ id: z.string().uuid(), approvalStatus: z.enum(['APPROVED', 'REJECTED', 'PENDING']) }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 });
    const user = await db.query.users.findFirst({ where: eq(users.id, parsed.data.id) });
    if (!user) return NextResponse.json({ error: 'Usuario inexistente' }, { status: 404 });
    if (user.role === 'ADMIN' || user.username === ADMIN_USERNAME) return NextResponse.json({ error: 'La cuenta del administrador está protegida' }, { status: 400 });
    await db.update(users).set({ approvalStatus: parsed.data.approvalStatus, updatedAt: new Date() }).where(eq(users.id, user.id));
    return NextResponse.json({ success: true });
}
export async function DELETE(request: Request) {
    const session = await auth();
    if (session?.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
    const id = new URL(request.url).searchParams.get('id');
    if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    const user = await db.query.users.findFirst({ where: eq(users.id, id!) });
    if (!user) return NextResponse.json({ error: 'Usuario inexistente' }, { status: 404 });
    if (user.role === 'ADMIN' || user.username === ADMIN_USERNAME || id === session.user.id) return NextResponse.json({ error: 'La cuenta del administrador está protegida' }, { status: 400 });
    await db.delete(users).where(eq(users.id, id!));
    return NextResponse.json({ success: true });
}
