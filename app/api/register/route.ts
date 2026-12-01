import { NextResponse } from 'next/server';
import { db } from '@/db';
import { users, courses } from '@/db/schema';
import { registrationSchema } from '@/lib/auth/registration';
import { eq, and } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
export async function POST(request: Request) {
    const body = await request.json().catch(() => null);
    const parsed = registrationSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    const { password, ...data } = parsed.data;
    try {
        const course = await db.query.courses.findFirst({ where: and(eq(courses.id, data.courseId), eq(courses.centreId, data.centreId)) });
        if (!course) return NextResponse.json({ error: 'Selecciona un centro y un curso válidos' }, { status: 400 });
        const result = await db.insert(users).values({ ...data, mustChangePassword:data.role==='STUDENT', email: `${data.username}@users.invalid`, passwordHash: await bcrypt.hash(password, 12), approvalStatus: 'PENDING' }).onConflictDoNothing().returning({ id: users.id });
        if (!result.length) return NextResponse.json({ error: 'El nombre de usuario ya está ocupado' }, { status: 409 });
        return NextResponse.json({ message: 'Registro completado. Tu cuenta está pendiente de aprobación por el administrador.' }, { status: 201 });
    } catch { return NextResponse.json({ error: 'No se ha podido completar el registro' }, { status: 500 }); }
}
