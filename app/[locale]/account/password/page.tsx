import {passwordChangeSession} from '@/auth';
import {redirect} from '@/i18n/navigation';
import {Navbar} from '@/components/ui/navbar';
import {ChangePasswordForm} from '@/components/account/change-password-form';
export default async function PasswordPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params,session=await passwordChangeSession();
 if(!session?.user){redirect({href:'/login',locale});return;}
 return <><Navbar user={session.user}/><main className="container mx-auto max-w-2xl space-y-6 p-6"><h1 className="text-2xl font-bold">{locale==='en'?'Change password':'Cambiar contraseña'}</h1>{session.user.mustChangePassword&&<p role="alert" className="rounded border border-amber-500 bg-amber-50 p-3">{locale==='en'?'You must change your initial password before using the application.':'Debes cambiar tu contraseña inicial antes de utilizar la aplicación.'}</p>}<ChangePasswordForm locale={locale}/></main></>;
}
