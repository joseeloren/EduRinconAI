import { auth } from '@/auth';
import { db } from '@/db';
import { systemPrompts } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { canManageResource, validId } from '@/lib/auth/access';
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    if (!validId(id)) return Response.json({ error: 'Recurso no disponible' }, { status: 404 });
    const prompt = await db.query.systemPrompts.findFirst({ where: eq(systemPrompts.id, id) });
    if (!prompt || !canManageResource(session.user, { ownerId: prompt.teacherId, centreId: prompt.centreId })) return Response.json({ error: 'Recurso no disponible' }, { status: 404 });
    await db.delete(systemPrompts).where(eq(systemPrompts.id, id));
    return Response.json({ success: true });
}
