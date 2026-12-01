import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { db } from '@/db';
import { centres, courses } from '@/db/schema';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
const input = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('centre'), name: z.string().trim().min(1).max(120) }),
    z.object({ kind: z.literal('course'), name: z.string().trim().min(1).max(120), centreId: z.string().uuid() }),
]);
export async function POST(request: Request) {
    const session = await auth();
    if (session?.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Revisa el nombre y el centro seleccionado' }, { status: 400 });
    try {
        const data = parsed.data;
        if (data.kind === 'centre') {
            await db.insert(centres).values({ name: data.name });
        } else {
            if (!await db.query.centres.findFirst({ where: eq(centres.id, data.centreId) })) return NextResponse.json({ error: 'Centro inexistente' }, { status: 400 });
            const duplicate = await db.query.courses.findFirst({ where: and(eq(courses.centreId, data.centreId), eq(courses.name, data.name)) });
            if (duplicate) return NextResponse.json({ error: 'Ese curso ya existe en el centro' }, { status: 409 });
            await db.insert(courses).values({ name: data.name, centreId: data.centreId });
        }
        return NextResponse.json({ success: true }, { status: 201 });
    } catch { return NextResponse.json({ error: 'No se pudo crear; comprueba que el nombre no esté repetido' }, { status: 409 }); }
}
