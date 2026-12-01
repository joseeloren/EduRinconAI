'use client';
import React,{useEffect,useRef,useState} from 'react';
import type {PersonalVoiceSummary} from '@/lib/tts/personal-config';
import {spanishVoiceReferenceScript} from '@/lib/tts/reference-script';
export function PersonalVoiceLibrary({centreId,onChange}:{centreId:string;onChange:()=>void}){
 const [rows,setRows]=useState<PersonalVoiceSummary[]>([]),[name,setName]=useState(''),[language,setLanguage]=useState('es'),[transcript,setTranscript]=useState(''),[confirmed,setConfirmed]=useState(false),[file,setFile]=useState<Blob|null>(null),[preview,setPreview]=useState(''),[recording,setRecording]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const fileInput=useRef<HTMLInputElement|null>(null);
 const media=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),mounted=useRef(true),pending=useRef(false),scope=useRef(centreId);scope.current=centreId;
 const stop=()=>{if(timer.current)clearTimeout(timer.current);timer.current=null;try{if(media.current?.state==='recording')media.current.stop();}finally{stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;}setRecording(false);};
 const load=async()=>{const id=centreId;const response=await fetch('/api/personal-voices?'+new URLSearchParams({centreId:id}));if(!response.ok)throw Error('No se pudo cargar tu biblioteca privada.');const data=await response.json();if(mounted.current&&scope.current===id)setRows(data);};
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(timer.current)clearTimeout(timer.current);if(media.current?.state==='recording')media.current.stop();stream.current?.getTracks().forEach(t=>t.stop());};},[]);
 useEffect(()=>{stop();setFile(null);setConfirmed(false);setRows([]);load().catch(e=>{if(mounted.current)setMessage(e.message);});},[centreId]);
 useEffect(()=>{if(!file){setPreview('');return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
 const record=async()=>{
  if(pending.current||recording)return;pending.current=true;setBusy(true);setMessage('');const requestedScope=centreId;
  try{
   if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw Error('Este navegador no permite grabar aquí. Usa HTTPS y permite el micrófono, o sube un archivo.');
   const input=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
   if(!mounted.current||scope.current!==requestedScope){input.getTracks().forEach(t=>t.stop());return;}
   stream.current=input;const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(type=>MediaRecorder.isTypeSupported(type));const recorder=new MediaRecorder(input,mime?{mimeType:mime}:undefined);media.current=recorder;
   const chunks:BlobPart[]=[];let size=0;recorder.ondataavailable=e=>{size+=e.data.size;if(size<=10*1024*1024)chunks.push(e.data);else if(media.current===recorder)stop();};
   recorder.onstop=()=>{input.getTracks().forEach(t=>t.stop());if(mounted.current&&scope.current===requestedScope&&media.current===recorder){setRecording(false);setFile(size<=10*1024*1024?new Blob(chunks,{type:recorder.mimeType}):null);setConfirmed(false);if(size>10*1024*1024)setMessage('La grabación supera 10 MiB.');}};
   recorder.onerror=()=>{stop();if(mounted.current)setMessage('No se pudo grabar el audio. Puedes subir un archivo.');};
   setFile(null);if(fileInput.current)fileInput.current.value='';setConfirmed(false);recorder.start();setRecording(true);timer.current=setTimeout(stop,29000);
  }catch(e){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(mounted.current)setMessage(e instanceof Error?e.message:'No se pudo abrir el micrófono.');}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 };
 const save=async()=>{if(!file)return;setBusy(true);setMessage('');const id=centreId;try{
  const data=new FormData();data.set('file',file,'reference');data.set('name',name);data.set('language',language);data.set('transcript',transcript);data.set('centreId',centreId);data.set('confirmed',String(confirmed));
  const response=await fetch('/api/personal-voices',{method:'POST',body:data});const result=await response.json();if(!response.ok)throw Error(result.error);
  if(mounted.current&&scope.current===id){setFile(null);if(fileInput.current)fileInput.current.value='';setConfirmed(false);setMessage('Voz guardada. Elígela en Fuente de voz → OmniVoice → Voz OmniVoice y guarda el asistente.');await load();onChange();}
 }catch(e){if(mounted.current)setMessage(e instanceof Error?e.message:'No se pudo guardar la voz.');}finally{if(mounted.current)setBusy(false);}};
 const retire=async(id:string)=>{setBusy(true);try{const response=await fetch('/api/personal-voices/'+id,{method:'DELETE'});if(!response.ok)throw Error('No se pudo retirar la voz.');await load();onChange();setMessage('Voz retirada: ya no se puede seleccionar ni sintetizar en chats anteriores.');}catch(e){setMessage(e instanceof Error?e.message:'No se pudo retirar.');}finally{setBusy(false);}};
 return <details className="rounded border p-3"><summary className="cursor-pointer font-medium">Mis voces personales · grabar o subir</summary><div className="space-y-3 pt-3 text-sm">
  <p>Biblioteca privada del propietario y centro seleccionado. Solo puedes guardar tu propia voz. La muestra no se entrega al alumnado; se usa localmente para sintetizar las respuestas de asistentes autorizados. No se verifica automáticamente la identidad ni el parecido.</p>
  <label className="block">Nombre de la voz<input className="block w-full rounded border p-2" value={name} maxLength={100} onChange={e=>setName(e.target.value)} placeholder="José Francisco"/></label>
  <label className="block">Idioma de mi voz<select className="block rounded border p-2" value={language} onChange={e=>setLanguage(e.target.value)}><option value="es">Español</option><option value="en">Inglés</option></select></label>
  <label className="block">Transcripción exacta de la muestra<textarea className="block w-full rounded border p-2" value={transcript} maxLength={2000} onChange={e=>setTranscript(e.target.value)} placeholder="Escribe exactamente lo que vas a leer o lo que se escucha en el archivo."/></label>
  <p>Lee la transcripción con naturalidad y sin música u otras voces. Se admiten 3–30 segundos y 10 MiB; recomendamos una muestra clara de 15–25 segundos. La grabación se detiene automáticamente a los 29 segundos.</p>
  {language==='es'&&<section aria-label="Texto sugerido para grabar en español" className="space-y-2 rounded border bg-muted/40 p-3">
   <p className="font-medium">Texto recomendado · unos 20–25 segundos</p>
   <blockquote className="border-l-2 pl-3 leading-relaxed">{spanishVoiceReferenceScript}</blockquote>
   <details><summary className="cursor-pointer">Consejos para grabar esta muestra</summary><p>Pulsa «Usar este texto en la transcripción» y después «Grabar mi voz». Lee solo el párrafo, con tu voz y acento habituales, sin exagerar la entonación. Haz pausas breves en los puntos y una pregunta natural.</p>
   <p>Graba en un lugar silencioso, sin música, eco u otras voces. Mantén el micrófono a unos 15–20 cm y evita soplar directamente hacia él. La duración es orientativa: no corras ni alargues las palabras para llegar a un tiempo exacto. Si la frase se corta o te equivocas, repite la toma o corrige la transcripción para que coincida exactamente.</p>
   </details>
   <button type="button" className="rounded border p-2 disabled:opacity-50" disabled={busy||recording||Boolean(file)} onClick={()=>{setTranscript(spanishVoiceReferenceScript);setConfirmed(false);setMessage('Texto preparado. Pulsa Grabar mi voz y lee el párrafo completo.');}}>Usar este texto en la transcripción</button>
   {file&&<p>Ya tienes una muestra preparada. Este botón no sustituye su transcripción: comprueba manualmente que el texto coincide con lo grabado.</p>}
  </section>}
  <div className="flex gap-2"><button type="button" disabled={busy||recording} className="rounded border p-2" onClick={record}>Grabar mi voz</button><button type="button" disabled={!recording} className="rounded border p-2" onClick={stop}>Detener grabación</button></div>
  <label className="block">Subir muestra de voz<input ref={fileInput} key={centreId} className="block" disabled={busy||recording} type="file" accept="audio/wav,audio/mpeg,audio/mp4,audio/ogg,audio/webm,.wav,.mp3,.m4a,.ogg,.webm" onChange={e=>{const selected=e.target.files?.[0];setConfirmed(false);if(selected&&selected.size>10*1024*1024){setFile(null);setMessage('Máximo 10 MiB.');}else setFile(selected??null);}}/></label>
  {preview&&<audio controls preload="metadata" src={preview} aria-label="Escuchar muestra antes de guardar"/>}
  <label className="flex gap-2"><input type="checkbox" checked={confirmed} disabled={recording} onChange={e=>setConfirmed(e.target.checked)}/>Confirmo que es mi propia voz y autorizo su almacenamiento privado y uso en mis asistentes del centro. Conozco que puedo retirarla para detener su síntesis.</label>
  <button type="button" className="rounded border p-2" disabled={busy||recording||!file||!confirmed||!name.trim()||transcript.trim().length<10} onClick={save}>Guardar voz privada</button>
  <p role="status">{recording?'Grabando… el micrófono se cierra al detener, cambiar de centro o salir.':busy?'Procesando…':message}</p>
  <p>Se guarda una referencia WAV normalizada en PostgreSQL privado; no el archivo original. Hasta 20 referencias por propietario, incluidas las retiradas. Las referencias guardadas son inmutables y no se borran desde esta pantalla. Los pesos de OmniVoice son de uso no comercial y el español sigue siendo experimental.</p>
  <ul className="space-y-2">{rows.map(voice=><li className="rounded border p-2" key={voice.id}><p>{voice.name} · {voice.language} · {(voice.durationMs/1000).toFixed(1)} s{voice.retiredAt?' · retirada':''}</p><audio controls preload="none" src={'/api/personal-voices/'+voice.id} aria-label={'Escuchar referencia privada '+voice.name}/>{!voice.retiredAt&&<button type="button" disabled={busy} className="rounded border p-2" onClick={()=>retire(voice.id)}>Retirar {voice.name}</button>}</li>)}</ul>
 </div></details>;
}
