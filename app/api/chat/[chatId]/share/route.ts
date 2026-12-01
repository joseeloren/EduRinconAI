import { auth } from '@/auth';
import { db } from '@/db';
import { chats } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { ownedChat } from '@/lib/auth/access';
export async function POST(request: Request, { params }: { params: Promise<{ chatId: string }> }) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { chatId } = await params;
    if (!await ownedChat(session.user, chatId)) return Response.json({ error: 'Conversación no disponible' }, { status: 404 });
    const body = await request.json().catch(() => null);
    if (body?.isPublic !== false) return Response.json({ error: 'La publicación de conversaciones está deshabilitada hasta disponer de copias anonimizadas.' }, { status: 403 });
    await db.update(chats).set({ isPublic: 0 }).where(eq(chats.id, chatId));
    return Response.json({ success: true });
}
