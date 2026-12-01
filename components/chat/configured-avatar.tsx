'use client';
import React,{useEffect,useState,useCallback,type RefObject} from 'react';
import dynamic from 'next/dynamic';
import {Info} from 'lucide-react';
import {backgroundColors,defaultPresentation,type AvatarPresentation} from '@/lib/avatars/config';
import {historicalAvatar} from '@/lib/avatars/catalogue';
const AvatarCanvas=dynamic(()=>import('./avatar-canvas'),{ssr:false,loading:()=> <p role="status" className="p-4 text-sm">Cargando avatar 3D…</p>});
const BabylonAvatar=dynamic(()=>import('./babylon-avatar').then(module=>module.BabylonAvatar),{ssr:false,loading:()=> <p role="status" className="p-4 text-sm">Cargando Babylon.js…</p>});

export function ConfiguredAvatar({config,assetUrl,speaking=false,audio,videoRef,legacy=false,compact=false}:{config?:AvatarPresentation|null;assetUrl?:string;speaking?:boolean;audio?:HTMLAudioElement|null;videoRef?:RefObject<HTMLVideoElement|null>;legacy?:boolean;preferenceScope?:string;compact?:boolean}){
 const c=config??defaultPresentation;
 const [videoActive,setVideoActive]=useState(false);
 const [ready,setReady]=useState<boolean|null>(null),[failed,setFailed]=useState(false);
 const [credits,setCredits]=useState<{name:string;license:string;provenance?:string;format?:string}|null>(null);
 useEffect(()=>{setCredits(null);if(c.model!=='asset'||!assetUrl)return;const abort=new AbortController();fetch(assetUrl+(assetUrl.includes('?')?'&':'?')+'metadata=1',{signal:abort.signal,cache:'no-store'}).then(r=>r.ok?r.json():null).then(row=>{if(row&&typeof row.name==='string'&&typeof row.license==='string')setCredits({...row,format:row.format??row.metadata?.format});}).catch(()=>{});return()=>abort.abort();},[assetUrl,c.model]);
 const key=JSON.stringify(c)+'|'+(assetUrl??'');
 useEffect(()=>{setFailed(false);},[key]);
 useEffect(()=>{if(c.model==='avtr-1')return;let gl:WebGLRenderingContext|null=null;try{const canvas=document.createElement('canvas');gl=canvas.getContext('webgl2') as any||canvas.getContext('webgl');setReady(Boolean(gl));gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{setReady(false);}},[c.model]);
 const fail=useCallback(()=>setFailed(true),[]);
 if(c.model==='none')return <div className="p-2 text-sm text-muted-foreground" role="status">Sin avatar</div>;
 if(c.model==='avtr-1')return (
  <section className="flex h-full flex-col overflow-hidden rounded-lg bg-slate-900" aria-label="Avatar AVTR-1">
   <div className="relative min-h-0 flex-1">
    <video className="absolute inset-0 h-full w-full object-contain" src="/api/avatar-video/idle"
      poster="/api/avatar-video/portrait" autoPlay loop muted playsInline aria-hidden="true"/>
    <video ref={videoRef} className={'absolute inset-0 h-full w-full bg-slate-900 object-contain '+(videoActive?'':'invisible')}
      playsInline preload="none" onPlaying={()=>setVideoActive(true)} onEmptied={()=>setVideoActive(false)} aria-label="Retrato AVTR-1"/>
   </div>
   {!compact&&<p className="px-2 py-1 text-sm text-white">AVTR-1 · Retrato animado bajo demanda</p>}
  </section>
 );
 const missingAsset=c.model==='asset'&&!assetUrl;
 const available=ready&&!failed&&!legacy&&!missingAsset;
 const useBabylon=c.model==='asset'&&c.renderer==='babylon'&&credits?.format==='glb';
 const name=historicalAvatar(c.model)?.label??(c.model==='asset'?credits?.name??'Modelo privado seleccionado':c.model==='robot'?'Robot geométrico':'Docente geométrico');
 return <section className="relative flex flex-col h-full min-h-40 rounded-lg overflow-hidden" style={{background:backgroundColors[c.background],color:c.background==='dark'?'#f8fafc':'#172033'}} aria-label="Avatar del asistente">
  {!compact&&<p className="px-2 pt-2 text-sm font-medium">{name}</p>}
  <p className={compact?'sr-only':'p-2 text-xs'}>{speaking?'Lectura en curso':'En reposo'}{available?' · 3D animado':''}</p>
  <div className="flex-1 relative min-h-24">{available?useBabylon?<BabylonAvatar key={key} url={assetUrl!} onFailure={fail}/>:<AvatarCanvas key={key} config={c} assetUrl={assetUrl} speaking={speaking} audio={audio} motion onFailure={fail}/>:<p className="p-4 text-sm" role="status">{legacy?'Modelo histórico pendiente de revisión; selecciona un avatar autorizado en la ficha.':missingAsset?'Falta el acceso autorizado al modelo privado; no se cargará otro avatar en su lugar.':failed?'El modelo 3D no está disponible. Puedes continuar con el chat.':ready===false?'WebGL no está disponible en este navegador. El avatar requiere 3D; puedes continuar con el chat.':'Preparando vista 3D…'}</p>}</div>
  <details open={!compact} className={compact?'absolute bottom-2 right-2 z-20 text-xs':'text-xs'}><summary hidden={!compact} className="cursor-pointer rounded-full bg-white/80 px-2 py-1 text-slate-700" aria-label="Información del avatar" title="Información del avatar"><Info className="h-4 w-4"/></summary><div className={compact?'absolute bottom-full right-0 mb-2 max-h-48 w-64 max-w-[80vw] overflow-y-auto rounded border bg-white p-2 text-slate-700 shadow-md':''}>
  {compact&&<p className="p-2 font-medium">{name}</p>}
  {credits&&<div className="p-2 text-xs"><p className="break-words">{credits.name} · {credits.license}</p>{credits.provenance&&<details><summary>Procedencia</summary><p className="whitespace-pre-wrap">{credits.provenance}</p></details>}</div>}
  {historicalAvatar(c.model)&&<p className="hidden lg:block p-2 text-xs">Catálogo anterior · {historicalAvatar(c.model)?.label}. Original conservado.</p>}
  {available&&<p className="hidden lg:block p-2 text-xs">{c.model==='legacy-profe'?'Animaciones originales y apertura de boca aproximada con audio compatible.':c.model==='asset'?'Movimiento durante la lectura. Los modelos compatibles con HeadAudio pueden sincronizar la boca con el audio.':'Gestos corporales durante la lectura según el modelo.'}</p>}
 </div></details>
 </section>;
}
