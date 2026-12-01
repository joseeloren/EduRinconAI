import { versionHistory } from '@/lib/assistants/versions';
import { VersionPanel } from '@/components/assistants/version-panel';
import { FeedbackSummary } from '@/components/assistants/feedback-summary';
import { accessibleAssistant, canManageResource } from '@/lib/auth/access';
import { reviewerOptions, setAssistantReviewer } from '@/lib/assistants/reviewers';
import { revalidatePath } from 'next/cache';
import { updateAssistant, deleteAssistant } from '@/lib/assistants/manage';
import { redirect } from '@/i18n/navigation';
import { auth } from '@/auth';
import { db } from '@/db';
import { assistants } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AssistantForm } from '@/components/assistants/assistant-form';
import { StudentAssignment } from '@/components/assistants/student-assignment';
import { KnowledgeManager } from '@/components/assistants/knowledge-manager';

import type { AssistantFormData } from '@/components/assistants/assistant-form';
import { Button } from '@/components/ui/button';
import { DeleteAssistantButton } from '@/components/assistants/delete-assistant-button';
import { Link } from '@/i18n/navigation';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import { Navbar } from '@/components/ui/navbar';
import { getTranslations } from 'next-intl/server';

interface PageProps {
    params: Promise<{
        id: string;
        locale: string;
    }>;
}

