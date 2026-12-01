'use client';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { AcademicFields } from '@/components/academic-fields';
interface UserFormProps {
    initialData?: { id: string; name: string; email: string; username?: string | null; role: 'ADMIN' | 'TEACHER' | 'STUDENT'; centreId?: string | null; courseId?: string | null };
    isEditing?: boolean;
    onSuccess?: () => void;
}
export function UserForm({ initialData, isEditing, onSuccess }: UserFormProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault(); setLoading(true); setError('');
        const data = Object.fromEntries(new FormData(event.currentTarget));
        try {
            const response = await fetch('/api/users', { method: isEditing ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, id: initialData?.id }) });
            if (!response.ok) throw new Error((await response.json()).error);
            if (onSuccess) onSuccess(); else { router.push('/admin/users'); router.refresh(); }
        } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar'); }
        finally { setLoading(false); }
    }
    if (initialData?.username === 'josefranciscolorenzo') return <p>La cuenta del administrador está protegida. La contraseña se configura con el comando de administración del servidor.</p>;
    return <form onSubmit={submit} className="bg-white p-6 rounded-lg border space-y-4"><fieldset disabled={loading} className="space-y-4">
        <label className="block">Usuario<input name="username" defaultValue={initialData?.username ?? ''} disabled={isEditing} required={!isEditing} minLength={3} maxLength={40} className="block border rounded p-2 w-full" /></label>
        <label className="block">Nombre de pila<input name="name" defaultValue={initialData?.name} required maxLength={80} className="block border rounded p-2 w-full" /></label>
        <label className="block">Contraseña {isEditing && '(en blanco para conservarla)'}<input name="password" type="password" autoComplete="new-password" required={!isEditing} minLength={8} maxLength={72} className="block border rounded p-2 w-full" /></label>
        <label className="block">Rol<select name="role" defaultValue={initialData?.role === 'ADMIN' ? 'TEACHER' : initialData?.role ?? 'STUDENT'} className="block border rounded p-2 w-full"><option value="STUDENT">Alumno</option><option value="TEACHER">Profesor</option></select></label>
        <AcademicFields initialCentre={initialData?.centreId ?? ''} initialCourse={initialData?.courseId ?? ''} />
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="bg-blue-600 text-white px-4 py-2 rounded">{loading ? 'Guardando…' : 'Guardar usuario'}</button>
    </fieldset></form>;
}
