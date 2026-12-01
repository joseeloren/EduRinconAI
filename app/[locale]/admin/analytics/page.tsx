import { auth } from '@/auth';
import { redirect } from '@/i18n/navigation';
import { Navbar } from '@/components/ui/navbar';
import { AnalyticsPanel } from '@/components/analytics/analytics-panel';
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const session=await auth(),{locale}=await params;
 if(session?.user?.role!=='ADMIN'){redirect({href:'/login',locale});return;}
 return <><Navbar user={session.user}/><main className="mx-auto max-w-7xl space-y-6 px-4 py-8"><h1 className="text-3xl font-bold">{locale==='en'?'Educational indicators · all centres':'Indicadores educativos · centros'}</h1><AnalyticsPanel admin/></main></>;
}