export default async function AssistantManagementPage({ params }: PageProps) {
    const { id, locale } = await params;
    const session = await auth();

    if (!session || !session.user || session.user.role === 'STUDENT') {
        redirect({ href: '/login', locale });
        return;
    }

    const assistant = await db.query.assistants.findFirst({
        where: eq(assistants.id, id),
        with: {
            creator: {
                columns: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
        },
    });

    if (!assistant) {
        redirect({ href: '/teacher', locale });
        return;
    }

    // Check permissions
    if (!await accessibleAssistant(session.user, id, 'edit')) {
        redirect({ href: '/teacher', locale });
        return;
    }
    const canManage = canManageResource(session.user, { ownerId: assistant.createdById, centreId: assistant.centreId });
    const reviewers = session.user.role === 'ADMIN' && assistant.centreId
        ? await reviewerOptions(session.user, id, assistant.centreId)
        : null;
    const availableReviewers = reviewers?.filter(r => !r.assigned && r.id !== assistant.createdById) ?? [];

    async function changeReviewer(formData: FormData) {
        'use server';
        const session = await auth();
        if (!session?.user) throw new Error('Sesión no autorizada.');
        const action = formData.get('action');
        if (action !== 'grant' && action !== 'revoke') throw new Error('Acción no válida.');
        await setAssistantReviewer(session.user, id, formData.get('teacherId'), action === 'grant');
        revalidatePath(`/${locale}/teacher/assistants/${id}`);
    }

    async function handleUpdateAssistant(data: AssistantFormData) {
        'use server';

        const session = await auth();
        if (!session?.user) {
            throw new Error('Not authenticated');
        }

        await updateAssistant(session.user, id, data);

        redirect({ href: '/teacher', locale });
    }

    async function handleDeleteAssistant() {
        'use server';

        const session = await auth();
        if (!session?.user) {
            throw new Error('Not authenticated');
        }

        await deleteAssistant(session.user, id);

        redirect({ href: '/teacher', locale });
    }

    const history=await versionHistory(session.user,id);
    const latest=history.versions.find(v=>v.id===assistant.latestVersionId);
    const t = await getTranslations('assistantManagement');

    return (
        <>
            <Navbar user={session.user} />
            <div className="container max-w-6xl py-8 mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <Link href="/teacher">
                        <Button variant="ghost" size="sm" className="mb-4">
                            <ArrowLeft className="h-4 w-4 mr-2" />
                            {t('backToDashboard')}
                        </Button>
                    </Link>
                    <div className="flex items-start justify-between">
                        <div>
                            <h1 className="text-3xl font-bold">{assistant.name}</h1>
                            {assistant.description && (
                                <p className="text-muted-foreground mt-2">{assistant.description}</p>
                            )}
                            <div className="mt-4 text-sm text-muted-foreground">
                                {t('createdBy')} {assistant.creator.name}
                            </div>
                        </div>
                        {canManage && <DeleteAssistantButton
                            assistantId={assistant.id}
                            assistantName={assistant.name}
                            onDelete={handleDeleteAssistant}
                        />}
                        <Link href={`/chat/${assistant.id}`}>
                            <Button variant="outline" size="sm" className="ml-2">
                                <MessageSquare className="h-4 w-4 mr-2" />
                                {t('testChat')}
                            </Button>
                        </Link>
                    </div>
                </div>

                <VersionPanel initial={history} admin={session.user.role==='ADMIN'} canManage={canManage} />
                {reviewers && <section className="mb-6 space-y-3 rounded-xl border p-5">
                    <h2 className="text-xl font-semibold">Docentes revisores</h2>
                    <p>Los docentes asignados pueden editar, probar y publicar desde su cuenta, gestionar documentos y cambiar las asignaciones del asistente.</p>
                    <ul className="space-y-2">
                        {reviewers.filter(r => r.assigned).map(r => <li key={r.id}>
                            <form action={changeReviewer} className="flex items-center gap-3">
                                <input type="hidden" name="teacherId" value={r.id} />
                                <span>{r.name} · {r.username}</span>
                                <Button variant="outline" name="action" value="revoke">Retirar permiso</Button>
                            </form>
                        </li>)}
                    </ul>
                    <form action={changeReviewer} className="flex flex-wrap items-end gap-3">
                        <label className="grid gap-1">Docente aprobado del centro
                            <select name="teacherId" required defaultValue="" className="rounded border p-2">
                                <option value="" disabled>Selecciona un docente</option>
                                {availableReviewers.map(r =>
                                    <option key={r.id} value={r.id}>{r.name} · {r.username}</option>
                                )}
                            </select>
                        </label>
                        <Button name="action" value="grant" disabled={!availableReviewers.length}>Asignar revisor</Button>
                    </form>
                </section>}
                {canManage && <FeedbackSummary assistantId={id} />}
                {/* Tabs */}
                <Tabs defaultValue="info" className="space-y-6">
                    <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="info">{t('tabInfo')}</TabsTrigger>
                        <TabsTrigger value="knowledge">{t('tabDocuments')}</TabsTrigger>
                        <TabsTrigger value="students">{locale==='en'?'Assignments':'Asignaciones'}</TabsTrigger>
                    </TabsList>

                    {/* Information Tab */}
                    <TabsContent value="info">
                        <div className="w-full">
                            <AssistantForm canChooseCentre={session.user.role === 'ADMIN'} delegatedReview={!canManage}
                                initialData={{
                                    ...latest?.config,
                                    id: assistant.id,
                                    baseVersionId: assistant.latestVersionId,
                                    centreId: assistant.centreId,
                                    courseId: assistant.courseId,
                                    activityId: assistant.activityId,
                                    name: assistant.name,
                                    description: assistant.description || '',
                                    systemPrompt: assistant.systemPrompt,
                                    temperature: assistant.temperature / 100,
                                    isPublic: assistant.isPublic === 1,
                                    avatar: assistant.avatar || undefined,
                                }}
                                onSubmit={handleUpdateAssistant}
                                isEditing
                                currentUserId={session.user.id}
                            />
                        </div>
                    </TabsContent>                    {/* Knowledge Tab */}
                    <TabsContent value="knowledge">
                        <KnowledgeManager assistantId={id} />
                    </TabsContent>

                    {/* Students Tab */}
                    <TabsContent value="students">
                        <Card>
                            <CardHeader>
                                <CardTitle>{locale==='en'?'Assign students and groups':'Asignar estudiantes y grupos'}</CardTitle>
                                <CardDescription>
                                    {locale==='en'?'Add or remove access assignments.':'Añade o retira asignaciones de acceso.'}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <StudentAssignment assistantId={id} />
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </>
    );
}
