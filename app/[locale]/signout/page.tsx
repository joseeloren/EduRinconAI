'use client';

import { useState } from 'react';
import Image from 'next/image';
import { signOut } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { BRAND } from '@/lib/brand';
import { LanguageSwitcher } from '@/components/ui/language-switcher';

export default function SignOutPage() {
    const router = useRouter();
    const t = useTranslations('SignOut');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(false);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setPending(true);
        setError(false);
        try {
            // Auth.js can return the internal listener origin behind a reverse proxy.
            // Complete logout, then navigate on this public host using the locale router.
            await signOut({ redirect: false });
            router.replace('/login');
            router.refresh();
        } catch {
            setError(true);
            setPending(false);
        }
    }

    return (
        <main className="min-h-screen flex items-center justify-center bg-blue-50 px-4 py-8">
            <div className="bg-white p-8 rounded-xl shadow-lg w-full max-w-md space-y-6">
                <div className="flex justify-end"><LanguageSwitcher /></div>
                <Image src={BRAND.logo} alt={BRAND.name} width={1536} height={1024} priority className="mx-auto h-auto w-56 max-w-full" />
                <h1 className="text-2xl font-bold">{t('title')}</h1>
                <p>{t('description', { name: BRAND.name })}</p>
                <form onSubmit={submit} className="space-y-4" aria-busy={pending}>
                    {error && <p role="alert" className="text-red-700">{t('error')}</p>}
                    <button type="submit" disabled={pending} className="bg-blue-600 text-white rounded px-4 py-2 w-full disabled:opacity-50">
                        {pending ? t('pending') : t('confirm')}
                    </button>
                </form>
                <Link href="/" className="text-blue-700 underline">{t('cancel')}</Link>
            </div>
        </main>
    );
}
