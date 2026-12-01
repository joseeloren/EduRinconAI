'use client';

import { useChat } from 'ai/react';
import { Send, FileText, Volume2, Video, Mic, MicOff, Image as ImageIcon, X, Share2, Check, Copy, Settings2 } from 'lucide-react';
import type {RefObject} from 'react';
import {SpeechControls,useSpeech} from './speech-controls';
import {OcrObservation} from './ocr-observation';
import {preparePhoto} from '@/lib/vision/client-image';
import {DismissibleError} from './dismissible-error';
import {ImagePicker} from './image-picker';
import { SourceEvidence } from './source-evidence';
import { AdmissionProgress } from './admission-progress';
import { MarkdownRenderer } from './markdown-renderer';
import { useRef, useState, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';

interface ChatInterfaceProps {
    contextual?:boolean;
    speechDefaults?:{key:string;source:string;voice:string;rate:number};
    imageMode?: 'disabled'|'ocr'|'vision';
    imagesEnabled?: boolean;
    assistantId: string;
    chatId?: string;
    initialMessages?: Array<{
        id: string;
        role: 'user' | 'assistant' | 'system';
        content: string;
        annotations?: any[];
    }>;
    onSpeakingChange?: (isSpeaking: boolean) => void;
    onAudioChange?: (audio:HTMLAudioElement|null) => void;
    videoRef?: RefObject<HTMLVideoElement|null>;
    readOnly?: boolean;
    maxInputWords?: number;
}

export function ChatInterface({ contextual=false,speechDefaults,imagesEnabled=false,imageMode='disabled', assistantId, chatId, initialMessages = [], onSpeakingChange, onAudioChange, videoRef, readOnly = false, maxInputWords }: ChatInterfaceProps) {
    const t = useTranslations('chat');
    const locale = useLocale();
    const router = useRouter();
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [preparing,setPreparing]=useState(false);
    const pendingText=useRef('');
    const sending=useRef(false);
    const greetingAttempt=useRef<string|null>(null);
    const [requestId,setRequestId]=useState<string|null>(null);
    const speech=useSpeech(chatId,locale,onSpeakingChange,speechDefaults,onAudioChange,videoRef);
    const playback=useRef({chatId,automatic:speech.automatic,play:speech.play});
    playback.current={chatId,automatic:speech.automatic,play:speech.play};
    const { messages, input, handleInputChange, handleSubmit, isLoading, append, setInput,stop,setMessages } = useChat({
        api: '/api/chat',
        fetch:async(url,options)=>{
            speech.stop();
            let greeting=false;
            if(typeof options?.body==='string'){
                const body=JSON.parse(options.body);
                greeting=body.messages.findLast((m:{role:string})=>m.role==='user')?.content==='[[INTRODUCE_YOURSELF]]';
                if(contextual)body.messages=body.messages.slice(-1);
                if(!imagesEnabled)body.messages=body.messages.map((m:any)=>({...m,experimental_attachments:undefined}));
                options={...options,body:JSON.stringify(body)};
            }
            const id=greeting?null:crypto.randomUUID();
            setRequestId(id);
            const headers=new Headers(options?.headers);
            if(id)headers.set('x-inference-request-id',id);
            return fetch(url,{...options,headers});
        },
        initialMessages,
        body: {
            assistantId,
            chatId,
            locale,
        },
        onFinish: (message) => {
            const current=playback.current;
            if(chatId&&current.chatId===chatId&&current.automatic)void current.play(message.content,'automatic');
        },
        onError: (error) => {
            sending.current=false;
            if(pendingText.current)setInput(current=>current||pendingText.current);
            console.error('Chat error:', error);
            try {
                const errorMessage = error.message;
                try {
                    const parsed = JSON.parse(errorMessage);
                    if (parsed && (parsed.details||parsed.error)) {
                        setErrorMsg(parsed.details||parsed.error);
                        return;
                    }
                } catch (e) { }
                setErrorMsg(errorMessage || 'Ha ocurrido un error al procesar tu solicitud.');
            } catch (e) {
                setErrorMsg('Ha ocurrido un error inesperado.');
            }
        },
        onResponse: (response) => {
            sending.current=false;
            if(response.ok){clearFiles();pendingText.current='';setErrorMsg(null);}
            const imageHeader=response.headers.get('x-image-attachments');if(imageHeader){try{const attachments=JSON.parse(imageHeader);setMessages(prev=>{const lastUser=prev.findLastIndex(m=>m.role==='user');return prev.map((m,i)=>i===lastUser?{...m,experimental_attachments:attachments}:m);});}catch{}}
            const newChatId = response.headers.get('x-chat-id');
            if (newChatId && newChatId !== chatId) {
                router.push(`/${locale}/chat/${assistantId}?chatId=${newChatId}`);
            }
        },
    });

    const messagesEndRef = useRef<HTMLDivElement>(null);

    // STT State
    const [isListening, setIsListening] = useState(false);
    const [autoSend, setAutoSend] = useState(false); // New Auto-send state
    const recognitionRef = useRef<any>(null);

    // Vision / Attachments State
    const [files, setFiles] = useState<File[] | undefined>(undefined);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Automatic Presentation Trigger
    useEffect(() => {
        if(chatId){greetingAttempt.current=null;return;}
        if (messages.length === 0 && !isLoading && !readOnly && greetingAttempt.current!==assistantId) {
            greetingAttempt.current=assistantId;
            append({
                role: 'user',
                content: '[[INTRODUCE_YOURSELF]]'
            });
        }
    }, [assistantId, chatId, messages.length, isLoading, readOnly, append]);

    const toggleListening = () => {
        if (isListening) {
            recognitionRef.current?.stop();
            setIsListening(false);
            return;
        }

        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert(t('browserNotSupported') || "Tu navegador no soporta entrada de voz.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.lang = locale === 'en' ? 'en-US' : 'es-ES';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => setIsListening(false);
        recognition.onerror = (event: any) => {
            console.error("Speech recognition error", event.error);
            setIsListening(false);
        };

        recognition.onresult = (event: any) => {
            const transcript = event.results[0][0].transcript;

            if (autoSend) {
                // Determine if we append to existing input or send strictly the voice
                // Usually auto-send implies "Send what I just said"
                // If there was text in input, we might want to preserve it or append?
                // For simplicity: If autoSend, we append the transcript immediately as a message
                append({
                    role: 'user',
                    content: input ? input + ' ' + transcript : transcript
                });
                setInput(''); // Clear input after auto-send
            } else {
                const newValue = input ? input + ' ' + transcript : transcript;
                handleInputChange({ target: { value: newValue } } as any);
            }
        };

        recognitionRef.current = recognition;
        recognition.start();
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files) {
            setFiles(Array.from(event.target.files));
            setErrorMsg(null);
        }
    };

    const [previewUrls,setPreviewUrls]=useState<string[]>([]);
    useEffect(()=>{const urls=(files??[]).map(file=>URL.createObjectURL(file));setPreviewUrls(urls);return()=>urls.forEach(url=>URL.revokeObjectURL(url));},[files]);
    const clearFiles = () => {
        setFiles(undefined);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    // Scroll to bottom on new message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    return (
        <div className="flex flex-col flex-1 min-h-0">
            <AdmissionProgress id={requestId} busy={isLoading} onCancel={stop}/>

            <SpeechControls speech={speech} english={locale==='en'}/>
            {/* Messages Container */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 && (
                    <div className="text-center text-gray-500 mt-8">
                        <p className="text-lg">{t('welcome')}</p>
                        <p className="text-sm mt-2">{t('instructions')}</p>
                    </div>
                )}

                {messages.filter(m => !m.content.includes('[[INTRODUCE_YOURSELF]]')).map((message) => (
                    <div
                        key={message.id}
                        className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        <div
                            className={`max-w-[90%] rounded-lg px-4 py-2 ${message.role === 'user'
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-100 text-gray-900'
                                }`}
                        >
                            <div className="prose dark:prose-invert max-w-none text-sm leading-relaxed">
                                <MarkdownRenderer content={message.content} />
                            </div>

                            {/* Render attachments if present */}
                            {message.experimental_attachments && message.experimental_attachments.length > 0 && (
                                <div className="mt-2 space-y-2">
                                    <div className="flex flex-wrap gap-2">
                                        {message.experimental_attachments.map((attachment, index) => (
                                            attachment.contentType?.startsWith('image/') && (
                                                <div key={index} className="relative group">
                                                    <img
                                                        src={attachment.url}
                                                        alt={attachment.name || 'Attachment'}
                                                        className="max-w-[200px] max-h-[200px] rounded-md border border-white/20 shadow-sm"
                                                    />
                                                    <OcrObservation url={attachment.url}/>
                                                </div>
                                            )
                                        ))}
                                    </div>
                                </div>
                            )}

                            {message.role === 'assistant' && <SourceEvidence chatId={chatId} annotations={message.annotations} />}

                            {/* Replay Button for Assistant Messages */}
                            {message.role === 'assistant' && (
                                <div className="mt-1 flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => void speech.play(message.content)}
                                        className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                                        title={locale==='en'?'Read aloud':'Leer en voz alta'}
                                    >
                                        <Volume2 className="w-4 h-4" />
                                    </button>
                                    {videoRef&&chatId&&!readOnly&&(
                                        <button type="button" onClick={()=>void speech.play(message.content,'video')}
                                            className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                                            title={locale==='en'?'Play avatar video':'Reproducir vídeo del avatar'}>
                                            <Video className="w-4 h-4"/>
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                ))}

                {isLoading && (
                    <div className="flex justify-start">
                        <div className="bg-gray-100 rounded-lg px-4 py-2">
                            <div className="flex space-x-2">
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100"></div>
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200"></div>
                            </div>
                        </div>
                    </div>
                )}

                {errorMsg && <DismissibleError english={locale==='en'} onClose={()=>setErrorMsg(null)}>{errorMsg}</DismissibleError>}

                <div ref={messagesEndRef} />
            </div>

            {/* Input Form */}
            <div className="border-t border-gray-200 p-4 bg-white flex flex-col gap-2">

                {/* Auto-send Toggle & Previews */}
                <div className="flex flex-col gap-2">
                    {files && files.length > 0 && (
                        <div className="flex gap-2 px-2 overflow-x-auto">
                            {Array.from(files).map((file, i) => (
                                <div key={i} className="relative group">
                                    <div className="w-16 h-16 rounded-md border border-gray-200 overflow-hidden bg-gray-50 flex items-center justify-center">
                                        <img
                                            src={previewUrls[i]}
                                            alt="preview"
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                    <button
                                        onClick={clearFiles}
                                        className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 shadow-md hover:bg-red-600"
                                        type="button"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                {!readOnly && (
                    <form
                        onSubmit={async (event) => {
                            event.preventDefault();
                            if(isLoading||sending.current)return;
                            setErrorMsg(null);
                            const attachments = files ? Array.from(files) : [];
                            if(attachments.length>2){setErrorMsg('Adjunta como máximo dos imágenes.');return;}

                            const wordCount = input.trim() ? input.trim().split(/\s+/).length : 0;
                            if (maxInputWords && wordCount > maxInputWords) {
                                setErrorMsg(`El mensaje excede el límite máximo de ${maxInputWords} palabras (tiene ${wordCount}). Por favor, acorta tu mensaje.`);
                                return;
                            }

                            if (attachments.length > 0 && !input.trim()) {
                                setErrorMsg(t('image_requires_text'));
                                return;
                            }

                            sending.current=true;setPreparing(true);pendingText.current=input;
                            try{
                                const attachmentsData=await Promise.all(attachments.map(preparePhoto));
                                await handleSubmit(event,{experimental_attachments:attachmentsData});
                            }catch(error){sending.current=false;setErrorMsg(error instanceof Error?error.message:'No se pudieron preparar las fotos.');}
                            finally{setPreparing(false);}
                        }}
                        aria-busy={isLoading||preparing}
                        className="flex gap-2"
                    >
                        <ImagePicker enabled={imagesEnabled} mode={imageMode} busy={isLoading||preparing} english={locale==='en'} inputRef={fileInputRef} onChange={handleFileChange} onUnavailable={setErrorMsg}/>

                        <button
                            type="button"
                            onClick={toggleListening}
                            className={`p-2 rounded-full transition-all ${isListening
                                ? 'bg-red-100 text-red-600 animate-pulse ring-2 ring-red-400'
                                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                            title={isListening ? (locale==='en'?'Stop dictation':'Detener dictado') : (locale==='en'?'Dictate':'Dictar')} aria-label={isListening ? (locale==='en'?'Stop dictation':'Detener dictado') : (locale==='en'?'Dictate':'Dictar')}
                        >
                            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                        </button>

                        <details className="relative shrink-0"><summary className="flex cursor-pointer list-none rounded-full p-2 text-gray-500 hover:bg-gray-100 [&::-webkit-details-marker]:hidden" title={locale==='en'?'Dictation settings':'Opciones de dictado'}><Settings2 className="h-5 w-5"/><span className="sr-only">{locale==='en'?'Dictation settings':'Opciones de dictado'}</span></summary><label className="absolute bottom-full right-0 z-30 mb-2 flex w-60 items-center gap-2 rounded-lg border bg-white p-3 text-sm shadow-md"><input type="checkbox" checked={autoSend} onChange={e=>setAutoSend(e.target.checked)}/>{locale==='en'?'Auto-send dictation':'Enviar dictado automáticamente'}</label></details><input value={input}
                            onChange={handleInputChange}
                            placeholder={isListening ? (locale === 'en' ? 'Listening...' : 'Escuchando...') : t('placeholder')}
                            disabled={isLoading}
                            className="min-w-0 flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                        />
                        <button
                            type="submit" aria-label={locale==='en'?'Send message':'Enviar mensaje'} disabled={isLoading || preparing || (!input.trim() && (!files || files.length === 0))}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
