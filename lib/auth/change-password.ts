import bcrypt from 'bcryptjs';
import {z} from 'zod';
import {client} from '@/db';
import {isApproved,passwordSchema} from './registration';

export const changePasswordInput=z.object({currentPassword:z.string().min(1).max(72),newPassword:passwordSchema}).strict()
 .refine(v=>v.currentPassword!==v.newPassword,'La nueva contraseña debe ser diferente.');
export class PasswordChangeError extends Error {
 constructor(public status:number,message:string){super(message);}
}
export async function changeOwnPassword(userId:string,input:z.infer<typeof changePasswordInput>){
 // Commit the attempt separately: failed comparisons must consume the same budget.
 const [attempt]=await client`
  INSERT INTO password_change_attempts(user_id,attempts) VALUES (${userId},1)
  ON CONFLICT(user_id) DO UPDATE SET
   attempts=CASE WHEN password_change_attempts.window_started_at < now()-interval '15 minutes' THEN 1 ELSE password_change_attempts.attempts+1 END,
   window_started_at=CASE WHEN password_change_attempts.window_started_at < now()-interval '15 minutes' THEN now() ELSE password_change_attempts.window_started_at END
  RETURNING attempts`;
 if(attempt.attempts>5)throw new PasswordChangeError(429,'Espera 15 minutos antes de volver a intentarlo.');
 await client.begin(async tx=>{
  const sql=tx as unknown as typeof client;
  const [user]=await sql`SELECT id,role,username,approval_status,password_hash FROM users WHERE id=${userId} FOR UPDATE`;
  if(!user||!isApproved({role:user.role,username:user.username,approvalStatus:user.approval_status}))throw new PasswordChangeError(401,'Inicia sesión de nuevo.');
  if(!await bcrypt.compare(input.currentPassword,user.password_hash))throw new PasswordChangeError(400,'La contraseña actual no es correcta.');
  const hash=await bcrypt.hash(input.newPassword,12);
  await sql`UPDATE users SET password_hash=${hash},session_version=session_version+1,must_change_password=false,updated_at=now() WHERE id=${userId}`;
 });
}
