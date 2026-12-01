// @vitest-environment jsdom
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {act,renderHook,cleanup,waitFor} from '@testing-library/react';
import {useSpeech} from '@/components/chat/use-speech';

const audio:FakeAudio[]=[];
class FakeAudio {
    playbackRate=1;defaultPlaybackRate=1;preservesPitch=true;
    onplaying?:()=>void;onpause?:()=>void;onended?:()=>void;onerror?:()=>void;
    pause=vi.fn(()=>this.onpause?.());play=vi.fn(async()=>{this.onplaying?.();});
    removeAttribute=vi.fn();load=vi.fn();
    constructor(public src:string){audio.push(this);}
}
let speak:ReturnType<typeof vi.fn>,fetcher:ReturnType<typeof vi.fn>;
beforeEach(()=>{
    audio.length=0;localStorage.clear();speak=vi.fn();
    vi.stubGlobal('Audio',FakeAudio);vi.stubGlobal('SpeechSynthesisUtterance',class{constructor(public text:string){}});
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak,cancel:vi.fn(),pause:vi.fn(),resume:vi.fn(),getVoices:()=>[{voiceURI:'es-test',lang:'es-ES',name:'Prueba'}],addEventListener:vi.fn(),removeEventListener:vi.fn()}});
    vi.stubGlobal('crypto',{subtle:{digest:async()=>new Uint8Array(32).buffer}});
    URL.createObjectURL=vi.fn(()=> 'blob:private-test');URL.revokeObjectURL=vi.fn();
    fetcher=vi.fn(async()=>({ok:true,blob:async()=>new Blob(['wave'])}));vi.stubGlobal('fetch',fetcher);
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const setup=(source='browser',voice='')=>renderHook(({id})=>useSpeech(id,'es',undefined,{key:'v1',source,voice,rate:1}),{initialProps:{id:'chat-a'}});
it('AVTR-1 pide vídeo al llegar una respuesta y respeta el modo bajo demanda',async()=>{
    const player=Object.assign(new FakeAudio(''),{canPlayType:()=> 'probably'});
    const videoRef={current:player as unknown as HTMLVideoElement};
    const {result,unmount}=renderHook(()=>useSpeech('chat-a','es',undefined,{key:'v1',source:'piper',voice:'',rate:1},undefined,videoRef));
    expect(result.current.automatic).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockResolvedValueOnce({ok:true,blob:async()=>new Blob(['mp4'],{type:'video/mp4'})});
    act(()=>{void result.current.play('Respuesta de prueba.','automatic');});
    await waitFor(()=>expect(player.play).toHaveBeenCalledOnce());
    expect(JSON.parse(fetcher.mock.calls[0][1].body).video).toBe('avtr-1');
    act(()=>player.onended?.());
    await waitFor(()=>expect(result.current.state).toBe('idle'));
    expect(player.removeAttribute).toHaveBeenCalledWith('src');
    act(()=>result.current.configure({automatic:false}));
    unmount();
    const reopened=renderHook(()=>useSpeech('chat-a','es',undefined,{key:'v1',source:'piper',voice:'',rate:1},undefined,videoRef));
    await act(async()=>{await reopened.result.current.play('Otra respuesta.','automatic');});
    expect(fetcher).toHaveBeenCalledOnce();
    act(()=>{void reopened.result.current.play('Otra respuesta.','video');});
    await waitFor(()=>expect(reopened.result.current.videoFallback).toBe(true));
    expect(audio[1].play).toHaveBeenCalledOnce();
});
describe('voz fijada por el asistente y controles de reproducción',()=>{
    it('solicita audio sin enviar una elección de voz del cliente',async()=>{
        const {result}=setup('piper','es_ES-sharvard-medium-female');
        let done:Promise<void>;act(()=>{done=result.current.play('Respuesta de prueba.');});
        await waitFor(()=>expect(audio).toHaveLength(1));
        const request=fetcher.mock.calls.find(c=>c[1]?.method==='POST')![1];
        expect(JSON.parse(request.body)).not.toHaveProperty('voiceId');
        act(()=>result.current.stop());await act(async()=>{await done!;});
        expect(request.signal.aborted).toBe(true);expect(result.current.voice).toBe('es_ES-sharvard-medium-female');
    });
    it('OmniVoice reproduce por la API protegida sin elegir otra fuente ni enviar voz del cliente',async()=>{
        const {result}=setup('omnivoice','omni-es-female');let done:Promise<void>;act(()=>{done=result.current.play('Una pista de prueba.');});await waitFor(()=>expect(audio).toHaveLength(1));
        const body=JSON.parse(fetcher.mock.calls.find(c=>c[1]?.method==='POST')![1].body);expect(body).not.toHaveProperty('voiceId');expect(body).not.toHaveProperty('source');expect(speak).not.toHaveBeenCalled();act(()=>result.current.stop());await act(async()=>{await done!;});
    });
    it('usa la ficha del chat e ignora elecciones temporales antiguas de voz',async()=>{
        localStorage.setItem('mentoria.speech',JSON.stringify({source:'piper',voice:'en_GB-cori-medium',automatic:false}));
        const hook=renderHook(({id,defaults})=>useSpeech(id,'es',undefined,defaults),{initialProps:{id:'chat-a',defaults:{key:'v1',source:'piper',voice:'es_ES-sharvard-medium-female',rate:.75} as {key:string;source:string;voice:string;rate:number}|undefined}});
        expect(hook.result.current.voice).toBe('es_ES-sharvard-medium-female');expect(hook.result.current.rate).toBe(.75);
        act(()=>hook.result.current.configure({rate:1.25}));expect(hook.result.current.source).toBe('piper');
        hook.rerender({id:'chat-b',defaults:{key:'v2',source:'piper',voice:'',rate:1.5}});expect(hook.result.current.voice).toBe('');expect(hook.result.current.rate).toBe(1.5);
        hook.rerender({id:'chat-c',defaults:undefined});expect(hook.result.current.source).toBe('browser');expect(hook.result.current.voice).toBe('');expect(hook.result.current.rate).toBe(1);
    });
    it('conserva voces del navegador, velocidad, pausa y parada',async()=>{
        const {result}=setup('browser','es-test');act(()=>result.current.configure({rate:1.25}));
        let done:Promise<void>;act(()=>{done=result.current.play('Hola mundo.');});
        expect(speak).toHaveBeenCalledTimes(1);const u=speak.mock.calls[0][0];expect(u.voice.voiceURI).toBe('es-test');expect(u.rate).toBe(1.25);
        act(()=>u.onstart());expect(result.current.state).toBe('speaking');act(()=>result.current.togglePause());expect(window.speechSynthesis.pause).toHaveBeenCalled();expect(result.current.state).toBe('paused');
        act(()=>result.current.togglePause());expect(window.speechSynthesis.resume).toHaveBeenCalled();act(()=>result.current.stop());await act(async()=>{await done!;});expect(result.current.state).toBe('idle');
    });
    it('Piper espera a que termine cada fragmento y cancela el resto al parar',async()=>{
        const {result}=setup('piper');let done:Promise<void>;act(()=>{done=result.current.play('Una frase de un módulo. '.repeat(35));});
        await waitFor(()=>expect(audio).toHaveLength(1));expect(fetcher).toHaveBeenCalledTimes(1);
        act(()=>result.current.togglePause());expect(audio[0].pause).toHaveBeenCalled();expect(result.current.state).toBe('paused');
        act(()=>result.current.togglePause());expect(audio[0].play).toHaveBeenCalledTimes(2);
        act(()=>audio[0].onended?.());
        await waitFor(()=>expect(audio).toHaveLength(2));expect(fetcher).toHaveBeenCalledTimes(2);
        const signal=fetcher.mock.calls[1][1].signal;act(()=>result.current.stop());await act(async()=>{await done!;});expect(signal.aborted).toBe(true);expect(URL.revokeObjectURL).toHaveBeenCalled();expect(fetcher).toHaveBeenCalledTimes(2);
    });
    it('cambiar conversación aborta una síntesis pendiente y evita reproducción tardía',async()=>{
        const hook=setup('piper');let finish:(x:any)=>void=()=>{};
        fetcher.mockImplementation((_url,options)=>options?new Promise(resolve=>{finish=resolve;}):Promise.resolve({ok:true,json:async()=>({})}));
        let done:Promise<void>;act(()=>{done=hook.result.current.play('Mensaje propio.');});await waitFor(()=>expect(fetcher.mock.calls.some(c=>c[1]?.method==='POST')).toBe(true));
        const signal=fetcher.mock.calls.find(c=>c[1]?.method==='POST')![1].signal;hook.rerender({id:'chat-b'});expect(signal.aborted).toBe(true);
        await act(async()=>{finish({ok:true,blob:async()=>new Blob(['late'])});await done!;});expect(audio).toHaveLength(0);
    });
    it('arranca sin llamadas de voz y guarda la activación solo para el chat elegido',async()=>{
        localStorage.setItem('mentoria.speech',JSON.stringify({automatic:true}));
        const hook=setup('piper'),{result}=hook;
        expect(result.current.automatic).toBe(false);
        await act(async()=>{await result.current.play('Respuesta guardada.','automatic');});
        expect(fetcher).not.toHaveBeenCalled();
        act(()=>result.current.configure({automatic:true}));
        expect(result.current.automatic).toBe(true);
        expect(localStorage.getItem('mentoria.speech.automatic.chat-a')).toBe('true');
        hook.rerender({id:'chat-b'});expect(result.current.automatic).toBe(false);
        hook.rerender({id:'chat-a'});expect(result.current.automatic).toBe(true);
        act(()=>result.current.configure({automatic:false}));expect(result.current.automatic).toBe(false);
        expect(localStorage.getItem('mentoria.speech.automatic.chat-a')).toBeNull();
    });
    it('evita sintetizar en una pestaña oculta y cancela una lectura automática al ocultarla',async()=>{
        const hidden=vi.spyOn(document,'hidden','get').mockReturnValue(true);
        const {result}=setup('piper');
        try{
            act(()=>result.current.configure({automatic:true}));
            await act(async()=>{await result.current.play('Respuesta guardada.','automatic');});
            expect(fetcher).not.toHaveBeenCalled();
            hidden.mockReturnValue(false);
            let done:Promise<void>;act(()=>{done=result.current.play('Respuesta guardada.','automatic');});
            await waitFor(()=>expect(audio).toHaveLength(1));
            hidden.mockReturnValue(true);
            act(()=>document.dispatchEvent(new Event('visibilitychange')));
            await act(async()=>{await done!;});
            expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
            expect(result.current.state).toBe('idle');
        }finally{hidden.mockRestore();}
    });
    it('fallo local mantiene texto y no invoca el navegador como fallback',async()=>{
        const {result}=setup('piper');fetcher.mockResolvedValue({ok:false,json:async()=>({error:'VOICE_QUEUE_FULL'})});
        await act(async()=>{await result.current.play('Respuesta guardada.');});expect(result.current.error).toBe('VOICE_QUEUE_FULL');expect(speak).not.toHaveBeenCalled();expect(audio).toHaveLength(0);
    });
    it('desmontar cancela el audio y devuelve al avatar al estado de reposo',async()=>{
        const notify=vi.fn(),hook=renderHook(()=>useSpeech('chat-a','es',notify));
        act(()=>{void hook.result.current.play('Hola.');});const u=speak.mock.calls[0][0];act(()=>u.onstart());expect(notify).toHaveBeenLastCalledWith(true);hook.unmount();expect(notify).toHaveBeenLastCalledWith(false);expect(window.speechSynthesis.cancel).toHaveBeenCalled();
    });
});

