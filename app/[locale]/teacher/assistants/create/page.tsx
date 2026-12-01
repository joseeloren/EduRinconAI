import { createAssistant } from '@/lib/assistants/manage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AssistantForm } from '@/components/assistants/assistant-form';
import { redirect } from '@/i18n/navigation';
import { auth } from '@/auth';
import { db } from '@/db';
import { assistants } from '@/db/schema';
import type { AssistantFormData } from '@/components/assistants/assistant-form';
import { Navbar } from '@/components/ui/navbar';
import { getTranslations } from 'next-intl/server';

export default async function CreateAssistantPage({ params }: { params: Promise<{ locale: string }> }) {
    const session = await auth();
    const { locale } = await params;

    if (!session || !session.user || !['TEACHER', 'ADMIN'].includes(session.user.role)) {
        redirect({ href: '/login', locale });
        return;
    }

    const t = await getTranslations('createPage');

    async function handleCreateAssistant(data: AssistantFormData) {
        'use server';

        const session = await auth();
        if (!session?.user) {
            throw new Error('Not authenticated');
        }

        await createAssistant(session.user, data);

        redirect({ href: '/teacher', locale });
    }

    return (
        <>
            <Navbar user={session.user} />

            <div className="container max-w-4xl py-8 flex flex-col items-center mx-auto">
                <div className="mb-8 w-full">
                    <h1 className="text-3xl font-bold">{t('title')}</h1>
                    <p className="text-muted-foreground mt-2">
                        {t('subtitle')}
                    </p>
                </div>

                <div className="bg-card text-card-foreground rounded-xl border shadow-sm p-6">
                    <AssistantForm defaultCentreId={session.user.centreId} canChooseCentre={session.user.role === 'ADMIN'} onSubmit={handleCreateAssistant} currentUserId={session.user.id} />
                </div>
            </div>
        </>
    );
}
