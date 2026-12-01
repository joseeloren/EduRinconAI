import {auth} from '@/auth';
import {redirect} from '@/i18n/navigation';
import {Navbar} from '@/components/ui/navbar';
import {legacyCatalogue} from '@/lib/avatars/legacy-store';
import {db} from '@/db';
import {isApproved} from '@/lib/auth/registration';
import {LegacyAvatarReview} from '@/components/assistants/legacy-avatar-review';
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const session=await auth(),{locale}=await params;
 if(session?.user?.role!=='ADMIN'){redirect({href:'/login',locale});return;}
 const rows=await legacyCatalogue(session.user);
 const owners=(await db.query.users.findMany({columns:{id:true,name:true,username:true,centreId:true,role:true,approvalStatus:true}})).filter(u=>['ADMIN','TEACHER'].includes(u.role)&&isApproved(u)).map(u=>({id:u.id,name:u.name,centreId:u.centreId,role:u.role}));
 const centres=await db.query.centres.findMany({columns:{id:true,name:true}});
 return <><Navbar user={session.user}/><main className="max-w-5xl mx-auto p-6 space-y-4"><h1 className="text-2xl font-bold">Revisión de avatares anteriores</h1><LegacyAvatarReview rows={JSON.parse(JSON.stringify(rows))} owners={owners} centres={centres}/></main></>;
}
