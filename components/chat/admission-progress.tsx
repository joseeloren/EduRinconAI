'use client';
import {useEffect,useState} from 'react';
import {useLocale} from 'next-intl';
type Job={id:string;state:string;position:number|null};
export function AdmissionProgress({id,busy,onCancel}:{id:string|null;busy:boolean;onCancel:()=>void}){
 const en=useLocale()==='en',[lastJob,setJob]=useState<Job|null>(null);
 const job=lastJob?.id===id?lastJob:null;
 useEffect(()=>{
  if(!id||!busy)return;
  const controller=new AbortController();
  let timer:ReturnType<typeof setTimeout>;
  const poll=async()=>{
   try{
    const r=await fetch('/api/inference/requests/'+id+'?poll=1',{cache:'no-store',signal:controller.signal});
    if(r.status===200){const next:Job=await r.json();if(!controller.signal.aborted)setJob(next);}
   }catch{}
   if(!controller.signal.aborted)timer=setTimeout(poll,1000);
  };
  void poll();
  return()=>{controller.abort();clearTimeout(timer);};
 },[id,busy]);
 if(!busy||!id)return null;
 function cancel(){
  if(job?.state==='WAITING'||job?.state==='RUNNING'){
   void fetch('/api/inference/requests/'+id,{method:'DELETE'}).catch(()=>{});
  }
  onCancel();
 }
 return <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-blue-50 p-3 text-sm"><p role="status" aria-live="polite">{job?.state==='WAITING'?(en?'Waiting in queue · position ':'En cola · posición ')+job.position:job?.state==='STOPPING'?(en?'Cancelling…':'Cancelando…'):job?.state==='ORPHANED'?(en?'Reservation requires administrator review.':'La reserva necesita revisión administrativa.'):(en?'Processing. The answer will appear when complete.':'Procesando. La respuesta aparecerá cuando termine.')}</p><button type="button" className="rounded border bg-white px-3 py-1" onClick={cancel}>{en?'Cancel request':'Cancelar solicitud'}</button></div>;
}
