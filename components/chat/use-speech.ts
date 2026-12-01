'use client';
import {useEffect,useRef,useState,type RefObject} from 'react';
import {speechChunks} from '@/lib/tts/text';

function releaseMedia(media?:HTMLMediaElement,url?:string){
    if(media){
        media.onended=media.onerror=media.onplaying=media.onpause=null;
        media.pause();
        media.removeAttribute('src');
        media.load();
    }
    if(url)URL.revokeObjectURL(url);
}

export function useSpeech(chatId:string|undefined,locale:string,onSpeakingChange?: (value:boolean)=>void,defaults?:{key:string;source:string;voice:string;rate:number},onAudioChange?:(audio:HTMLAudioElement|null)=>void,videoRef?:RefObject<HTMLVideoElement|null>){
    const source=defaults?.source??'browser',voice=defaults?.voice??'';
    const automaticVideo=Boolean(videoRef);
    const [rate,setRate]=useState(defaults?.rate??1);
    const [automaticChat,setAutomaticChat]=useState<string|null>(null);
    const automatic=Boolean(chatId&&automaticChat===chatId);
    const preferenceKey=chatId?'mentoria.speech.automatic.'+chatId:null;
    const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]),[state,setState]=useState('idle'),[error,setError]=useState('');
    const [videoFallback,setVideoFallback]=useState(false);
    const active=useRef<{abort:AbortController;media?:HTMLMediaElement;url?:string;paused:boolean;automatic:boolean;cancel?:()=>void}|undefined>(undefined);
    const callback=useRef(onSpeakingChange);callback.current=onSpeakingChange;
    const audioCallback=useRef(onAudioChange);audioCallback.current=onAudioChange;
    const notify=(value:boolean)=>callback.current?.(value);
    const stop=()=>{const job=active.current;active.current=undefined;job?.abort.abort();job?.cancel?.();if(job?.media)audioCallback.current?.(null);releaseMedia(job?.media,job?.url);window.speechSynthesis?.cancel();setState('idle');notify(false);};
    useEffect(()=>{
        if(source!=='browser')return;
        const load=()=>setVoices(window.speechSynthesis?.getVoices()||[]);load();window.speechSynthesis?.addEventListener('voiceschanged',load);
        return()=>window.speechSynthesis?.removeEventListener('voiceschanged',load);
    },[source]);
    useEffect(()=>{
        let enabled=automaticVideo;
        try{
            const saved=preferenceKey&&localStorage.getItem(preferenceKey);
            if(saved!==null)enabled=saved==='true';
        }catch{}
        setAutomaticChat(enabled?chatId??null:null);
        const onVisibilityChange=()=>{if(document.hidden&&active.current?.automatic)stop();};
        document.addEventListener('visibilitychange',onVisibilityChange);
        return()=>{document.removeEventListener('visibilitychange',onVisibilityChange);stop();};
    },[chatId,preferenceKey,automaticVideo]);
    useEffect(()=>{
        stop();setVideoFallback(false);setRate(defaults?.rate??1);
    },[chatId,defaults?.key]);
    function configure(next:{rate?:number;automatic?:boolean}){
        stop();
        if(next.rate!==undefined)setRate(next.rate);
        if(next.automatic===undefined||!chatId||!preferenceKey)return;
        setAutomaticChat(next.automatic?chatId:null);
        try{
            if(next.automatic||automaticVideo)localStorage.setItem(preferenceKey,String(next.automatic));
            else localStorage.removeItem(preferenceKey);
        }catch{}
    }
    const play=async(text:string,mode:'manual'|'automatic'|'video'='manual')=>{
        if(mode==='automatic'&&(!automatic||document.hidden))return;
        stop();setError('');setVideoFallback(false);
        const video=mode==='manual'?null:videoRef?.current;
        let requestVideo=Boolean(video?.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'));
        if(video&&!requestVideo)setVideoFallback(true);
        const job:NonNullable<typeof active.current>={abort:new AbortController(),paused:false,automatic:mode==='automatic'};active.current=job;
        const current=()=>active.current===job&&!job.abort.signal.aborted;
        try{
            const chunks=speechChunks(text);if(!chunks.length)throw Error('VOICE_EMPTY');
            let hash='';if(source!=='browser'){
                if(!chatId)throw Error('VOICE_UNAVAILABLE');
                hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');
            }
            for(let index=0;index<chunks.length&&current();index++){
                while(job.paused&&current())await new Promise(r=>setTimeout(r,100));if(!current())break;
                setState('loading');notify(false);
                if(source!=='browser'){
                    const response=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chatId,hash,chunk:index,rate:Math.min(rate,1.5),video:requestVideo?'avtr-1':undefined}),signal:job.abort.signal});
                    if(!response.ok)throw Error((await response.json()).error||'VOICE_FAILED');
                    const blob=await response.blob();
                    if(!current())break;
                    const isVideo=blob.type==='video/mp4';
                    if(requestVideo&&!isVideo){
                        requestVideo=false;
                        setVideoFallback(true);
                    }
                    const media=isVideo&&video?video:new Audio();
                    job.url=URL.createObjectURL(blob);
                    job.media=media;
                    media.src=job.url;
                    media.defaultPlaybackRate=rate/Math.min(rate,1.5);
                    media.playbackRate=media.defaultPlaybackRate;
                    media.preservesPitch=true;
                    await new Promise<void>((resolve,reject)=>{
                        job.cancel=resolve;media.onended=()=>resolve();media.onerror=()=>reject(Error('VOICE_PLAYBACK'));
                        media.onplaying=()=>{if(current()){audioCallback.current?.(isVideo?null:media as HTMLAudioElement);setState('speaking');notify(true);}};
                        media.onpause=()=>{if(current()){setState(job.paused?'paused':'loading');notify(false);}};
                        if(job.paused)setState('paused');else media.play().catch(()=>reject(Error('VOICE_PLAYBACK')));
                    });
                    if(!current())break;
                    audioCallback.current?.(null);
                    releaseMedia(media,job.url);
                    job.url=undefined;job.media=undefined;job.cancel=undefined;
                }else{
                    if(!window.speechSynthesis)throw Error('VOICE_BROWSER_UNAVAILABLE');
                    await new Promise<void>((resolve,reject)=>{
                        const utterance=new SpeechSynthesisUtterance(chunks[index]);utterance.lang=locale==='en'?'en-US':'es-ES';utterance.rate=rate;
                        utterance.voice=voices.find(v=>v.voiceURI===voice)||voices.find(v=>v.lang.startsWith(locale))||null;
                        job.cancel=resolve;utterance.onstart=()=>{if(current()){setState('speaking');notify(true);}};utterance.onend=()=>resolve();utterance.onerror=()=>reject(Error('VOICE_PLAYBACK'));window.speechSynthesis.speak(utterance);
                    });
                }
            }
        }catch(e){if(current()){setError(e instanceof Error?e.message:'VOICE_FAILED');}}
        finally{if(current())stop();}
    };
    const togglePause=()=>{
        const job=active.current;if(!job)return;job.paused=!job.paused;
        if(source!=='browser'){if(job.media){if(job.paused)job.media.pause();else job.media.play().catch(()=>{if(active.current===job){setError('VOICE_PLAYBACK');stop();}});}}
        else if(job.paused)window.speechSynthesis?.pause();else window.speechSynthesis?.resume();
        setState(job.paused?'paused':job.media?'speaking':'loading');notify(!job.paused&&Boolean(job.media||source==='browser'));
    };
    return {source,voice,rate,automatic,automaticVideo,canEnableAutomatic:!!chatId,state,error,videoFallback,dismissError:()=>setError(''),configure,play,stop,togglePause};
}

