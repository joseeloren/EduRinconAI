import { BRAND } from '@/lib/brand';
import { auth } from '@/auth';
import { redirect } from '@/i18n/navigation';
import { Navbar } from '@/components/ui/navbar';
import { OperationsPanel } from '@/components/admin/operations-panel';
import { InferencePanel } from '@/components/admin/inference-panel';

export default async function OperationsPage({params}:{params:Promise<{locale:string}>}) {
    const session=await auth();const {locale}=await params;
    if(session?.user?.role!=='ADMIN'){redirect({href:'/login',locale});return null;}
    return <><Navbar user={session.user}/><main className="container mx-auto max-w-5xl space-y-6 px-4 py-8"><h1 className="mb-2 text-3xl font-bold">Estado y operación</h1><p className="mb-8 text-gray-600">Revisa los servicios, las copias y las incidencias de {BRAND.name}.</p><InferencePanel/><OperationsPanel/></main></>;
}
