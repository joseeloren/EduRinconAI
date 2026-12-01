'use client';
import { useEffect,useRef,useState } from 'react';
import { useLocale } from 'next-intl';
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog';
import { INSTRUMENT,items,helpAnchors,satisfactionAnchors,type FeedbackAnswers } from '@/lib/learning/instrument';
type Session={context:'activity'|'session';instrument:string;status:string;revision:number;answers:FeedbackAnswers|null;finishedAt:string|null;attempt:number};
const empty:FeedbackAnswers={usefulness:null,understanding:null,autonomy:null,satisfaction:null,achievement:'unable',comment:'',wordCloudConsent:false};
export function LearningFeedback({chatId}:{chatId:string}){
 const lang=useLocale()==='en'?'en':'es',en=lang==='en',endpoint='/api/chat/'+chatId+'/feedback';
 const [open,setOpen]=useState(false),[session,setSession]=useState<Session|null>(null),[answers,setAnswers]=useState<FeedbackAnswers>(empty);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[editing,setEditing]=useState(false),[confirm,setConfirm]=useState(false);
 const pending=useRef<{signature:string;commandId:string}|null>(null);
 useEffect(()=>{
  let lastInteraction=Date.now(),active=false;
  const touch=(e:Event)=>{if(e.isTrusted)lastInteraction=Date.now();};
  async function observe(){
   const visible=document.visibilityState==='visible'&&document.hasFocus()&&Date.now()-lastInteraction<60000;
   if(!visible&&!active)return;active=visible;
   await fetch(endpoint,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:crypto.randomUUID(),kind:visible?'active':'pause'}),keepalive:true}).catch(()=>{});
  }
  const pause=()=>{if(!active)return;active=false;void fetch(endpoint,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:crypto.randomUUID(),kind:'pause'}),keepalive:true}).catch(()=>{});};
  for(const type of ['keydown','pointerdown','scroll'])window.addEventListener(type,touch,{passive:true});
  const timer=setInterval(()=>void observe(),15000);document.addEventListener('visibilitychange',observe);window.addEventListener('blur',pause);window.addEventListener('pagehide',pause);
  return()=>{clearInterval(timer);for(const type of ['keydown','pointerdown','scroll'])window.removeEventListener(type,touch);document.removeEventListener('visibilitychange',observe);window.removeEventListener('blur',pause);window.removeEventListener('pagehide',pause);pause();};
 },[endpoint]);
 async function command(action:string,s:Session,data?:FeedbackAnswers){
  const signature=JSON.stringify({action,revision:s.revision,data});
  if(pending.current?.signature!==signature)pending.current={signature,commandId:crypto.randomUUID()};
  const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({commandId:pending.current.commandId,instrument:s.instrument,expectedRevision:s.revision,action,...(data?{answers:data}:{})})});
  const body=await r.json();if(!r.ok)throw Error(body.error);pending.current=null;setSession(body);setAnswers(body.answers??empty);return body as Session;
 }
 async function load(){
  setBusy(true);setError('');setNotice('');setConfirm(false);setEditing(false);
  try{const r=await fetch(endpoint,{cache:'no-store'}),body=await r.json();if(!r.ok)throw Error(body.error);let s=body as Session;if(!s.finishedAt)s=await command('finish',s);setSession(s);setAnswers(s.answers??empty);}catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 async function save(action:string){if(!session)return;setBusy(true);setError('');setNotice('');try{await command(action,session,['submit','correct','draft'].includes(action)?answers:undefined);setEditing(false);setConfirm(false);setNotice(en?'Saved. You can continue chatting.':'Guardado. Puedes seguir conversando.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const locked=session?.status==='SUBMITTED'&&!editing,unsupported=session&&session.instrument!==INSTRUMENT;
 return <div className="border-b bg-white px-4 py-2 text-sm">
  <button className="rounded border px-3 py-2 text-blue-800 focus-visible:ring-2" onClick={()=>{setOpen(true);void load();}}>{en?'Finish task / rate session help':'Finalizar tarea / valorar la ayuda de la sesión'}</button>
  <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader>
   <DialogTitle>{session?.context==='activity'?(en?'Finish task and rate the help':'Finalizar tarea y valorar la ayuda'):(en?'Rate session help':'Valorar la ayuda de la sesión')}</DialogTitle>
   <DialogDescription>{en?'Voluntary perception questionnaire, not a grade or a validated learning test. Skipping it never blocks the chat. One chat is one attempt.':'Cuestionario voluntario de percepción, sin nota ni validación como prueba de aprendizaje. Omitirlo nunca bloquea el chat. Una conversación equivale a un intento.'}</DialogDescription>
  </DialogHeader>
  {session&&<><p className="text-sm">{session.context==='session'?(en?'This chat has no assigned activity. This is a session rating, not a task submission.':'Este chat no tiene actividad asignada. Se valora la sesión; no se registra una entrega académica.'):(en?'Completion is self-reported; it does not prove academic achievement.':'La finalización es declarada por ti; no demuestra un logro académico.')}</p><p className="text-xs text-gray-600">{session.instrument} · {en?'Attempt':'Intento'} 1 · {en?'Revision':'Revisión'} {session.revision}</p></>}
  {error&&<p role="alert" className="text-red-700">{error} <button className="underline" disabled={busy} onClick={()=>void load()}>{en?'Reload':'Recargar'}</button></p>}
  {notice&&<p role="status" className="text-green-800">{notice}</p>}{busy&&<p role="status">{en?'Saving / loading…':'Guardando / cargando…'}</p>}
  {unsupported&&<p role="alert">{en?'This instrument requires an updated form. Your previous answer is preserved.':'Este instrumento requiere un formulario actualizado. Se conserva tu respuesta anterior.'}</p>}
  {session&&!unsupported&&<form onSubmit={e=>{e.preventDefault();if(confirm)void save(editing?'correct':'submit');else setConfirm(true);}} className="space-y-4">
   <fieldset disabled={busy||locked||confirm} className="space-y-4">
    {items.map(item=><fieldset key={item.key} className="rounded border p-3"><legend className="px-1 font-medium">{item[lang]}</legend><div className="grid gap-2 sm:grid-cols-2">{(item.key==='satisfaction'?satisfactionAnchors:helpAnchors)[lang].map((label,i)=><label key={i} className="flex items-center gap-2"><input type="radio" name={item.key} value={i+1} checked={answers[item.key]===i+1} onChange={()=>setAnswers({...answers,[item.key]:i+1})}/>{i+1} · {label}</label>)}<label className="flex items-center gap-2"><input type="radio" name={item.key} value="unable" checked={answers[item.key]===null} onChange={()=>setAnswers({...answers,[item.key]:null})}/>{en?'Unable to rate':'No puedo valorar'}</label></div></fieldset>)}
    <label className="block font-medium">{en?'Did you achieve what you set out to do? (self-reported)':'¿Has logrado lo que te proponías? (declaración personal)'}<select className="mt-2 block w-full rounded border p-2" value={answers.achievement} onChange={e=>setAnswers({...answers,achievement:e.target.value as FeedbackAnswers['achievement']})}>{[['unable',en?'Unable to rate':'No puedo valorar'],['yes',en?'Yes':'Sí'],['partly',en?'Partly':'Parcialmente'],['no','No']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <label className="block">{en?'Optional comment (max. 1000 characters; avoid names or personal information)':'Comentario opcional (máx. 1000 caracteres; evita nombres y datos personales)'}<textarea className="mt-2 block w-full rounded border p-2" maxLength={1000} rows={3} value={answers.comment} onChange={e=>setAnswers({...answers,comment:e.target.value})}/></label>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={Boolean(answers.wordCloudConsent)} onChange={e=>setAnswers({...answers,wordCloudConsent:e.target.checked})}/>{en?'I allow words from this comment to contribute to the protected, aggregate word cloud. Optional; no academic consequences.':'Autorizo usar palabras de este comentario en la nube agregada y protegida. Es opcional y no tiene consecuencias académicas.'}</label>
    <p className="text-xs text-gray-600">{en?'Corrections affect unpublished reports. For an already published month, ask administration to withdraw the monthly report.':'Las correcciones afectan a informes aún no publicados. Para un mes ya publicado, solicita a administración que retire el informe mensual.'}</p>
   </fieldset>
   {locked?<button type="button" className="rounded border px-3 py-2" onClick={()=>setEditing(true)}>{en?'Correct my answer (previous revision preserved)':'Corregir mi respuesta (se conserva la revisión anterior)'}</button>:<>
    {confirm&&<p role="status">{en?'Review your choices above and confirm. You can correct them later.':'Revisa tus opciones arriba y confirma. Podrás corregirlas después.'}</p>}
    <div className="flex flex-wrap gap-2"><button type="submit" disabled={busy} className="rounded bg-blue-700 px-3 py-2 text-white disabled:opacity-50">{confirm?(en?'Confirm submission':'Confirmar envío'):(en?'Review answer':'Revisar respuesta')}</button>
    {confirm?<button type="button" className="rounded border px-3 py-2" onClick={()=>setConfirm(false)}>{en?'Back to editing':'Volver a editar'}</button>:!editing&&<><button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={()=>void save('draft')}>{en?'Save draft':'Guardar borrador'}</button><button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={()=>void save('skip')}>{en?'Skip questionnaire':'Omitir cuestionario'}</button></>}
    </div></>}
  </form>}
  </DialogContent></Dialog>
 </div>;
}