it.each(['piper','omnivoice'])('reproduce %s a 2× sin enviar una velocidad no admitida al servidor',async source=>{const {result}=setup(source);act(()=>result.current.configure({rate:2}));let done:Promise<void>;act(()=>{done=result.current.play('Una frase breve.');});await waitFor(()=>expect(audio).toHaveLength(1));const body=JSON.parse(fetcher.mock.calls.find(c=>c[1]?.method==='POST')![1].body);expect(body.rate).toBe(1.5);expect(audio[0].playbackRate).toBeCloseTo(4/3);expect(audio[0].defaultPlaybackRate).toBeCloseTo(4/3);expect(audio[0].preservesPitch).toBe(true);act(()=>result.current.stop());await act(async()=>{await done!;});});
it('reproduce la voz del navegador a 2×',async()=>{const {result}=setup();act(()=>result.current.configure({rate:2}));let done:Promise<void>;act(()=>{done=result.current.play('Otra frase.');});expect(speak.mock.calls[0][0].rate).toBe(2);act(()=>result.current.stop());await act(async()=>{await done!;});});

it('recupera la lectura al volver el motor sin recargar ni cambiar la voz del asistente',async()=>{
    fetcher.mockResolvedValueOnce({ok:false,json:async()=>({error:'VOICE_UNAVAILABLE'})});
    const hook=renderHook(()=>useSpeech('chat-a','es',undefined,{key:'v1',source:'omnivoice',voice:'personal:00000000-0000-4000-8000-000000000001',rate:1}));
    await act(async()=>{await hook.result.current.play('Respuesta guardada.');});expect(hook.result.current.error).toBe('VOICE_UNAVAILABLE');
    let done:Promise<void>;act(()=>{done=hook.result.current.play('Respuesta guardada.');});await waitFor(()=>expect(audio).toHaveLength(1));
    expect(hook.result.current.error).toBe('');expect(hook.result.current.voice).toContain('personal:');expect(speak).not.toHaveBeenCalled();
    act(()=>hook.result.current.stop());await act(async()=>{await done!;});
});
