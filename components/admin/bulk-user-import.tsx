'use client';
import { useRef, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import type { Catalogue } from '@/components/academic-fields';
import { Button } from '@/components/ui/button';
import type { BulkPreview } from '@/lib/users/bulk-csv';
import { CSV_MAX_BYTES } from '@/lib/users/bulk-csv';

type Receipt={created:number;approvalStatus:string;replayed:boolean};
export function BulkUserImport({catalogue}:{catalogue:Catalogue}) {
    const router=useRouter();const fileRef=useRef<HTMLInputElement>(null);const importId=useRef('');
    const [centreId,setCentre]=useState(''),[defaultCourseId,setCourse]=useState(''),[approve,setApprove]=useState(false);
    const [csv,setCsv]=useState(''),[fileName,setFileName]=useState(''),[busy,setBusy]=useState(false);
    const [error,setError]=useState(''),[preview,setPreview]=useState<BulkPreview|null>(null),[receipt,setReceipt]=useState<Receipt|null>(null);
    function invalidate(){setPreview(null);setReceipt(null);setError('');importId.current=crypto.randomUUID();}
    async function read(file:File|undefined){
        invalidate();setCsv('');setFileName('');if(!file)return;
        if(file.size>CSV_MAX_BYTES){setError('Máximo 256 KB por archivo.');return;}
        setBusy(true);
        try {const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());setCsv(text);setFileName(file.name);}
        catch {setError('Guarda el archivo como CSV UTF-8 y vuelve a seleccionarlo.');}
        finally {setBusy(false);}
    }
    async function send(mode:'preview'|'import'){
        setBusy(true);setError('');setReceipt(null);
        if(!importId.current)importId.current=crypto.randomUUID();
        try {
            const r=await fetch('/api/admin/users/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,centreId,...(defaultCourseId?{defaultCourseId}:{}),approve,importId:importId.current,csv})});
            const data=await r.json();if(data.preview)setPreview(data.preview);
            if(!r.ok)throw Error(data.error || 'Hay errores en el archivo. Revisa las filas indicadas.');
            if(data.receipt){setReceipt(data.receipt);setCsv('');setFileName('');setPreview(null);if(fileRef.current)fileRef.current.value='';router.refresh();}
        } catch(e){setError(e instanceof Error?e.message:'Error de conexión. Puedes reintentar la creación sin duplicar este lote.');}
        finally {setBusy(false);}
    }
    return <section className="rounded-lg border bg-white p-6 space-y-4" aria-labelledby="bulk-import-title">
        <h2 id="bulk-import-title" className="text-xl font-semibold">Crear usuarios en bloque con CSV</h2>
        <p className="text-gray-600">Selecciona un centro, carga alumnos y profesores y revisa el archivo antes de crearlos. Máximo 100 usuarios y 256 KB por lote.</p>
        <Button variant="outline" asChild><a href="/api/admin/users/import">Descargar plantilla CSV</a></Button>
        <p className="text-sm text-gray-600">Columnas: <code>usuario, contrasena, nombre, perfil, curso</code>. Admite comas o punto y coma y comillas. Perfil: alumno o profesor. Rellena las contraseñas vacías de la plantilla. El curso puede ser su nombre completo o su identificador; déjalo vacío si seleccionas uno predeterminado.</p>
        <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
            <div className="grid gap-4 md:grid-cols-2"><label className="block">Centro del lote<select className="mt-1 block w-full rounded border p-2" value={centreId} onChange={e=>{invalidate();setCentre(e.target.value);setCourse('');}}><option value="">Selecciona un centro</option>{catalogue.centres.map(centre=><option key={centre.id} value={centre.id}>{centre.name}</option>)}</select></label>
            <label className="block">Curso o ciclo predeterminado<select className="mt-1 block w-full rounded border p-2" value={defaultCourseId} disabled={!centreId} onChange={e=>{invalidate();setCourse(e.target.value);}}><option value="">Indicar en cada fila del CSV</option>{catalogue.courses.filter(course=>course.centreId===centreId).map(course=><option key={course.id} value={course.id}>{course.name}</option>)}</select></label></div>
            <label className="block">Archivo CSV UTF-8<input ref={fileRef} type="file" accept=".csv,text/csv" className="mt-1 block w-full" onChange={e=>void read(e.target.files?.[0])}/></label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={approve} onChange={e=>{invalidate();setApprove(e.target.checked);}}/>Aprobar estas cuentas al crearlas</label>
        </fieldset>
        <p className="text-sm text-gray-600">El archivo contiene contraseñas: consérvalo en privado. No aparecen en la vista previa ni se guardan en el servidor como archivo CSV. Por defecto las cuentas quedan pendientes de tu aprobación.</p>
        <Button disabled={busy||!csv||!centreId} variant="outline" onClick={()=>void send('preview')}>{busy?'Procesando…':'Revisar archivo'}</Button>
        {error&&<p role="alert" className="text-red-700">{error}</p>}
        {preview&&<div className="space-y-4"><p role="status" className="font-medium">{fileName}: {preview.total} filas · {preview.valid?'Listo para importar':'Corrige los errores y vuelve a cargar el archivo'}</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Línea</th><th className="p-2">Usuario</th><th className="p-2">Nombre</th><th className="p-2">Perfil</th><th className="p-2">Curso o ciclo</th><th className="p-2">Resultado</th></tr></thead><tbody>{preview.rows.map(row=><tr key={row.line} className="border-t"><td className="p-2">{row.line}</td><td className="p-2 break-all">{row.username}</td><td className="p-2">{row.name}</td><td className="p-2">{row.role==='TEACHER'?'Profesor':row.role==='STUDENT'?'Alumno':'Inválido'}</td><td className="p-2">{row.course}</td><td className="p-2">{row.errors.length?<ul className="text-red-700">{row.errors.map((message,i)=><li key={i}>{message}</li>)}</ul>:<span className="text-green-800">Correcto</span>}</td></tr>)}</tbody></table></div>
            {preview.valid&&<div className="space-y-3"><p>Se crearán {preview.total} cuentas en {catalogue.centres.find(c=>c.id===centreId)?.name}, {approve?'aprobadas para iniciar sesión':'pendientes de aprobación'}. La creación puede tardar unos segundos.</p><Button disabled={busy} onClick={()=>void send('import')}>{busy?'Creando cuentas…':`Crear ${preview.total} usuarios ${approve?'aprobados':'pendientes'}`}</Button></div>}
        </div>}
        {receipt&&<p role="status" className="rounded border border-green-200 bg-green-50 p-4 text-green-900">{receipt.created} cuentas {receipt.replayed?'ya creadas en este lote':'creadas correctamente'}, {receipt.approvalStatus==='APPROVED'?'aprobadas':'pendientes de aprobación'}. Consulta el filtro correspondiente en Solicitudes y usuarios.</p>}
    </section>;
}
