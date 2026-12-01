'use client';
import { BulkUserImport } from '@/components/admin/bulk-user-import';
import { useState } from 'react';
import { useRouter, Link } from '@/i18n/navigation';
import type { Catalogue } from '@/components/academic-fields';
type Account = { id: string; name: string; username: string | null; role: string; approvalStatus: string; centreId: string | null; courseId: string | null };
export function AccountsPanel({ accounts, catalogue }: { accounts: Account[]; catalogue: Catalogue }) {
    const router = useRouter();
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [filter, setFilter] = useState('PENDING');
    const [notice, setNotice] = useState('');
    async function send(url: string, method: string, data: unknown) {
        setBusy(true); setError(''); setNotice('');
        try {
            const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
            if (!response.ok) throw new Error((await response.json()).error);
            setNotice('Cambios guardados.'); router.refresh();
        } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar'); }
        finally { setBusy(false); }
    }
    return <div className="space-y-8">
        {error && <p role="alert" className="text-red-700">{error}</p>}{notice && <p role="status" className="text-green-800">{notice}</p>}
        <section className="bg-white border rounded-lg p-6 space-y-4">
            <h2 className="text-xl font-semibold">Centros, cursos y ciclos</h2>
            <p className="text-gray-600">Crea primero los centros y añade después los cursos o ciclos de cada centro. Estas serán las opciones del registro.</p>
            <form className="flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); void send('/api/admin/catalogue', 'POST', { kind: 'centre', name: data.get('name') }); }}>
                <label>Nuevo centro<input name="name" required maxLength={120} className="block border rounded p-2" /></label><button disabled={busy} className="bg-blue-600 text-white rounded px-4 py-2 self-end disabled:opacity-50">Crear centro</button>
            </form>
            <form className="flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); void send('/api/admin/catalogue', 'POST', { kind: 'course', name: data.get('name'), centreId: data.get('centreId') }); }}>
                <label>Centro<select name="centreId" required className="block border rounded p-2"><option value="">Selecciona un centro</option>{catalogue.centres.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
                <label>Nuevo curso o ciclo<input name="name" required maxLength={120} className="block border rounded p-2" /></label><button disabled={busy || !catalogue.centres.length} className="bg-blue-600 text-white rounded px-4 py-2 self-end disabled:opacity-50">Crear curso o ciclo</button>
            </form>
            {!catalogue.centres.length && <p>Aún no has creado centros.</p>}
            <ul className="space-y-2">{catalogue.centres.map(c => <li key={c.id}><strong>{c.name}</strong>: {catalogue.courses.filter(course => course.centreId === c.id).map(course => course.name).join(', ') || 'Sin cursos o ciclos'}</li>)}</ul>
        </section>
        <BulkUserImport catalogue={catalogue} />
        <section className="bg-white border rounded-lg p-6 space-y-4">
            <h2 className="text-xl font-semibold">Solicitudes y usuarios</h2>
            <label>Mostrar <select value={filter} onChange={e => setFilter(e.target.value)} className="border rounded p-2"><option value="PENDING">Pendientes ({accounts.filter(a => a.approvalStatus === 'PENDING').length})</option><option value="ALL">Todos</option><option value="APPROVED">Aprobados</option><option value="REJECTED">Rechazados</option></select></label>
            {accounts.filter(a => filter === 'ALL' || a.approvalStatus === filter).length === 0 && <p>No hay usuarios en este estado.</p>}
            {accounts.filter(a => filter === 'ALL' || a.approvalStatus === filter).map(a => <article key={a.id} className="border rounded p-4 flex flex-wrap justify-between gap-4">
                <div><h3 className="font-semibold">{a.name} · {a.username}</h3><p>{a.role === 'ADMIN' ? 'Administrador' : a.role === 'TEACHER' ? 'Profesor' : 'Alumno'} · {a.approvalStatus === 'APPROVED' ? 'Aprobado' : a.approvalStatus === 'PENDING' ? 'Pendiente' : 'Rechazado'}</p><p className="text-sm text-gray-600">{catalogue.centres.find(c => c.id === a.centreId)?.name ?? 'Sin centro'} · {catalogue.courses.find(c => c.id === a.courseId)?.name ?? 'Sin curso'}</p></div>
                {a.username !== 'josefranciscolorenzo' && <div className="flex flex-wrap items-center gap-3">
                    <Link href={`/admin/users/${a.id}`} className="text-blue-700 underline">Editar</Link>
                    {a.approvalStatus !== 'APPROVED' && <button disabled={busy} onClick={() => send('/api/users', 'PATCH', { id: a.id, approvalStatus: 'APPROVED' })} className="bg-green-700 text-white px-3 py-2 rounded disabled:opacity-50">Aprobar</button>}
                    {a.approvalStatus !== 'REJECTED' && <button disabled={busy} onClick={() => send('/api/users', 'PATCH', { id: a.id, approvalStatus: 'REJECTED' })} className="border border-red-700 text-red-700 px-3 py-2 rounded disabled:opacity-50">{a.approvalStatus === 'APPROVED' ? 'Revocar acceso' : 'Rechazar'}</button>}
                </div>}
            </article>)}
        </section>
    </div>;
}
