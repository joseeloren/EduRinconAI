import { auth } from '@/auth';
import { accessibleAssistant } from '@/lib/auth/access';
import { updateAssistant, deleteAssistant, AssistantError } from '@/lib/assistants/manage';
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const assistant = await accessibleAssistant(session.user, (await params).id, 'edit');
    return assistant ? Response.json(assistant) : Response.json({ error: 'Recurso no disponible' }, { status: 404 });
}
export async function PUT(request: Request, { params }: Context) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    try { return Response.json(await updateAssistant(session.user, (await params).id, await request.json())); }
    catch (error) { return Response.json({ error: error instanceof AssistantError ? error.message : 'Solicitud inválida' }, { status: error instanceof AssistantError ? error.status : 400 }); }
}
export async function DELETE(_request: Request, { params }: Context) {
    const session = await auth();
    if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    try { await deleteAssistant(session.user, (await params).id); return Response.json({ success: true }); }
    catch (error) { return Response.json({ error: error instanceof AssistantError ? error.message : 'No se pudo eliminar' }, { status: error instanceof AssistantError ? error.status : 500 }); }
}
