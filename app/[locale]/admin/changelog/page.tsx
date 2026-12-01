import { auth } from '@/auth';
import { redirect } from '@/i18n/navigation';
import { Navbar } from '@/components/ui/navbar';
import { VersionHistory } from '@/components/admin/version-history';

export default async function ChangelogPage({ params }: { params: Promise<{ locale: string }> }) {
    const session = await auth();
    const { locale } = await params;
    if (session?.user?.role !== 'ADMIN') {
        redirect({ href: '/login', locale });
        return;
    }
    return <>
        <Navbar user={session.user} />
        <main className="min-h-screen bg-blue-50 px-4 py-8">
            <div className="container mx-auto max-w-4xl space-y-6">
                <h1 className="text-3xl font-bold text-gray-900">Versiones de la aplicación</h1>
                <VersionHistory />
            </div>
        </main>
    </>;
}
