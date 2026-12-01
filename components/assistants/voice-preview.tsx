'use client';
import React,{useEffect,useRef,useState} from 'react';
import {voicePreviewText} from '@/lib/tts/preview-text';
export function VoicePreview({source,voiceId,rate,centreId}:{source:string;voiceId:string;rate:number;centreId:string}){
 const [state,setState]=useState<'idle'|'loading'|'playing'|'ready'>('idle'),[error,setError]=useState('');
 const pending=useRef<AbortController|null>(null),audio=useRef<HTMLAudioElement|null>(null),url=useRef<string|null>(null),utterance=useRef<SpeechSynthesisUtterance|null>(null),sequence=useRef(0);
 const stop=()=>{sequence.current++;pending.current?.abort();pending.current=null;audio.current?.pause();audio.current=null;if(url.current)URL.revokeObjectURL(url.current);url.current=null;if(utterance.current){utterance.current.onend=null;utterance.current.onerror=null;window.speechSynthesis?.cancel();utterance.current=null;}};
 useEffect(()=>{stop();setState('idle');setError('');return stop;},[source,voiceId,rate,centreId]);
 const play=async()=>{
  stop();const turn=sequence.current;setError('');setState('loading');
  try{
   if(source==='browser'){
    if(!window.speechSynthesis||typeof SpeechSynthesisUtterance==='undefined')throw Error('Este navegador no permite probar la voz.');
    const voices=window.speechSynthesis.getVoices(),voice=voices.find(v=>v.voiceURI===voiceId);
    if(voiceId&&!voice)throw Error('La voz seleccionada no está disponible en este navegador.');
    const language=voice?.lang||document.documentElement.lang||'es-ES';
    const message=new SpeechSynthesisUtterance(voicePreviewText(language));message.lang=language;if(voice)message.voice=voice;message.rate=rate;utterance.current=message;
    message.onend=()=>{if(turn===sequence.current){utterance.current=null;setState('idle');}};message.onerror=()=>{if(turn===sequence.current){utterance.current=null;setState('idle');setError('No se pudo reproducir la voz del navegador.');}};
    setState('playing');window.speechSynthesis.speak(message);return;
   }
   const controller=new AbortController();pending.current=controller;
   const response=await fetch('/api/voice/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source,voiceId,rate,centreId:centreId||null}),signal:controller.signal});
   if(!response.ok){const body=await response.json();throw Error(body.error??'No se pudo generar la muestra.');}
   const blob=await response.blob();if(turn!==sequence.current)return;
   if(!response.headers.get('content-type')?.startsWith('audio/wav'))throw Error('La respuesta de audio no es válida.');
   url.current=URL.createObjectURL(blob);const player=new Audio(url.current);audio.current=player;
   player.onended=()=>{if(turn===sequence.current){stop();setState('idle');}};
   player.onerror=()=>{if(turn===sequence.current){stop();setState('idle');setError('El navegador no pudo reproducir el audio.');}};
   try{await player.play();if(turn===sequence.current)setState('playing');}
   catch(e){if(turn!==sequence.current)return;if(e&&typeof e==='object'&&'name' in e&&e.name==='NotAllowedError'){setState('ready');setError('La muestra está lista. Pulsa Reproducir muestra para escucharla.');}else throw e;}
  }catch(e){if(turn===sequence.current){stop();setState('idle');setError(e instanceof Error?e.message:'No se pudo probar la voz.');}}
 };
 const resume=()=>{const turn=sequence.current;setError('');audio.current?.play().then(()=>{if(turn===sequence.current)setState('playing');}).catch(()=>{if(turn===sequence.current)setError('No se pudo reproducir la muestra. Revisa el permiso de audio del navegador.');});};
 return <div className="space-y-2 rounded border p-3 text-sm"><div className="flex gap-2"><button type="button" className="rounded border p-2 disabled:opacity-50" disabled={state==='loading'||state==='playing'} onClick={state==='ready'?resume:play}>{state==='loading'?'Preparando muestra…':state==='ready'?'Reproducir muestra':'Escuchar voz seleccionada'}</button><button type="button" className="rounded border p-2 disabled:opacity-50" disabled={state==='idle'} onClick={()=>{stop();setState('idle');}}>Detener prueba</button></div><p>Escucha una frase de ejemplo con la voz y velocidad elegidas, sin guardar el asistente. Las voces personales se sintetizan con tu referencia privada. La prueba se detiene al cambiar la selección o salir.</p><p role="status">{error|| (state==='playing'?'Reproduciendo prueba de voz…':state==='loading'?'El motor está preparando el audio; puedes cancelar.':'')}</p></div>;
}
