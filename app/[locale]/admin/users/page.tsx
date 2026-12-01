import { auth } from '@/auth';
import { redirect, Link } from '@/i18n/navigation';
import { db } from '@/db';
import { centres, courses } from '@/db/schema';
import { Navbar } from '@/components/ui/navbar';
import { AccountsPanel } from '@/components/admin/accounts-panel';
export default async function UsersManagementPage({ params }: { params: Promise<{ locale: string }> }) {
    const session = await auth();
    const { locale } = await params;
    if (session?.user?.role !== 'ADMIN') { redirect({ href: '/login', locale }); return; }
    const accounts = await db.query.users.findMany({ orderBy: (u, { desc }) => [desc(u.createdAt)], columns: { id: true, name: true, username: true, role: true, approvalStatus: true, centreId: true, courseId: true } });
    const catalogue = { centres: await db.select().from(centres).orderBy(centres.name), courses: await db.select().from(courses).orderBy(courses.name) };
    return <><Navbar user={session.user} /><main className="bg-blue-50 min-h-screen"><div className="container mx-auto px-4 py-8 space-y-6"><h1 className="text-3xl font-bold">Gestión de usuarios</h1><Link href="/admin/users/create" className="inline-block text-blue-700 underline">Crear usuario aprobado</Link><AccountsPanel accounts={accounts} catalogue={catalogue} /></div></main></>;
}
