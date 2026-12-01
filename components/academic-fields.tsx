'use client';
import { useEffect, useState } from 'react';
export type Catalogue = { centres: { id: string; name: string }[]; courses: { id: string; centreId: string; name: string }[] };
export function AcademicFields({ initialCentre = '', initialCourse = '' }: { initialCentre?: string; initialCourse?: string }) {
    const [catalogue, setCatalogue] = useState<Catalogue>({ centres: [], courses: [] });
    const [centre, setCentre] = useState(initialCentre);
    const [course, setCourse] = useState(initialCourse);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    useEffect(() => { fetch('/api/catalogue').then(async r => { if (!r.ok) throw new Error(); setCatalogue(await r.json()); }).catch(() => setError('No se han podido cargar los centros y cursos o ciclos. Recarga la página.')).finally(() => setLoading(false)); }, []);
    return <>
        <label className="block">Centro<select name="centreId" required value={centre} onChange={e => { setCentre(e.target.value); setCourse(''); }} className="block w-full border rounded p-2 mt-1" disabled={loading}>
            <option value="">Selecciona tu centro</option>{catalogue.centres.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label className="block">Curso o ciclo<select name="courseId" required value={course} onChange={e => setCourse(e.target.value)} className="block w-full border rounded p-2 mt-1" disabled={!centre || loading}>
            <option value="">Selecciona tu curso o ciclo</option>{catalogue.courses.filter(item => item.centreId === centre).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        {!loading && !error && (!catalogue.centres.length || (centre && !catalogue.courses.some(c => c.centreId === centre))) && <p className="text-sm text-amber-800">El administrador debe añadir los centros y cursos antes de que puedas completar el registro.</p>}
    </>;
}
