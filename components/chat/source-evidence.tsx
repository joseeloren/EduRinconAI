'use client';

import {DismissibleError} from './dismissible-error';

import { useState } from 'react';

import { useLocale } from 'next-intl';

import type { Source } from '@/lib/rag/policy';

type PublicEvidence={policy?:string;context?:{messages:number;truncated:boolean};runId:string;status:string;sources:Omit<Source,'content'>[]};

export function SourceEvidence({chatId,annotations}:{chatId?:string;annotations?:unknown[]}){

 const locale=useLocale(),en=locale==='en';

 const [detail,setDetail]=useState<Source|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);

 const data=(annotations?.find((a:any)=>a?.rag) as {rag:PublicEvidence}|undefined)?.rag;

 if(!data||!chatId)return null;

 const labels:Record<string,[string,string]>={out_of_scope:['Fuera del temario','Outside coursework'],grounded:['Extractos verificados','Verified excerpts'],no_sources:['Sin fuentes disponibles','No sources available'],no_match:['Sin respaldo suficiente','Insufficient support'],embedding_unavailable:['Búsqueda no disponible','Search unavailable'],model_unavailable:['Modelo no disponible','Model unavailable'],unverified_answer:['Selección no verificable','Unverifiable selection']};

 async function open(chunkId:string){setBusy(true);setError('');setDetail(null);try{const r=await fetch('/api/chat/'+chatId+'/sources/'+chunkId+'?runId='+data!.runId+'&eventId='+crypto.randomUUID(),{cache:'no-store'});if(!r.ok)throw Error();const body=await r.json();setDetail(body.source);}catch{setError(en?'This source is unavailable or access was withdrawn.':'Esta fuente no está disponible o se ha retirado el acceso.');}finally{setBusy(false);}}

 return <section className="mt-3 space-y-2 border-t pt-2 text-xs">{data.status==='grounded'?<details><summary className="cursor-pointer text-blue-700">{en?'Sources':'Fuentes'} ({data.sources.length})</summary><div className="mt-2 space-y-2"><p className="font-semibold">{en?'Document search':'Consulta documental'} · {data.status==='grounded'&&data.policy?.startsWith('socratic-')?(en?'Socratic guidance':'Guía socrática'):labels[data.status]?.[en?1:0]??data.status}</p>{data.policy==='socratic-context-v2'&&<p>{en?'Generated question based on this chat and selected materials; not a verified verbatim quotation.':'Orientación generada con el contexto de este chat y los materiales seleccionados; no es una cita literal verificada.'}</p>}{!!data.sources.length&&<><p>{en?'Server-verified references; similarity is not confidence in the answer.':'Referencias verificadas por el servidor; la similitud no es confianza en la respuesta.'}</p><ol className="space-y-2">{data.sources.map((s,i)=><li key={s.chunkId}><button disabled={busy} onClick={()=>void open(s.chunkId)} className="text-left text-blue-700 underline disabled:opacity-50">[{i+1}] {s.name} · v{s.version} · {s.page?(en?'page ':'página ')+s.page:s.section}</button></li>)}</ol></>}</div></details>:<p>{labels[data.status]?.[en?1:0]??data.status}</p>}{data.context?.truncated&&<p>{en?'Earlier context was trimmed. Restate any important details.':'Se ha recortado el contexto antiguo. Recuerda al tutor los datos importantes si hace falta.'}</p>}{busy&&<p role="status">{en?'Loading source…':'Cargando fuente…'}</p>}{error&&<DismissibleError english={en} onClose={()=>setError('')}>{error}</DismissibleError>}{detail&&<div className="space-y-2 rounded border bg-white p-3"><p>{detail.name} · v{detail.version} · {detail.page?(en?'page ':'página ')+detail.page:detail.section}</p><p className="break-all font-mono">SHA-256: {detail.sha256}</p><pre className="whitespace-pre-wrap font-sans">{detail.content}</pre><button className="underline" onClick={()=>setDetail(null)}>{en?'Close source':'Cerrar fuente'}</button></div>}</section>;

}

