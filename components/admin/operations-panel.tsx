'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { OperationsReport } from '@/lib/operations/status';

type Incident={id:string;title:string;description:string;status:string;resolution:string|null;createdAt:string;resolvedAt:string|null};
const stateLabels={ok:'Correcto',warning:'Revisar',error:'Error',unknown:'Sin datos'};
const stateColors={ok:'bg-green-100 text-green-800',warning:'bg-amber-100 text-amber-900',error:'bg-red-100 text-red-800',unknown:'bg-gray-100 text-gray-700'};

export function OperationsPanel() {
    const [report,setReport]=useState<OperationsReport|null>(null);
    const [incidents,setIncidents]=useState<Incident[]>([]);
    const [loading,setLoading]=useState(false);
    const [saving,setSaving]=useState(false);
    const [error,setError]=useState('');
    const [message,setMessage]=useState('');
    const [title,setTitle]=useState('');
    const [description,setDescription]=useState('');
    const [resolutions,setResolutions]=useState<Record<string,string>>({});
    const load=useCallback(async()=>{
        setLoading(true);setError('');
        const results=await Promise.allSettled([
            fetch('/api/admin/operations',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('No se pudo consultar el estado.');setReport(await r.json());}),
            fetch('/api/admin/incidents',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('No se pudo cargar el registro de incidencias.');setIncidents((await r.json()).incidents);}),
        ]);
        const failed=results.filter((r):r is PromiseRejectedResult=>r.status==='rejected');
        if(failed.length)setError(failed.map(r=>r.reason?.message || 'Error de conexión.').join(' '));
        setLoading(false);
    },[]);
    useEffect(()=>{void load();},[load]);
    async function save(payload:unknown,method:'POST'|'PATCH') {
        setSaving(true);setMessage('');setError('');
        try {
            const r=await fetch('/api/admin/incidents',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
            const data=await r.json();if(!r.ok)throw Error(data.error || 'No se pudo guardar.');
            if(method==='POST'){setTitle('');setDescription('');}
            setMessage(method==='POST'?'Incidencia registrada.':'Resolución guardada.');
            await load();
        } catch(e){setError(e instanceof Error?e.message:'Error de conexión.');} finally {setSaving(false);}
    }
    return <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4"><p className="text-sm text-gray-600">Comprobación bajo demanda. No se envían conversaciones ni se genera texto con IA.</p><Button disabled={loading} onClick={()=>void load()}>{loading?'Comprobando…':'Actualizar estado'}</Button></div>
        {error&&<p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-red-800">{error}</p>}
        {message&&<p role="status" className="text-green-800">{message}</p>}
        {report&&<>
            <p className="text-sm text-gray-600">Versión {report.version} · Consulta: {new Date(report.checkedAt).toLocaleString('es-ES')}</p>
            <div className="grid gap-4 md:grid-cols-2">{report.checks.map(check=><section key={check.id} className="rounded-xl border bg-white p-5"><div className="flex items-start justify-between gap-3"><h2 className="font-semibold">{check.label}</h2><span className={`rounded px-2 py-1 text-xs ${stateColors[check.state]}`}>{stateLabels[check.state]}</span></div><p className="mt-3 text-sm text-gray-600">{check.detail}</p></section>)}</div>
            <section className="rounded-xl border bg-white p-5"><h2 className="mb-3 font-semibold">Recursos observados</h2><dl className="grid gap-3 sm:grid-cols-3"><div><dt>Proceso de aplicación</dt><dd>{report.metrics.processMemoryMB} MB de memoria</dd></div><div><dt>Sistema anfitrión</dt><dd>{report.metrics.systemFreeMemoryMB} / {report.metrics.systemTotalMemoryMB} MB libres</dd></div><div><dt>Proceso activo</dt><dd>{report.metrics.uptimeSeconds} segundos</dd></div></dl><p className="mt-3 text-sm text-gray-600">Son mediciones puntuales del proceso y del entorno que lo ejecuta. No miden GPU, usuarios simultáneos ni disponibilidad histórica. Una copia correcta no acredita una restauración reciente ni una copia externa.</p></section>
        </>}
        <section className="rounded-xl border bg-white p-6"><h2 className="mb-3 text-xl font-semibold">Registrar incidencia técnica</h2><p className="mb-4 text-sm text-gray-600">Describe el fallo y su impacto. No incluyas contraseñas, datos del alumnado ni textos de conversaciones.</p><form className="space-y-4" onSubmit={e=>{e.preventDefault();void save({title,description},'POST');}}><div><Label htmlFor="incident-title">Título</Label><Input id="incident-title" value={title} onChange={e=>setTitle(e.target.value)} minLength={3} maxLength={160} required /></div><div><Label htmlFor="incident-description">Descripción e impacto</Label><Textarea id="incident-description" value={description} onChange={e=>setDescription(e.target.value)} minLength={3} maxLength={2000} required /></div><Button disabled={saving} type="submit">Registrar incidencia</Button></form></section>
        <section><h2 className="mb-4 text-xl font-semibold">Últimas 100 incidencias</h2>{!loading&&incidents.length===0&&<p>No hay incidencias registradas.</p>}<div className="space-y-4">{incidents.map(incident=><article key={incident.id} className="rounded-xl border bg-white p-5"><div className="flex justify-between gap-4"><h3 className="font-semibold">{incident.title}</h3><span>{incident.status==='OPEN'?'Abierta':'Resuelta'}</span></div><p className="mt-2 whitespace-pre-wrap">{incident.description}</p><p className="mt-2 text-sm text-gray-500">Registrada el {new Date(incident.createdAt).toLocaleString('es-ES')}</p>{incident.status==='RESOLVED'?<div className="mt-4"><p className="font-medium">Resolución</p><p className="whitespace-pre-wrap">{incident.resolution}</p><p className="text-sm text-gray-500">{incident.resolvedAt&&new Date(incident.resolvedAt).toLocaleString('es-ES')}</p></div>:<form className="mt-4 space-y-3" onSubmit={e=>{e.preventDefault();void save({id:incident.id,resolution:resolutions[incident.id] || ''},'PATCH');}}><Label htmlFor={`resolution-${incident.id}`}>Acción realizada y resultado</Label><Textarea id={`resolution-${incident.id}`} value={resolutions[incident.id] || ''} onChange={e=>setResolutions(previous=>({...previous,[incident.id]:e.target.value}))} minLength={3} maxLength={2000} required/><Button type="submit" variant="outline" disabled={saving}>Marcar como resuelta</Button></form>}</article>)}</div></section>
    </div>;
}
