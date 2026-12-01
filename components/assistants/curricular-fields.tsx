'use client';
import { useEffect, useState } from 'react';
import type { curriculumOverview } from '@/lib/curriculum/manage';
type Overview=Awaited<ReturnType<typeof curriculumOverview>>;
export function CurricularFields({centreId,courseId,activityId,onChange}:{centreId?:string|null;courseId:string;activityId:string;onChange:(course:string,activity:string)=>void}){
    const [data,setData]=useState<Overview|null>(null);
    const [error,setError]=useState('');
    useEffect(()=>{let live=true;fetch('/api/curriculum',{cache:'no-store'}).then(async r=>{if(!r.ok)throw new Error();return r.json();}).then(d=>{if(live)setData(d);}).catch(()=>{if(live)setError('No se pudo cargar el currículo. Puedes conservar la configuración actual y reintentarlo.');});return()=>{live=false;};},[]);
    const courses=data?.courses.filter(c=>centreId===undefined||c.centreId===centreId)??[];
    const activities=data?.activities.filter(a=>a.courseId===courseId)??[];
    return <fieldset className="space-y-3 rounded border p-4"><legend className="px-1 font-medium">Contexto curricular</legend>
        <p className="text-sm text-gray-600">El curso limita el acceso del alumnado. La actividad identifica su módulo y periodo. Para trabajar con un grupo privado, deja desactivada la visibilidad pública y asígnalo desde Currículo y grupos.</p>
        {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
        <label className="block text-sm">Curso o ciclo<select disabled={!data} value={courseId} onChange={e=>onChange(e.target.value,'')} className="mt-1 block w-full rounded border p-2"><option value="">Sin clasificar: alcance del centro</option>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="block text-sm">Actividad<select disabled={!data||!courseId} value={activityId} onChange={e=>onChange(courseId,e.target.value)} className="mt-1 block w-full rounded border p-2"><option value="">Sin actividad</option>{activities.map(a=><option key={a.id} value={a.id}>{a.name} · {data?.modules.find(m=>m.id===a.moduleId)?.name} · {data?.periods.find(p=>p.id===a.periodId)?.name}</option>)}</select></label>
    </fieldset>;
}
