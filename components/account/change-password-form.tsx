'use client';
import {useState,type FormEvent} from 'react';
export function ChangePasswordForm({locale}:{locale:string}){
 const en=locale==='en';
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const form=event.currentTarget,data=new FormData(form);
  if(data.get('newPassword')!==data.get('confirmation')){setError(en?'The new passwords do not match.':'Las nuevas contraseñas no coinciden.');return;}
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/account/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currentPassword:data.get('currentPassword'),newPassword:data.get('newPassword')})});
   if(!response.ok){const result=await response.json();throw new Error(result.error);}
   form.reset();setDone(true);
  }catch(err){setError(err instanceof Error?err.message:(en?'Please try again.':'Inténtalo de nuevo.'));}finally{setBusy(false);}
 }
 if(done)return <div role="status" className="space-y-4"><p>{en?'Password changed. All previous sessions are now invalid. Sign in with your new password.':'Contraseña cambiada. Las sesiones anteriores han quedado invalidadas. Entra con tu nueva contraseña.'}</p><a className="underline" href={`/${locale}/login`}>{en?'Sign in':'Iniciar sesión'}</a></div>;
 return <form onSubmit={submit} className="max-w-md space-y-4">
  <p>{en?'Enter your current password and choose a different one, with at least 8 characters (maximum 72 bytes).':'Introduce tu contraseña actual y elige otra distinta, de al menos 8 caracteres (máximo 72 bytes).'}</p>
  {(['currentPassword','newPassword','confirmation'] as const).map((name,i)=><label key={name} className="block space-y-1"><span>{(en?['Current password','New password','Repeat new password']:['Contraseña actual','Nueva contraseña','Repetir nueva contraseña'])[i]}</span><input className="w-full rounded border p-2" name={name} type="password" autoComplete={i===0?'current-password':'new-password'} minLength={i===0?1:8} maxLength={72} required disabled={busy}/></label>)}
  {error&&<p role="alert">{error}</p>}
  <p>{en?'After saving, you must sign in again on every device.':'Al guardar tendrás que iniciar sesión de nuevo en todos tus dispositivos.'}</p>
  <button className="rounded bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50" disabled={busy}>{busy?(en?'Saving…':'Guardando…'):(en?'Change password':'Cambiar contraseña')}</button>
 </form>;
}
