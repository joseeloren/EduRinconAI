import { auth } from '@/auth';
import { redirect } from '@/i18n/navigation';
import { Navbar } from '@/components/ui/navbar';
import { CurriculumPanel } from './curriculum-panel';
import { curriculumOverview } from '@/lib/curriculum/manage';
export async function CurriculumPage({locale,adminOnly=false}:{locale:string;adminOnly?:boolean}){
    const session=await auth();
    if(!session?.user||!['ADMIN','TEACHER'].includes(session.user.role)||(adminOnly&&session.user.role!=='ADMIN')){redirect({href:'/login',locale});return;}
    const initial=await curriculumOverview(session.user);
    return <><Navbar user={session.user}/><main className="min-h-screen bg-gray-50"><div className="container mx-auto max-w-6xl space-y-6 px-4 py-8"><h1 className="text-3xl font-bold">Currículo y grupos</h1><CurriculumPanel initial={initial} admin={session.user.role==='ADMIN'} actorId={session.user.id}/></div></main></>;
}
