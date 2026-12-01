import { auth } from '@/auth';
import { db } from '@/db';
import { systemPrompts, centres } from '@/db/schema';
import { eq, or, and, desc } from 'drizzle-orm';
import { z } from 'zod';
const input = z.object({ title: z.string().trim().min(1).max(255), content: z.string().trim().min(1).max(30000), isShared: z.boolean().optional(), centreId: z.string().uuid().optional() });
export async function GET(_request: Request) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const actor = session.user;
    if (!['ADMIN', 'TEACHER'].includes(actor.role)) return Response.json({ error: 'Forbidden' }, { status: 403 });
    if (actor.role !== 'ADMIN' && !actor.centreId) return Response.json([]);
    const where = actor.role === 'ADMIN' ? undefined : and(eq(systemPrompts.centreId, actor.centreId!), or(eq(systemPrompts.teacherId, actor.id), eq(systemPrompts.isShared, 1)));
    return Response.json(await db.select().from(systemPrompts).where(where).orderBy(desc(systemPrompts.createdAt)));
}
export async function POST(request: Request) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const actor = session.user;
    if (!['ADMIN', 'TEACHER'].includes(actor.role) || (actor.role !== 'ADMIN' && !actor.centreId)) return Response.json({ error: 'Forbidden' }, { status: 403 });
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: 'Título o contenido no válido' }, { status: 400 });
    const data = parsed.data;
    if (actor.role !== 'ADMIN' && data.centreId && data.centreId !== actor.centreId) return Response.json({ error: 'Forbidden' }, { status: 403 });
    const centreId = actor.role === 'ADMIN' ? data.centreId ?? actor.centreId ?? null : actor.centreId!;
    if (centreId && !await db.query.centres.findFirst({ where: eq(centres.id, centreId) })) return Response.json({ error: 'Centro inválido' }, { status: 400 });
    const [prompt] = await db.insert(systemPrompts).values({ title: data.title, content: data.content, teacherId: actor.id, centreId, isShared: data.isShared ? 1 : 0 }).returning();
    return Response.json(prompt, { status: 201 });
}
