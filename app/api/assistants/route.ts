import { auth } from '@/auth';
import { db } from '@/db';
import { assistantScope, assistantSummaryColumns, listAccessibleAssistants } from '@/lib/auth/access';
import { createAssistant, AssistantError } from '@/lib/assistants/manage';
export async function GET(_request: Request) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const rows = session.user.role === 'STUDENT' ? await listAccessibleAssistants(session.user) : await db.query.assistants.findMany({ where: assistantScope(session.user) });
    return Response.json({ assistants: rows });
}
export async function POST(request: Request) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    try { return Response.json({ assistant: await createAssistant(session.user, await request.json()) }); }
    catch (error) { return Response.json({ error: error instanceof AssistantError ? error.message : 'No se pudo crear el asistente' }, { status: error instanceof AssistantError ? error.status : 400 }); }
}
