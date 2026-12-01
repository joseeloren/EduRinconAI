'use client';
import { useEffect, useState } from 'react';
import type { curriculumOverview, groupDetail } from '@/lib/curriculum/manage';
type Overview=Awaited<ReturnType<typeof curriculumOverview>>;
type Detail=Awaited<ReturnType<typeof groupDetail>>;
type Teacher={id:string;name:string;centreId:string|null;approvalStatus:string};
const field='block w-full rounded border bg-white p-2 text-sm';
const button='rounded bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50';
const linkButton='text-sm text-blue-700 underline disabled:opacity-50';
function Select({label,name,items,value,onChange,required=true}:{label:string;name:string;items:{id:string;name:string}[];value?:string;onChange?:(value:string)=>void;required?:boolean}){
    return <label className="block space-y-1 text-sm font-medium">{label}<select aria-label={label} name={name} className={field} required={required} value={value} onChange={e=>onChange?.(e.target.value)}><option value="">Selecciona una opción</option>{items.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>;
}
function Name(){return <label className="block space-y-1 text-sm font-medium">Nombre<input name="name" className={field} required maxLength={120}/></label>;}

export function CurriculumPanel({initial,admin,actorId}:{initial:Overview;admin:boolean;actorId:string}){
    const [data,setData]=useState(initial);
    const [centreId,setCentreId]=useState(initial.centres[0]?.id??'');
    const [courseId,setCourseId]=useState('');
    const [periodId,setPeriodId]=useState('');
    const [groupId,setGroupId]=useState('');
    const [detail,setDetail]=useState<Detail|null>(null);
    const [teachers,setTeachers]=useState<Teacher[]>([]);
    const [busy,setBusy]=useState(false);
    const [detailLoading,setDetailLoading]=useState(false);
    const [error,setError]=useState('');
    const [message,setMessage]=useState('');
    async function read(url:string){const response=await fetch(url,{cache:'no-store'});const result=await response.json();if(!response.ok)throw new Error(result.error??'No se pudo cargar la información.');return result;}
    useEffect(()=>{if(admin){let live=true;read('/api/users?role=TEACHER').then(rows=>{if(live)setTeachers(rows);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};}},[admin]);
    useEffect(()=>{let live=true;setDetail(null);setDetailLoading(Boolean(groupId));if(!groupId)return;read('/api/curriculum?groupId='+encodeURIComponent(groupId)).then(result=>{if(live)setDetail(result);}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setDetailLoading(false);});return()=>{live=false;};},[groupId]);
    const courses=data.courses.filter(c=>c.centreId===centreId);
    const periods=data.periods.filter(p=>p.centreId===centreId);
    const modules=data.modules.filter(m=>m.courseId===courseId);
    const activities=data.activities.filter(a=>a.courseId===courseId&&(!periodId||a.periodId===periodId));
    const groups=data.groups.filter(g=>g.centreId===centreId&&(!courseId||g.courseId===courseId)&&(!periodId||g.periodId===periodId));
    const teacherOptions=teachers.filter(t=>t.centreId===centreId&&t.approvalStatus==='APPROVED');
    const unclassified=data.groups.filter(g=>!g.centreId||!g.courseId||!g.periodId||!g.createdById);
    async function change(payload:Record<string,unknown>){
        setBusy(true);setError('');setMessage('');
        try{
            const response=await fetch('/api/curriculum',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
            const result=await response.json();if(!response.ok)throw new Error(result.error??'No se pudo guardar.');
            setData(await read('/api/curriculum'));
            if(groupId)setDetail(await read('/api/curriculum?groupId='+encodeURIComponent(groupId)));
            setMessage('Cambios guardados.');return true;
        }catch(e){setError(e instanceof Error?e.message:'No se pudo guardar.');return false;}finally{setBusy(false);}
    }
    async function submit(event:React.FormEvent<HTMLFormElement>,extra:Record<string,unknown>){
        event.preventDefault();const form=event.currentTarget;const values=Object.fromEntries(new FormData(form));
        if(await change({...values,...extra}))form.reset();
    }
    const section='rounded-xl border bg-white p-5 space-y-4';
    return <div className="space-y-6" aria-busy={busy}>
        <p className="max-w-3xl text-gray-600">Organiza las actividades y los grupos de tu centro. Cada asistente mantiene su propietario; pertenecer a un grupo no permite editar asistentes de otro docente.</p>
        {error&&<p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-red-800">{error}</p>}
        {message&&<p role="status" className="text-green-800">{message}</p>}
        <section className={section}><h2 className="text-lg font-semibold">Ámbito de trabajo</h2><div className="grid gap-4 md:grid-cols-3">
            <Select label="Centro" name="centre" items={data.centres} value={centreId} onChange={id=>{setCentreId(id);setCourseId('');setPeriodId('');setGroupId('');}}/>
            <Select label="Curso o ciclo" name="course" items={courses} value={courseId} onChange={id=>{setCourseId(id);setGroupId('');}}/>
            <Select label="Periodo académico" name="period" items={periods} value={periodId} onChange={id=>{setPeriodId(id);setGroupId('');}}/>
        </div><p className="text-sm text-gray-500">Elige curso y periodo para crear grupos y actividades. Las fechas organizan el periodo; el archivo manual del grupo controla su acceso.</p></section>
        {admin&&<details className={section}><summary className="cursor-pointer text-lg font-semibold">Catálogo curricular · administración</summary>
            <p className="text-sm text-gray-600">Los centros y cursos se mantienen en Usuarios. Aquí puedes clasificarlos por familia y ciclo sin modificar las matrículas existentes.</p>
            <fieldset disabled={busy} className="grid gap-6 md:grid-cols-2">
                <form className="space-y-3" onSubmit={e=>submit(e,{kind:'family'})}><h3 className="font-semibold">Crear familia profesional</h3><Name/><button className={button}>Crear familia</button></form>
                <form className="space-y-3" onSubmit={e=>submit(e,{kind:'cycle'})}><h3 className="font-semibold">Crear ciclo formativo</h3><Select label="Familia profesional" name="familyId" items={data.families}/><Name/><button className={button}>Crear ciclo</button></form>
                <form className="space-y-3" onSubmit={e=>{e.preventDefault();const cycleId=new FormData(e.currentTarget).get('cycleId');void change({kind:'courseCycle',courseId,cycleId:cycleId||null});}}><h3 className="font-semibold">Clasificar el curso seleccionado</h3><Select label="Ciclo formativo" name="cycleId" required={false} items={data.cycles.map(c=>({id:c.id,name:c.name+' · '+(data.families.find(f=>f.id===c.familyId)?.name??'')}))}/><p className="text-sm">Actual: {data.cycles.find(c=>c.id===data.courses.find(c=>c.id===courseId)?.cycleId)?.name??'Sin clasificar'}. La opción vacía retira la clasificación.</p><button disabled={!courseId} className={button}>Guardar clasificación</button></form>
                <form className="space-y-3" onSubmit={e=>submit(e,{kind:'period',centreId})}><h3 className="font-semibold">Crear periodo en este centro</h3><Name/><label className="block text-sm">Inicio<input type="date" name="startsOn" required className={field}/></label><label className="block text-sm">Fin<input type="date" name="endsOn" required className={field}/></label><button disabled={!centreId} className={button}>Crear periodo</button></form>
                <form className="space-y-3" onSubmit={e=>submit(e,{kind:'module',courseId})}><h3 className="font-semibold">Crear módulo en este curso</h3><Name/><button disabled={!courseId} className={button}>Crear módulo</button></form>
            </fieldset>
        </details>}
        <div className="grid items-start gap-6 lg:grid-cols-2">
            <section className={section}><h2 className="text-xl font-semibold">Actividades</h2><p className="text-sm text-gray-600">Vincúlalas después desde la ficha de tu asistente. Cada docente conserva sus propias actividades.</p>
                {!courseId?<p>Selecciona un curso para ver sus módulos.</p>:<ul className="space-y-2 text-sm">{modules.map(m=><li key={m.id}><strong>{m.name}</strong><ul className="ml-4 list-disc">{activities.filter(a=>a.moduleId===m.id).map(a=><li key={a.id}>{a.name} · {data.periods.find(p=>p.id===a.periodId)?.name}</li>)}</ul></li>)}{!modules.length&&<li>Sin módulos. Solicita su creación al administrador.</li>}</ul>}
                <form className="space-y-3 border-t pt-4" onSubmit={e=>submit(e,{kind:'activity',periodId})}><fieldset disabled={busy} className="space-y-3"><h3 className="font-semibold">Nueva actividad</h3><Select label="Módulo" name="moduleId" items={modules}/><Name/><button disabled={!periodId||!courseId} className={button}>Crear actividad</button></fieldset></form>
            </section>
            <section className={section}><h2 className="text-xl font-semibold">Grupos</h2>{!groups.length&&<p className="text-sm text-gray-500">No hay grupos en este ámbito.</p>}<ul className="space-y-2">{groups.map(g=><li key={g.id}><button disabled={busy} onClick={()=>{setGroupId(g.id);setError('');}} className={linkButton} aria-pressed={g.id===groupId}>{g.name}</button> <span className="text-xs text-gray-500">{g.isActive?'Activo':'Archivado'} · {data.courses.find(c=>c.id===g.courseId)?.name}</span></li>)}</ul>
                <form className="space-y-3 border-t pt-4" onSubmit={e=>submit(e,{kind:'group',courseId,periodId})}><fieldset disabled={busy} className="space-y-3"><h3 className="font-semibold">Nuevo grupo</h3><Name/>{admin&&<Select label="Docente responsable principal" name="teacherId" items={teacherOptions}/>}<button disabled={!courseId||!periodId} className={button}>Crear grupo</button></fieldset></form>
            </section>
        </div>
        {detailLoading&&<p role="status">Cargando grupo…</p>}
        {detail&&<section className={section}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{detail.group.name}</h2>{(admin||detail.group.createdById===actorId)&&<button disabled={busy} className={button} onClick={()=>void change({kind:'groupState',id:detail.group.id,isActive:!detail.group.isActive})}>{detail.group.isActive?'Archivar grupo':'Activar grupo'}</button>}</div>
            <p className="text-sm text-gray-600">{detail.group.isActive?'Grupo activo.':'Grupo archivado: sus asignaciones no conceden acceso.'} Las asignaciones individuales y los asistentes públicos conservan sus permisos independientes.</p>
            <fieldset disabled={busy} className="grid items-start gap-6 md:grid-cols-3">
                <div className="space-y-3"><h3 className="font-semibold">Alumnado matriculado</h3><ul className="space-y-2 text-sm">{detail.members.map((m,i)=><li key={m.userId+'-'+i}>{detail.candidates.find(c=>c.id===m.userId)?.name??'Matrícula sin acceso vigente'} <button type="button" className={linkButton} onClick={()=>void change({kind:'member',id:groupId,userId:m.userId,remove:true})}>Retirar</button></li>)}</ul><form className="space-y-3" onSubmit={e=>submit(e,{kind:'member',id:groupId})}><Select label="Alumno aprobado del curso" name="userId" items={detail.candidates.filter(c=>c.role==='STUDENT'&&!detail.members.some(m=>m.userId===c.id))}/><button className={button}>Matricular</button></form></div>
                <div className="space-y-3"><h3 className="font-semibold">Docentes responsables</h3><p className="text-sm">Principal: {detail.candidates.find(c=>c.id===detail.group.createdById)?.name??'Responsable sin acceso vigente'}</p><ul className="space-y-2 text-sm">{detail.teachers.map((t,i)=><li key={t.teacherId+'-'+i}>{detail.candidates.find(c=>c.id===t.teacherId)?.name??'Responsable sin acceso vigente'} {admin&&<button type="button" className={linkButton} onClick={()=>void change({kind:'responsible',id:groupId,userId:t.teacherId,remove:true})}>Retirar</button>}</li>)}</ul>{admin&&<form className="space-y-3" onSubmit={e=>submit(e,{kind:'responsible',id:groupId})}><Select label="Docente aprobado del centro" name="userId" items={detail.candidates.filter(c=>c.role==='TEACHER'&&c.id!==detail.group.createdById&&!detail.teachers.some(t=>t.teacherId===c.id))}/><button className={button}>Añadir responsable</button></form>}</div>
                <div className="space-y-3"><h3 className="font-semibold">Asistentes asignados</h3><ul className="space-y-2 text-sm">{detail.links.map((a,i)=><li key={a.assistantId+'-'+i}>{a.name} {(admin||a.createdById===actorId)&&<button type="button" className={linkButton} onClick={()=>void change({kind:'assistant',id:groupId,assistantId:a.assistantId,remove:true})}>Retirar</button>}</li>)}</ul><form className="space-y-3" onSubmit={e=>submit(e,{kind:'assistant',id:groupId})}><Select label="Asistente propio del ámbito" name="assistantId" items={detail.assistants.filter(a=>(!a.courseId||a.courseId===detail.group.courseId)&&(!a.activityId||data.activities.some(x=>x.id===a.activityId&&x.periodId===detail.group.periodId))&&!detail.links.some(l=>l.assistantId===a.id))}/><button className={button}>Asignar al grupo</button></form></div>
            </fieldset>
        </section>}
        {admin&&unclassified.length>0&&<section className={section}><h2 className="text-xl font-semibold">Grupos anteriores sin clasificar</h2><p className="text-sm">Permanecen inactivos y reservados a administración. Clasificar conserva el grupo, retira sus matrículas y asignaciones antiguas y exige revisarlas de nuevo antes de activarlo.</p><fieldset disabled={busy}><form className="grid items-end gap-3 md:grid-cols-3" onSubmit={e=>{if(window.confirm('Se retirarán las matrículas, responsables adicionales y asignaciones antiguas. ¿Clasificar este grupo para revisarlo de nuevo?'))void submit(e,{kind:'classifyGroup',courseId,periodId});else e.preventDefault();}}><Select label="Grupo pendiente" name="id" items={unclassified}/><Select label="Responsable principal" name="teacherId" items={teacherOptions}/><button disabled={!courseId||!periodId} className={button}>Clasificar y dejar inactivo</button></form></fieldset></section>}
    </div>;
}
