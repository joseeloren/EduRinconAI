'use client';
import { useRef, useState } from 'react';
import { ChatInterface } from './chat-interface';
import {ConfiguredAvatar} from './configured-avatar';
import type {AvatarPresentation} from '@/lib/avatars/config';
import { Link } from '@/i18n/navigation';
import { ArrowLeft, Share2, Check, GraduationCap, Info } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { QuizModal } from './quiz-modal';
import { LearningFeedback } from './learning-feedback';

interface ChatViewProps {
    avatarPreferenceScope?:string;
    contextual?:boolean;
    socratic?:boolean;
    avatarPresentation?:AvatarPresentation|null;
    avatarAssetUrl?:string;
    presentationKey?:string;
    imageMode?: 'disabled'|'ocr'|'vision';
    imagesEnabled?: boolean;
    versionLabel?: string;
    historicalReadOnly?: boolean;
    assistantId: string;
    assistantName: string;
    assistantDescription?: string | null;
    assistantAvatar?: string | null;
    chatId?: string;
    initialMessages?: any[];
    readOnly?: boolean;
    role: 'ADMIN' | 'TEACHER' | 'STUDENT';
    maxInputWords?: number;
}

export function ChatView({ avatarPreferenceScope,contextual=false,socratic=false,avatarPresentation,avatarAssetUrl,presentationKey,imagesEnabled=false,imageMode='disabled', historicalReadOnly = false, versionLabel, assistantId, assistantName, assistantDescription, assistantAvatar, chatId, initialMessages, readOnly = false, role, maxInputWords }: ChatViewProps) {
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [speechAudio, setSpeechAudio] = useState<HTMLAudioElement|null>(null);
    const videoRef=useRef<HTMLVideoElement>(null);
    const [isSharing, setIsSharing] = useState(false);
    const [isCopied, setIsCopied] = useState(false);
    const [showQuizModal, setShowQuizModal] = useState(false);
    const locale = useLocale();
    const t = useTranslations('chat');

    return (
        <div className="flex flex-col h-full w-full">
            {/* Header */}
            {!readOnly && (
                <header className="bg-white shadow-sm border-b border-gray-200 px-4 py-3">
                    <div className="flex items-center justify-between w-full px-2">
                        <div className="flex items-center gap-4">
                            <Link
                                href={role === 'STUDENT' ? '/student' : '/teacher'}
                                className="text-gray-600 hover:text-gray-900" aria-label={locale==='en'?'Back':'Volver'}
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                            <div>
                                <h1 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                                    {assistantName}
                                    {chatId && !historicalReadOnly && !socratic && (
                                        <div className="flex items-center gap-1 ml-2">

                                            <button
                                                onClick={() => setShowQuizModal(true)}
                                                className="p-1.5 text-gray-400 hover:text-purple-600 transition-colors rounded-full hover:bg-gray-100"
                                                title={locale === 'en' ? "Study Quiz" : "Repasar con Quiz"}
                                            >
                                                <GraduationCap className="w-5 h-5" />
                                            </button>
                                        </div>
                                    )}
                                </h1>
                                <details className="relative mt-1 text-xs text-gray-500"><summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded p-1 hover:bg-gray-100 [&::-webkit-details-marker]:hidden" title={locale==='en'?'Assistant information':'Información del asistente'}><Info className="h-4 w-4"/><span className="sr-only">{locale==='en'?'Assistant information':'Información del asistente'}</span></summary><div className="absolute left-0 top-full z-40 mt-1 max-h-60 w-80 max-w-[80vw] space-y-2 overflow-y-auto rounded-lg border bg-white p-3 text-sm text-gray-600 shadow-md">{socratic&&<p>{locale==='en'?'Socratic tutor: questions and hints':'Tutoría socrática: preguntas y pistas'}</p>}{versionLabel&&<p>{versionLabel}</p>}{assistantDescription&&<p>{assistantDescription}</p>}</div></details>
                                {historicalReadOnly&&<Link href={`/chat/${assistantId}`} className="text-sm text-blue-700 underline">{locale==='en'?'Start a new conversation':'Iniciar una conversación nueva'}</Link>}
                            </div>
                        </div>
                    </div>
                </header>
            )}

            {role==='STUDENT'&&chatId&&!readOnly&&!historicalReadOnly&&<LearningFeedback key={chatId} chatId={chatId}/>}
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2 lg:gap-4 items-stretch py-2 px-2 overflow-hidden">
                <main className="flex-1 min-h-0 min-w-0 flex flex-col">
                    <ChatInterface
                        contextual={contextual}
                        speechDefaults={avatarPresentation?{key:presentationKey??JSON.stringify(avatarPresentation),source:avatarPresentation.voiceSource,voice:avatarPresentation.voiceId,rate:avatarPresentation.voiceRate}:undefined}
                        imageMode={imageMode}
                        imagesEnabled={imagesEnabled}
                        assistantId={assistantId}
                        chatId={chatId}
                        initialMessages={initialMessages}
                        onSpeakingChange={setIsSpeaking}
                        onAudioChange={setSpeechAudio}
                        videoRef={avatarPresentation?.model==='avtr-1'?videoRef:undefined}
                        readOnly={readOnly || historicalReadOnly}
                        maxInputWords={maxInputWords}
                    />
                </main>

                <aside className="w-full h-48 lg:w-[450px] lg:h-full shrink-0">
                    <div className="bg-white rounded-lg shadow p-2 lg:p-4 h-full flex flex-col">
                        <ConfiguredAvatar compact preferenceScope={avatarPreferenceScope} config={avatarPresentation} assetUrl={avatarAssetUrl} speaking={isSpeaking} audio={speechAudio} videoRef={videoRef} legacy={!avatarPresentation}/>
                    </div>
                </aside>
            </div>

            {showQuizModal && chatId && !socratic && (
                <QuizModal
                    chatId={chatId}
                    onClose={() => setShowQuizModal(false)}
                />
            )}
        </div>
    );
}
