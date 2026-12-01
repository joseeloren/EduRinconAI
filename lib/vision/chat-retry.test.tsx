// @vitest-environment jsdom
import React from 'react';import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';import {it,expect,vi,afterEach} from 'vitest';
const state=vi.hoisted(()=>({submit:vi.fn(),append:vi.fn(),request:undefined as typeof fetch|undefined,finish:undefined as ((message:{content:string})=>void)|undefined,play:vi.fn(),automatic:false,fail:true}));
vi.mock('ai/react',()=>({useChat:(options:any)=>{const [input,setInput]=React.useState('');state.request=options.fetch;state.finish=options.onFinish;return {messages:options.initialMessages,input,setInput,handleInputChange:(e:any)=>setInput(e.target.value),isLoading:false,append:(message:unknown)=>state.append(message),stop:vi.fn(),setMessages:vi.fn(),handleSubmit:async(_e:any,body:any)=>{state.submit(body);setInput('');if(state.fail)options.onError(Error(JSON.stringify({details:'OCR ocupado. Reintenta.'})));else options.onResponse(new Response('',{status:200}));}};}}));
vi.mock('next-intl',()=>({useLocale:()=> 'es',useTranslations:()=> (s:string)=>s}));vi.mock('next/navigation',()=>({useRouter:()=>({push:vi.fn()})}));
vi.mock('@/components/chat/speech-controls',()=>({SpeechControls:()=>null,useSpeech:()=>({source:'browser',automatic:state.automatic,play:state.play,stop:vi.fn()})}));
vi.mock('@/components/chat/admission-progress',()=>({AdmissionProgress:()=>null}));vi.mock('@/components/chat/markdown-renderer',()=>({MarkdownRenderer:({content}:any)=><span>{content}</span>}));
import {ChatInterface} from '@/components/chat/chat-interface';
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();state.fail=true;state.automatic=false;state.submit.mockClear();state.append.mockClear();state.play.mockClear();});
it('conserva foto y pregunta al fallar el servidor, permite cerrar el aviso y reintentar',async()=>{
 Element.prototype.scrollIntoView=vi.fn();URL.createObjectURL=vi.fn(()=> 'blob:synthetic');URL.revokeObjectURL=vi.fn();vi.stubGlobal('createImageBitmap',vi.fn().mockResolvedValue({width:20,height:20,close:vi.fn()}));
 render(<ChatInterface contextual assistantId="assistant" chatId="chat" imagesEnabled imageMode="ocr" initialMessages={[{id:'hello',role:'assistant',content:'Hola'}]}/>);
 fireEvent.change(screen.getByLabelText('Adjuntar imagen'),{target:{files:[new File(['photo'],'foto.png',{type:'image/png'})]}});
 fireEvent.change(screen.getByRole('textbox'),{target:{value:'¿Qué ves en esta foto?'}});fireEvent.click(screen.getByRole('button',{name:'Enviar mensaje'}));
 await waitFor(()=>expect(screen.getByRole('alert').textContent).toContain('OCR ocupado'));
 expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('¿Qué ves en esta foto?');expect(screen.getByAltText('preview')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Cerrar aviso'}));expect(screen.queryByRole('alert')).toBeNull();
 state.fail=false;fireEvent.click(screen.getByRole('button',{name:'Enviar mensaje'}));await waitFor(()=>expect(state.submit).toHaveBeenCalledTimes(2));
 expect(state.submit.mock.calls[1][0].experimental_attachments[0].url).toMatch(/^data:image\/png;base64,/);await waitFor(()=>expect(screen.queryByAltText('preview')).toBeNull());
});

it('envía un solo saludo sin reserva y conserva el identificador para las consultas reales', async () => {
 const http=vi.fn().mockResolvedValue(new Response());
 vi.stubGlobal('fetch',http);
 Element.prototype.scrollIntoView=vi.fn();
 const {rerender}=render(<ChatInterface assistantId="assistant"/>);
 rerender(<ChatInterface assistantId="assistant" maxInputWords={500}/>);
 expect(state.append).toHaveBeenCalledExactlyOnceWith({role:'user',content:'[[INTRODUCE_YOURSELF]]'});
 await state.request!('/api/chat',{body:JSON.stringify({messages:[{role:'user',content:'[[INTRODUCE_YOURSELF]]'}]})});
 expect(http.mock.calls[0][1].headers.has('x-inference-request-id')).toBe(false);
 await state.request!('/api/chat',{body:JSON.stringify({messages:[{role:'user',content:'Mi pregunta'}]})});
 expect(http.mock.calls[1][1].headers.has('x-inference-request-id')).toBe(true);
});

it('lee el mensaje elegido o una respuesta nueva con permiso en ese chat', () => {
 Element.prototype.scrollIntoView=vi.fn();
 const initialMessages=[{id:'saved',role:'assistant' as const,content:'Respuesta guardada'}];
 const {rerender}=render(<ChatInterface assistantId="assistant" chatId="first" initialMessages={initialMessages}/>);
 state.finish!({content:'Respuesta sin permiso'});
 expect(state.play).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Leer en voz alta'}));
 expect(state.play).toHaveBeenCalledExactlyOnceWith('Respuesta guardada');
 state.automatic=true;
 rerender(<ChatInterface assistantId="assistant" chatId="first" initialMessages={initialMessages}/>);
 expect(state.play).toHaveBeenCalledTimes(1);
 const previousChatFinish=state.finish!;
 previousChatFinish({content:'Respuesta nueva'});
 expect(state.play).toHaveBeenLastCalledWith('Respuesta nueva','automatic');
 rerender(<ChatInterface assistantId="assistant" chatId="second" initialMessages={initialMessages}/>);
 previousChatFinish({content:'Respuesta de otro chat'});
 expect(state.play).toHaveBeenCalledTimes(2);
});
