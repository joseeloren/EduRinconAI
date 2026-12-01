'use client';
import {useEffect,useState} from 'react';
import {useLocale} from 'next-intl';
import type {interventionReport} from '@/lib/analytics/interventions';
type Report=Awaited<ReturnType<typeof interventionReport>>;
export function InterventionPanel({month,cellId}:{month:string;cellId:string}){
 const en=useLocale()==='en';
 const [report,setReport]=useState<Report|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [notes,setNotes]=useState<Record<string,string>>({}),[states,setStates]=useState<Record<string,string>>({});
 async function load(signal?:AbortSignal){const r=await fetch('/api/analytics/interventions?'+new URLSearchParams({month,cellId}),{cache:'no-store',signal});const body=await r.json();if(!r.ok)throw Error(body.error);setReport(body);}
 useEffect(()=>{const controller=new AbortController();void load(controller.signal).catch(e=>{if(!controller.signal.aborted)setError(e.message);});return()=>controller.abort();},[month,cellId]);
 async function save(rule:string,expectedRevision:number){setBusy(true);setError('');try{const r=await fetch('/api/analytics/interventions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({month,cellId,rule,expectedRevision,expectedProfileId:report?.profile?.id??null,state:states[rule]??'reviewing',note:notes[rule]??''})});const body=await r.json();if(!r.ok)throw Error(body.error);setNotes({...notes,[rule]:''});await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const stateLabel=(state:string)=>({pending:en?'Pending':'Pendiente',reviewing:en?'Under review':'En revisión',action:en?'Action recorded':'Acción registrada',dismissed:en?'Dismissed':'Descartada',resolved:en?'Follow-up completed':'Seguimiento cerrado'}[state]??state);
 return <section className="space-y-4 rounded border bg-white p-4"><h2 className="text-lg font-semibold">{en?'Patterns and teaching follow-up':'Patrones y seguimiento docente'}</h2>
 <p className="text-sm">{en?'Five explainable rules on published perceptions, using the current centre thresholds. No student diagnoses, chat analysis or inference from inactivity. Notes must contain no personal data. Rule descriptions are kept in Spanish.':'Cinco reglas explicables sobre percepciones publicadas con los umbrales vigentes del centro. No diagnostican alumnos ni analizan chats o inactividad. Escribe decisiones sobre la actividad sin nombres ni datos personales.'}</p>
 {report?.profile&&<p className="text-sm">{en?'Centre criteria revision':'Revisión de criterios del centro'}: {report.profile.revision} · {Object.entries(report.profile.thresholds).map(([k,v])=>k+' '+(k==='achievement'?'≥':'≤')+' '+v).join(' · ')}<br/>{report.profile.note}</p>}
 {error&&<p role="alert" className="text-red-700">{error} <button type="button" className="underline" onClick={()=>{setError('');void load().catch(e=>setError(e.message));}}>{en?'Reload':'Recargar'}</button></p>}
 {!report&&!error&&<p role="status">{en?'Loading patterns…':'Cargando patrones…'}</p>}
 {report?.items.length===0&&<p>{en?'No triggered rules in the available data. This does not prove absence of difficulties. Protected items are never treated as zero.':'Ninguna regla activada con los datos disponibles. No demuestra ausencia de dificultades; los ítems protegidos nunca se interpretan como cero.'}</p>}
 {report?.items.map(item=><article key={item.rule} className="space-y-2 rounded border p-3"><h3 className="font-semibold">{item.label} · {stateLabel(item.state)}</h3>
 {item.active===false&&<p className="text-sm font-medium">{en?'Not triggered by current criteria. Previous follow-up is preserved; this does not prove improvement.':'No activada con los criterios actuales. Se conserva el seguimiento anterior; no acredita una mejora.'}</p>}
 <p className="text-sm">{item.numerator} / {item.denominator} = {item.value.toFixed(2)} {item.comparison} {item.threshold} · {item.policy}</p><p>{item.suggestion}</p>
 <form className="space-y-2" onSubmit={e=>{e.preventDefault();void save(item.rule,item.revision);}}><label className="block">{en?'Decision':'Decisión'}<select className="ml-2 rounded border p-2" value={states[item.rule]??'reviewing'} onChange={e=>setStates({...states,[item.rule]:e.target.value})}>{['reviewing','action','dismissed','resolved'].map(s=><option key={s} value={s}>{stateLabel(s)}</option>)}</select></label>
 <label className="block">{en?'Reason, action or follow-up (no personal data)':'Motivo, acción o seguimiento (sin datos personales)'}<textarea required minLength={8} maxLength={2000} value={notes[item.rule]??''} onChange={e=>setNotes({...notes,[item.rule]:e.target.value})} className="block w-full rounded border p-2"/></label><button disabled={busy} className="rounded bg-blue-700 px-3 py-2 text-white disabled:opacity-50">{en?'Record decision':'Registrar decisión'}</button></form>
 <details><summary>{en?'History (latest 50 decisions)':'Historial (últimas 50 decisiones)'} · {item.revision}</summary><ol className="space-y-2">{item.history.map((h:any)=><li key={h.revision} className="whitespace-pre-wrap border-t py-2">#{h.revision} · {stateLabel(h.state)} · {String(h.created_at)} · {en?'Criteria revision':'Revisión de criterios'} {h.profile_revision??0}{h.thresholds&&<p>{item.rule==='achievement'?'≥':'≤'} {h.thresholds[item.rule]}</p>}<p>{h.note}</p></li>)}</ol></details></article>)}
 </section>;
}
