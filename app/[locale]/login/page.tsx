'use client';
import { useState } from 'react';
import Image from 'next/image';
import { BRAND } from '@/lib/brand';
import { signIn } from 'next-auth/react';
import { Link, useRouter } from '@/i18n/navigation';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
export default function LoginPage() {
    const router = useRouter();
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault(); setLoading(true); setError('');
        const data = new FormData(event.currentTarget);
        try {
            const result = await signIn('credentials', { username: data.get('username'), password: data.get('password'), redirect: false });
            if (result?.error) setError(result.code === 'approval_required' ? 'Tu cuenta está pendiente de aprobación o no tiene acceso autorizado. Contacta con el administrador.' : 'Usuario o contraseña incorrectos');
            else { router.push('/'); router.refresh(); }
        } catch { setError('No se ha podido iniciar sesión. Inténtalo de nuevo.'); }
        finally { setLoading(false); }
    }
    return <main className="min-h-screen flex items-center justify-center bg-blue-50 px-4 py-8">
        <div className="bg-white p-8 rounded-xl shadow-lg w-full max-w-md space-y-6">
            <div className="flex justify-end"><LanguageSwitcher /></div>
            <Image src={BRAND.logo} alt={BRAND.name} width={1536} height={1024} priority className="mx-auto h-auto w-56 max-w-full" />
            <h1 className="text-2xl font-bold">Acceder a {BRAND.name}</h1>
            <form onSubmit={submit} className="space-y-4">
                <label className="block">Usuario<input name="username" autoComplete="username" required minLength={3} maxLength={40} className="block w-full border rounded p-2 mt-1" /></label>
                <label className="block">Contraseña<input name="password" type="password" autoComplete="current-password" required maxLength={72} className="block w-full border rounded p-2 mt-1" /></label>
                {error && <p role="alert" className="text-red-700">{error}</p>}
                <button disabled={loading} className="bg-blue-600 text-white rounded px-4 py-2 w-full disabled:opacity-50">{loading ? 'Accediendo…' : 'Iniciar sesión'}</button>
            </form>
            <p>¿No tienes cuenta? <Link href="/register" className="text-blue-700 underline">Registrarte</Link></p>
            <p className="text-sm text-gray-600">Las cuentas de profesores y alumnos requieren aprobación del administrador.</p>
        </div>
    </main>;
}
