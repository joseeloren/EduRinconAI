import {supportsVision} from '@/lib/llm/providers';
import {ocrAvailable} from '@/lib/vision/ocr';
import { assistantRuns } from '@/db/schema';
import { publicEvidence } from '@/lib/rag/service';
import type { Evidence } from '@/lib/rag/policy';
import { assistantVersions } from '@/db/schema';
import { accessibleAssistant, ownedChat } from '@/lib/auth/access';
import { auth } from '@/auth';
import { ChatView } from '@/components/chat/chat-view';
import { Navbar } from '@/components/ui/navbar';
import { db } from '@/db';
import { assistants, systemSettings } from '@/db/schema';
import { eq,inArray } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { ArrowLeft, FileText } from 'lucide-react';

import { messages } from '@/db/schema';

import { getTranslations } from 'next-intl/server';

// ... imports ...

export default async function ChatPage(props: {
    params: Promise<{ assistantId: string; locale: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const params = await props.params;
    const { assistantId, locale } = params;
    const session = await auth();

    if (!session?.user) {
        return null;
    }

    const assistant = await accessibleAssistant(session.user, assistantId);
    if (!assistant) notFound();

    const t = await getTranslations({ locale, namespace: 'chat' });

    // Message history logic
    let initialMessages: any[] = [];
    const searchParams = await props.searchParams;
    const chatId = searchParams?.chatId;
    const existing=typeof chatId==='string'?await ownedChat(session.user,chatId,assistantId):null;
    const versionId=existing?.assistantVersionId||(session.user.role==='STUDENT'?assistant.publishedVersionId:assistant.latestVersionId);
    const version=versionId?await db.query.assistantVersions.findFirst({where:eq(assistantVersions.id,versionId)}):null;
    const presentation=version?.config;
    const versionLabel=version?.config.providerId==='legacy-unrecorded'?'Histórico conservado · modelo anterior no registrado · inicia otra conversación para usar llama.cpp':existing&&!existing.assistantVersionId?'Histórico anterior sin versión registrada':version?'Versión '+version.number+(session.user.role==='STUDENT'?'':' · vista del docente'):'Sin versión guardada';

    if (chatId) {
        if (!await ownedChat(session.user, chatId, assistantId)) notFound();
        const chatMessages = await db.query.messages.findMany({
            where: eq(messages.chatId, chatId as string),
            orderBy: (messages, { asc }) => [asc(messages.createdAt)],
        });

        const runIds=chatMessages.flatMap(m=>m.runId?[m.runId]:[]);
        const runs=runIds.length?await db.query.assistantRuns.findMany({where:inArray(assistantRuns.id,runIds)}):[];
        initialMessages = chatMessages.map((msg) => ({
            id: msg.id,
            role: msg.role as 'user' | 'assistant',
            content: msg.content,
            annotations: runs.find(r=>r.id===msg.runId)?.retrieval?[{rag:publicEvidence(msg.runId!,runs.find(r=>r.id===msg.runId)!.retrieval as Evidence)}]:undefined,
            experimental_attachments: msg.attachments as any, // Map back to experimental_attachments
            createdAt: msg.createdAt,
        }));
    } else {
        // New chat: start empty. The ChatInterface will trigger an automatic presentation.
        initialMessages = [];
    }

    const [maxWordsSetting] = await db.select().from(systemSettings).where(eq(systemSettings.key, 'max_input_words')).limit(1);
    const maxInputWords = parseInt(maxWordsSetting?.value || '500', 10);

    return (
        <div className="flex flex-col h-screen bg-gray-50">
            <Navbar user={session.user} />
            <ChatView
                avatarPreferenceScope={session.user.id}
                contextual={presentation?.retrievalPolicy==='socratic-context-v2'}
                socratic={presentation?.retrievalPolicy?.startsWith('socratic-')??false}
                assistantId={assistantId}
                assistantName={presentation?.name??assistant.name}
                assistantDescription={presentation?.description??assistant.description}
                assistantAvatar={presentation?.avatar??assistant.avatar}
                avatarPresentation={presentation?.avatarPresentation}
                presentationKey={version?.id}
                avatarAssetUrl={presentation?.avatarPresentation?.assetId&&version?'/api/avatar-assets/'+presentation.avatarPresentation.assetId+'?'+new URLSearchParams({assistantId,versionId:version.id,...(typeof chatId==='string'?{chatId}:{})}):undefined}
                imageMode={presentation?.imageMode??'disabled'}
                imagesEnabled={!!presentation&&(presentation.imageMode==='ocr'&&ocrAvailable()||presentation.imageMode==='vision'&&supportsVision(presentation as any))}
                versionLabel={versionLabel}
                historicalReadOnly={version?.config.providerId==='legacy-unrecorded'}
                chatId={chatId as string}
                initialMessages={initialMessages}
                role={session.user.role}
                maxInputWords={maxInputWords}
            />
        </div>
    );
}
