import { auth } from '@/auth';
import { redirect } from '@/i18n/navigation';
import { Navbar } from '@/components/ui/navbar';
import { AnalyticsPanel } from '@/components/analytics/analytics-panel';
export default async function Page({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{assistantId?:string}>}){
 const session=await auth(),{locale}=await params;
 if(!session?.user||!['ADMIN','TEACHER'].includes(session.user.role)){redirect({href:'/login',locale});return;}
 const query=await searchParams;
 return <><Navbar user={session.user}/><main className="mx-auto max-w-7xl space-y-6 px-4 py-8"><h1 className="text-3xl font-bold">{locale==='en'?'Educational indicators':'Indicadores educativos'}</h1><AnalyticsPanel admin={session.user.role==='ADMIN'} assistantId={query.assistantId}/></main></>;
}
