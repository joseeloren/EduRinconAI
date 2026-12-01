'use client';
import { useState } from 'react';
import Image from 'next/image';
import { BRAND } from '@/lib/brand';
import { Link } from '@/i18n/navigation';
import { AcademicFields } from '@/components/academic-fields';
export default function RegisterPage() {
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault(); setLoading(true); setError('');
        const data = Object.fromEntries(new FormData(event.currentTarget));
        try {
            const response = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error);
            setMessage(result.message);
        } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo completar el registro'); }
        finally { setLoading(false); }
    }
    return <main className="min-h-screen bg-blue-50 flex items-center justify-center px-4 py-10">
        <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-lg space-y-5">
            <Image src={BRAND.logo} alt={BRAND.name} width={1536} height={1024} priority className="mx-auto h-auto w-48 max-w-full" />
            <h1 className="text-2xl font-bold">Crear cuenta en {BRAND.name}</h1>
            {message ? <p role="status" className="text-green-800">{message}</p> : <form onSubmit={submit} className="space-y-4">
                <fieldset disabled={loading} className="space-y-4">
                    <label className="block">Usuario<input name="username" autoComplete="username" required minLength={3} maxLength={40} pattern="[A-Za-z0-9_.\-]+" className="block w-full border rounded p-2 mt-1" /><span className="text-xs text-gray-600">Letras sin tildes, números, puntos y guiones. Sin espacios.</span></label>
                    <label className="block">Contraseña<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required className="block w-full border rounded p-2 mt-1" /><span className="text-xs text-gray-600">Al menos 8 caracteres.</span></label>
                    <label className="block">Nombre de pila<input name="name" autoComplete="given-name" required maxLength={80} className="block w-full border rounded p-2 mt-1" /></label>
                    <label className="block">Tipo de usuario<select name="role" className="block w-full border rounded p-2 mt-1"><option value="STUDENT">Alumno</option><option value="TEACHER">Profesor</option></select></label>
                    <AcademicFields />
                    {error && <p role="alert" className="text-red-700">{error}</p>}
                    <p className="text-sm text-gray-600">El administrador revisará tu solicitud antes de que puedas acceder.</p>
                    <button className="bg-blue-600 text-white rounded px-4 py-2 w-full">{loading ? 'Enviando…' : 'Solicitar registro'}</button>
                </fieldset>
            </form>}
            <Link href="/login" className="block text-blue-700 underline">Volver al inicio de sesión</Link>
        </div>
    </main>;
}
