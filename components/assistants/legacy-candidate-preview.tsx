'use client';
import React,{useState} from 'react';
import dynamic from 'next/dynamic';
import {defaultPresentation} from '@/lib/avatars/config';
const AvatarCanvas=dynamic(()=>import('@/components/chat/avatar-canvas'),{ssr:false});
type Revision={id:string;revision:string;sha256:string;visualReview?:{status:string;summary:string;findings:string[];date:string}|null};
/** Opt-in admin review. Changing version closes and releases the previous scene. */
export function LegacyCandidatePreview({id,format,revisions=[],onRevision}:{id:string;format:string;revisions?:Revision[];onRevision?:(id:string)=>void}){
 const [selected,setSelected]=useState(revisions[0]?.id??''),[open,setOpen]=useState(false),[speaking,setSpeaking]=useState(false),[failed,setFailed]=useState(false);
 const active=revisions.find(r=>r.id===selected),visual=active?.visualReview;
 const url='/api/admin/avatar-legacy/'+id+'/candidate'+(selected?'?revision='+encodeURIComponent(selected):'');
 return <div className="space-y-2">
  {revisions.length>0&&<><label className="block">Versión de la copia<select className="block border rounded p-2 w-full bg-background" value={selected} onChange={e=>{setSelected(e.target.value);onRevision?.(e.target.value);setOpen(false);setSpeaking(false);setFailed(false);}}>{revisions.map(r=><option key={r.id} value={r.id}>{r.revision} · {r.sha256.slice(0,12)}</option>)}</select></label><p className="text-sm break-all">SHA-256 de la copia seleccionada: {active?.sha256}</p><a className="underline" href={url}>Descargar esta versión privada</a></>}
  {visual?<div role="status" className="border border-amber-600 rounded p-3 space-y-2"><h3 className="font-semibold">Revisión visual: {visual.status==='needs-repair'?'con incidencias':'corregida con observaciones'}</h3><p>{visual.summary}</p><ul className="list-disc pl-5">{visual.findings.map(f=><li key={f}>{f}</li>)}</ul><p className="text-sm">Comprobación: {visual.date}. Informe vinculado a esta copia.</p></div>:active&&<p className="text-sm">Sin informe visual asociado en este catálogo. La validación técnica no acredita permiso de uso.</p>}
  <button type="button" className="border rounded p-2" onClick={()=>{setOpen(v=>!v);setFailed(false);setSpeaking(false);}}>{open?'Cerrar previsualización':'Previsualizar copia revisada'}</button>
  {open&&<><p className="text-sm">Revisión privada sin publicar. {format==='vrm'?'La boca aa es orientativa.':'GLB en pose base, sin animaciones ni morphs faciales.'} La vista requiere WebGL. Arrastra para girar y usa la rueda o el gesto de pinza para acercar; cierra y abre para restablecer la vista.</p><div className="h-96 rounded bg-slate-800" role="img" aria-label="Previsualización privada de la copia revisada">{!failed&&<AvatarCanvas key={selected} config={{...defaultPresentation,model:'asset',mode:'3d',framing:'full'}} assetUrl={url} speaking={speaking} inspect onFailure={()=>setFailed(true)}/>}</div>{failed?<p role="status">No se puede mostrar el modelo 3D en este navegador. La descarga privada y el informe siguen disponibles.</p>:format==='vrm'?<button type="button" className="border rounded p-2" aria-pressed={speaking} onClick={()=>setSpeaking(v=>!v)}>{speaking?'Dejar boca en reposo':'Probar boca (aa)'}</button>:null}</>}
 </div>;
}
