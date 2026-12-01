import { auth } from '@/auth';
import { ownedChat } from '@/lib/auth/access';
import { db } from "@/db";
import { chats, messages, assistants, systemSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ChatView } from "@/components/chat/chat-view";
import { Navbar } from "@/components/ui/navbar";
import { getTranslations } from "next-intl/server";

export default async function SharedChatPage({
    params,
}: {
    params: Promise<{ chatId: string; locale: string }>;
}) {
    const { chatId, locale } = await params;
    const t = await getTranslations({ locale, namespace: "chat" });

    const session = await auth();
    if (!session?.user) notFound();
    const chat = await ownedChat(session.user, chatId);
    if (!chat) notFound();

    const [assistant] = await db
        .select()
        .from(assistants)
        .where(eq(assistants.id, chat.assistantId))
        .limit(1);

    const chatMessages = await db.query.messages.findMany({
        where: eq(messages.chatId, chatId),
        orderBy: (messages, { asc }) => [asc(messages.createdAt)],
    });

    const initialMessages = chatMessages
        .filter((msg) => !msg.content.includes('[[INTRODUCE_YOURSELF]]'))
        .map((msg) => ({
            id: msg.id,
            role: msg.role,
            content: msg.content,
            experimental_attachments: msg.attachments as any,
            createdAt: msg.createdAt,
        }));

    const [maxWordsSetting] = await db.select().from(systemSettings).where(eq(systemSettings.key, 'max_input_words')).limit(1);
    const maxInputWords = parseInt(maxWordsSetting?.value || '500', 10);

    return (
        <div className="flex flex-col h-screen bg-gray-50">
            <Navbar user={session.user} />
            <header className="bg-white shadow-sm border-b border-gray-200 px-4 py-3">
                <div className="flex items-center justify-between w-full px-2">
                    <div>
                        <h1 className="text-xl font-semibold text-gray-900">
                            {assistant?.name}
                        </h1>
                        <p className="text-sm text-gray-500 italic">
                            {locale === "en" ? "Private conversation" : "Conversación privada"}
                        </p>
                    </div>
                </div>
            </header>

            <div className="flex-1 overflow-hidden relative">
                <ChatView
                    assistantId={chat.assistantId}
                    assistantName={assistant?.name || ''}
                    assistantDescription={assistant?.description}
                    assistantAvatar={assistant?.avatar}
                    chatId={chatId}
                    initialMessages={initialMessages}
                    readOnly={true}
                    role="STUDENT"
                    maxInputWords={maxInputWords}
                />
                <div className="absolute inset-0 z-50 pointer-events-none flex items-end justify-center pb-20">
                    <div className="bg-blue-600 text-white px-6 py-2 rounded-full shadow-lg pointer-events-auto">
                        {locale === "en"
                            ? "This private conversation is read-only"
                            : "Esta conversación privada es de solo lectura"}
                    </div>
                </div>
            </div>
        </div>
    );
}
