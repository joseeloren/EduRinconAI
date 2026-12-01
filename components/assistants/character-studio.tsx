'use client';
import React,{useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
const StudioBuilder=dynamic(()=>import('./studio-builder'),{ssr:false,loading:()=> <p role="status">Preparando editor modular…</p>});
const HumanBuilder=dynamic(()=>import('./human-builder'),{ssr:false,loading:()=> <p role="status">Preparando editor de humanos…</p>});
const AraBuilder=dynamic(()=>import('./ara-builder').then(module=>module.AraBuilder),{ssr:false,loading:()=> <p role="status">Preparando generador Ara 3D…</p>});
 type Credits={license:string;provenance:string};
export function CharacterStudio({onExport,scope='session',busy=false}:{onExport:(file:File,credits?:Credits)=>Promise<void>;scope?:string;busy?:boolean}){
 const [open,setOpen]=useState(false),[notice,setNotice]=useState(''),[human,setHuman]=useState(true),[ara,setAra]=useState(false),[rightsConfirmed,setRightsConfirmed]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null),dialog=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);trigger.current?.focus();}if(event.key==='Tab'){const elements=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]')??[]),first=elements[0],last=elements.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);},[open]);
 const deliver=async(file:File,credits?:Credits)=>{if(!rightsConfirmed){setNotice('Confirma que puedes usar estos recursos en tu centro antes de guardar el avatar.');return;}if(busy)return;setNotice('Guardando el avatar y aplicándolo a esta ficha…');try{await onExport(file,credits);setOpen(false);setNotice('Avatar guardado y seleccionado. Guarda el asistente para conservarlo en esta versión.');}catch(error){setNotice(error instanceof Error?error.message:'No se pudo guardar el avatar. Puedes volver a intentarlo.');}};
 const start=()=>{setNotice('');setHuman(true);setAra(false);setRightsConfirmed(false);setOpen(true);};
 return <div className="space-y-2">
  <button ref={trigger} type="button" className="rounded border px-3 py-2" onClick={start}>Crear personaje 3D</button>
  <p className="text-sm">Crea un avatar desde esta aplicación y guárdalo directamente en la ficha.</p>
  {notice&&<p role="status" className="text-sm">{notice}</p>}
  {open&&<div ref={dialog} role="dialog" aria-modal="true" aria-label="Creador de personajes" className="fixed inset-2 z-50 bg-background border rounded-xl p-3 flex flex-col gap-2">
   <div className="flex flex-wrap justify-between gap-3"><p className="font-semibold">Crear personaje 3D</p><button type="button" className="rounded border px-3 py-2" onClick={()=>setOpen(false)}>Cerrar</button></div>
   <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de creador"><button type="button" className="rounded border px-3 py-2" aria-pressed={!ara&&human} onClick={()=>{setAra(false);setHuman(true);}}>Humano realista</button><button type="button" className="rounded border px-3 py-2" aria-pressed={!ara&&!human} onClick={()=>{setAra(false);setHuman(false);}}>Estilizado</button><button type="button" className="rounded border px-3 py-2" aria-pressed={ara} onClick={()=>setAra(true)}>Ara 3D</button></div>
   <label className="flex items-start gap-2 rounded border p-2 text-sm"><input type="checkbox" checked={rightsConfirmed} onChange={event=>setRightsConfirmed(event.target.checked)}/>Confirmo que puedo usar los recursos incluidos para crear y mostrar este avatar en mi centro.</label>
   {ara?<AraBuilder key={scope} onExport={file=>deliver(file,{license:'Ara 3D Gen · código MIT; personajes CC0 (MakeHuman); animaciones de CMU Graphics Lab Motion Capture Database.',provenance:'Creado en el generador Ara 3D integrado en MentorIA-FP. Paquete ara3d 0.22.0.'})}/>:human?<HumanBuilder key={scope} scope={scope} onExport={deliver}/>:<StudioBuilder key={scope} scope={scope} onExport={deliver}/>}
   {notice&&<p role="status">{notice}</p>}
  </div>}
 </div>;
}
