'use client';
import {useCallback,useEffect,useState} from 'react';
import {useLocale} from 'next-intl';
import {Link} from '@/i18n/navigation';
type Student={id:string;name:string;username?:string|null};
type Assignment={id:string;active?:boolean;user:Student};
type Group={id:string;name:string;courseName:string|null;periodName:string|null;assigned:boolean;canAssign:boolean;reason:string};
const matches=(text:string,query:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(query.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase());
async function read<T>(url:string,signal?:AbortSignal):Promise<T>{const r=await fetch(url,{signal,cache:'no-store'});if(!r.ok)throw new Error('No se pudo cargar la información.');const data=await r.json();if(!Array.isArray(data))throw new Error('Respuesta inválida.');return data as T;}
async function mutate(url:string,method:string,body?:unknown){const r=await fetch(url,{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});if(!r.ok){const data=await r.json().catch(()=>({}));throw new Error(data.error||'No se pudo guardar la asignación.');}}
const button='rounded border px-3 py-2 text-sm disabled:opacity-50';
function Row({name,detail,action,disabled,onClick}:{name:string;detail:string;action:string;disabled:boolean;onClick:()=>void}){return <li className="flex flex-wrap items-center justify-between gap-3 rounded border p-3"><div className="min-w-0"><p className="font-medium break-words">{name}</p><p className="text-sm text-muted-foreground">{detail}</p></div><button type="button" className={button} disabled={disabled} onClick={onClick} aria-label={`${action}: ${name}`}>{action}</button></li>;}
export function StudentAssignment({assistantId}:{assistantId:string}){
 const en=useLocale()==='en';
 const [students,setStudents]=useState<Student[]>([]),[assignments,setAssignments]=useState<Assignment[]>([]),[query,setQuery]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const load=useCallback(async(signal?:AbortSignal)=>{setLoading(true);try{const [people,links]=await Promise.all([read<Student[]>(`/api/users?role=STUDENT&assistantId=${assistantId}`,signal),read<Assignment[]>(`/api/assistants/${assistantId}/assign`,signal)]);if(!signal?.aborted){setStudents(people);setAssignments(links);setError('');}}catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Error');}finally{if(!signal?.aborted)setLoading(false);}},[assistantId]);
 useEffect(()=>{const c=new AbortController();void load(c.signal);return()=>c.abort();},[load]);
 async function change(id:string,remove:boolean){setBusy(true);setError('');setNotice('');try{await mutate(`/api/assistants/${assistantId}/assign${remove?`?studentId=${encodeURIComponent(id)}`:''}`,remove?'DELETE':'POST',remove?undefined:{studentId:id});setNotice(en?'Individual assignment saved.':'Asignación individual actualizada.');await load();}catch(e){setError(e instanceof Error?e.message:'Error');}finally{setBusy(false);}}
 const assignedIds=new Set(assignments.map(a=>a.user.id));
 const available=students.filter(s=>!assignedIds.has(s.id)&&matches(`${s.name} ${s.username??''}`,query));
 const selected=assignments.filter(a=>matches(`${a.user.name} ${a.user.username??''}`,query));
 return <div className="space-y-6">
  <p className="rounded border bg-muted/40 p-3">{en?'Assignments do not publish a draft or override centre/course permissions. Removing an individual or group assignment preserves chats. Access may remain through another assignment or a public publication.':'Las asignaciones no publican borradores ni eluden los permisos de centro y curso. Desasignar conserva los chats. El acceso puede mantenerse por otra asignación o porque la versión publicada sea pública en su centro.'}</p>
  <section aria-label={en?'Individual assignments':'Asignaciones individuales'} className="space-y-3">
   <h3 className="text-lg font-semibold">{en?'Students':'Estudiantes'}</h3><p>{en?'Only approved students from this assistant’s centre and course.':'Solo alumnado aprobado del centro y curso de este asistente. Si no aparece un alumno, comprueba su aprobación y la clasificación del asistente.'}</p>
   <label className="block">{en?'Search students by name or username':'Buscar estudiantes por nombre o usuario'}<input className="mt-1 block w-full rounded border p-2" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   {error&&<div role="alert">{error} <button className={button} onClick={()=>void load()} disabled={busy||loading}>{en?'Retry':'Reintentar'}</button></div>}{notice&&<p role="status">{notice}</p>}
   {loading?<p role="status">{en?'Loading students…':'Cargando estudiantes…'}</p>:!error&&<div className="grid gap-4 md:grid-cols-2"><div><h4 className="mb-2 font-medium">{en?'Available':'Disponibles'} ({available.length})</h4><ul className="max-h-96 space-y-2 overflow-y-auto">{available.map(s=><Row key={s.id} name={s.name} detail={s.username??''} action={en?'Assign':'Asignar'} disabled={busy} onClick={()=>void change(s.id,false)}/>)}</ul>{!available.length&&<p>{en?'No matching students available.':'No hay estudiantes disponibles que coincidan.'}</p>}</div><div><h4 className="mb-2 font-medium">{en?'Assigned individually':'Asignados individualmente'} ({selected.length})</h4><ul className="max-h-96 space-y-2 overflow-y-auto">{selected.map(a=><Row key={a.id} name={a.user.name} detail={a.active===false?(en?'Inactive: no longer meets current permissions':'Sin efecto: ya no cumple los permisos actuales'):a.user.username??''} action={en?'Unassign':'Desasignar'} disabled={busy} onClick={()=>void change(a.user.id,true)}/>)}</ul>{!selected.length&&<p>{en?'No matching individual assignments.':'No hay asignaciones individuales que coincidan.'}</p>}</div></div>}
  </section>
  <GroupAssignment assistantId={assistantId}/>
 </div>;
}
export function GroupAssignment({assistantId}:{assistantId:string}){
 const en=useLocale()==='en';const [groups,setGroups]=useState<Group[]>([]),[query,setQuery]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const load=useCallback(async(signal?:AbortSignal)=>{setLoading(true);try{const result=await read<Group[]>(`/api/assistants/${assistantId}/groups`,signal);if(!signal?.aborted){setGroups(result);setError('');}}catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Error');}finally{if(!signal?.aborted)setLoading(false);}},[assistantId]);
 useEffect(()=>{const c=new AbortController();void load(c.signal);return()=>c.abort();},[load]);
 async function change(groupId:string,remove:boolean){setBusy(true);setError('');setNotice('');try{await mutate(`/api/assistants/${assistantId}/groups`,remove?'DELETE':'POST',{groupId});setNotice(en?'Group assignment saved.':'Asignación de grupo actualizada.');await load();}catch(e){setError(e instanceof Error?e.message:'Error');}finally{setBusy(false);}}
 const visible=groups.filter(g=>matches(`${g.name} ${g.courseName??''} ${g.periodName??''}`,query));
 return <section aria-label={en?'Group assignments':'Asignaciones de grupos'} className="space-y-3 border-t pt-6">
  <h3 className="text-lg font-semibold">{en?'Groups':'Grupos'}</h3><p>{en?'Manage authorised groups of the same centre. Only active compatible groups can be assigned.':'Gestiona los grupos autorizados del mismo centro. Solo se pueden asignar grupos activos y compatibles con el curso y periodo. Para asistentes de docentes, su propietario debe ser responsable del grupo; administración también puede asignar sus propios asistentes.'}</p>
  <Link className="inline-block underline" href="/teacher/curriculum">{en?'Create groups and manage membership':'Crear grupos y gestionar sus matrículas'}</Link>
  <label className="block">{en?'Search groups by name, course or period':'Buscar grupos por nombre, curso o periodo'}<input className="mt-1 block w-full rounded border p-2" value={query} onChange={e=>setQuery(e.target.value)}/></label>
  {error&&<div role="alert">{error} <button className={button} onClick={()=>void load()} disabled={busy||loading}>{en?'Retry':'Reintentar'}</button></div>}{notice&&<p role="status">{notice}</p>}
  {loading?<p role="status">{en?'Loading groups…':'Cargando grupos…'}</p>:!error&&<div className="grid gap-4 md:grid-cols-2">{[false,true].map(assigned=>{const rows=visible.filter(g=>g.assigned===assigned);return <div key={String(assigned)}><h4 className="mb-2 font-medium">{assigned?(en?'Assigned groups':'Grupos asignados'):(en?'Available groups':'Grupos disponibles')} ({rows.length})</h4><ul className="max-h-96 space-y-2 overflow-y-auto">{rows.map(g=><Row key={g.id} name={g.name} detail={[g.courseName,g.periodName,g.reason].filter(Boolean).join(' · ')} action={assigned?(en?'Unassign group':'Desasignar grupo'):(en?'Assign group':'Asignar grupo')} disabled={busy||(!assigned&&!g.canAssign)} onClick={()=>void change(g.id,assigned)}/>)}</ul>{!rows.length&&<p>{en?'No matching groups.':'No hay grupos que coincidan.'}</p>}</div>;})}</div>}
 </section>;
}
