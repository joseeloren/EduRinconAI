import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import net from 'node:net';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import {migrateVersioned} from '../db/migrate-versioned.mjs';
const source=new URL(process.env.DATABASE_URL);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(source.hostname),'Solo PostgreSQL local');
const database=`mentor_password_${Date.now()}_${process.pid}`;
assert.match(database,/^mentor_password_\d+_\d+$/);
const target=new URL(source);target.pathname='/'+database;
const admin=postgres(source.href,{max:1,onnotice:()=>{}});
let db,server,created=false,count=0;
const check=(value,label)=>{assert.ok(value,label);console.log(`OK ${++count}: ${label}`);};
const original=randomBytes(20).toString('hex'),replacement=randomBytes(20).toString('hex');
const clients=new Map();let base;
async function request(client,path,options={}){
 const jar=clients.get(client)??new Map();clients.set(client,jar);
 const response=await fetch(base+path,{...options,redirect:'manual',headers:{...options.headers,Cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')},signal:AbortSignal.timeout(20000)});
 for(const line of response.headers.getSetCookie()){const pair=line.split(';')[0],at=pair.indexOf('=');jar.set(pair.slice(0,at),pair.slice(at+1));}
 return response;
}
async function login(client,username,password){
 clients.delete(client);
 const csrf=await(await request(client,'/api/auth/csrf')).json();
 await request(client,'/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken:csrf.csrfToken,username,password,callbackUrl:base+'/es'})});
 return Boolean((await(await request(client,'/api/auth/session')).json())?.user);
}
const change=(who,data,origin=base)=>request(who,'/api/account/password',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
try{
 await admin.unsafe(`CREATE DATABASE "${database}"`);created=true;
 db=postgres(target.href,{max:2,onnotice:()=>{}});await db`CREATE EXTENSION IF NOT EXISTS vector`;
 await migrateVersioned(target.href);await migrateVersioned(target.href);check(true,'Migraciones nuevas y repetidas sin modificar huellas');
 const hash=await bcrypt.hash(original,12),ids={};
 for(const [username,role] of [['student_password','STUDENT'],['teacher_password','TEACHER'],['josefranciscolorenzo','ADMIN']]){
  const [u]=await db`INSERT INTO users(username,email,name,role,approval_status,password_hash) VALUES (${username},${username+'@synthetic.invalid'},'Persona sintética',${role},'APPROVED',${hash}) RETURNING id`;ids[username]=u.id;
 }
 const sock=net.createServer();await new Promise(r=>sock.listen(0,'127.0.0.1',r));const port=sock.address().port;await new Promise(r=>sock.close(r));base='http://127.0.0.1:'+port;
 const secret=randomBytes(32).toString('hex');
 server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,DATABASE_URL:target.href,AUTH_URL:base,NEXTAUTH_URL:base,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true'},stdio:'ignore',windowsHide:true});
 let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/health')).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,300));}assert.ok(ready,'Servidor sintético iniciado');
 check((await change('anon',{currentPassword:original,newPassword:replacement})).status===401,'Anónimo sin cambio');
 for(const username of Object.keys(ids)){
  check(await login(username,username,original),'Inicio sintético '+username);
  check(await login(username+'-second',username,original),'Segunda sesión sintética '+username);
  if(username==='student_password'){
   await db`UPDATE users SET must_change_password=true WHERE id=${ids[username]}`;
   check((await request(username,'/api/assistants')).status===401,'JWT anterior no evita el bloqueo en servidor');
   const root=await request(username,'/es');check(root.status===307&&root.headers.get('location')?.endsWith('/es/account/password'),'Inicio dirige al cambio obligatorio');
   check(await login(username,username,original),'Login con contraseña inicial permite sesión restringida');
   for(const path of ['/es/student','/en/student','/es/chat/00000000-0000-4000-8000-000000000001']){
    const r=await request(username,path);check(r.status===307&&r.headers.get('location')?.includes('/account/password'),'No se evita el cambio con enlace directo '+path);
   }
   check((await request(username,'/api/assistants')).status===401,'API de asistentes bloqueada');
   check((await request(username,'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status===401,'API de chat bloqueada');
   check((await request(username,'/es/login')).status===200,'Login disponible sin bucle de redirección');
   check((await request(username,'/es/signout')).status===200,'Puede cerrar la sesión restringida');
  }
  const page=await request(username,'/es/account/password');check(page.status===200,'Formulario privado disponible');
  if(username==='student_password')check((await page.text()).includes('Debes cambiar tu contraseña inicial'),'Aviso obligatorio visible');
  check((await change(username,{currentPassword:original,newPassword:replacement},'https://other.invalid')).status===403,'Origen ajeno denegado');
  check((await change(username,{currentPassword:original,newPassword:replacement,id:ids.student_password})).status===400,'Destino aportado denegado');
  const before=await db`SELECT id,password_hash,session_version FROM users ORDER BY id`;
  check((await change(username,{currentPassword:'incorrecta',newPassword:replacement})).status===400,'Contraseña anterior obligatoria');
  check((await change(username,{currentPassword:original,newPassword:replacement})).status===200,'Cambio propio correcto');
  const after=await db`SELECT id,password_hash,session_version FROM users ORDER BY id`;
  for(let i=0;i<before.length;i++){
   if(before[i].id!==ids[username])assert.deepEqual(after[i],before[i]);
   else{assert.equal(after[i].session_version,1);assert.ok(await bcrypt.compare(replacement,after[i].password_hash));assert.ok(!await bcrypt.compare(original,after[i].password_hash));}
  }
  check(true,'Solo cambia su hash y revisión; resto de cuentas intacto');
  check(!(await(await request(username+'-second','/api/auth/session')).json())?.user,'Otras sesiones revocadas');
  check(!(await(await request(username,'/api/auth/session')).json())?.user,'Sesión actual revocada');
  check(!await login(username+'-old',username,original),'Contraseña anterior rechazada');
  check(await login(username+'-new',username,replacement),'Nueva contraseña válida');
  const [state]=await db`SELECT must_change_password FROM users WHERE id=${ids[username]}`;check(state.must_change_password===false,'Cambio elimina la restricción');
  check((await request(username+'-new','/api/assistants')).status===200,'Acceso disponible después del cambio');
 }
 const [centre]=await db`INSERT INTO centres(name) VALUES ('Centro sintético de contraseñas') RETURNING id`;
 const [course]=await db`INSERT INTO courses(centre_id,name) VALUES (${centre.id},'Curso sintético') RETURNING id`;
 const adminJson=(path,body,method='POST')=>request('josefranciscolorenzo-new',path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 for(const role of ['STUDENT','TEACHER']){
  const username='created_'+role.toLowerCase();
  check((await adminJson('/api/users',{username,password:original,name:'Persona sintética',role,centreId:centre.id,courseId:course.id})).status===201,'Alta administrativa '+role);
  const [u]=await db`SELECT must_change_password FROM users WHERE username=${username}`;check(u.must_change_password===(role==='STUDENT'),'Obligación según perfil al crear');
 }
 check((await request('anon','/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'registered_student',password:original,name:'Persona sintética',role:'STUDENT',centreId:centre.id,courseId:course.id})})).status===201,'Alta por registro');
 const [registered]=await db`SELECT must_change_password,approval_status FROM users WHERE username='registered_student'`;check(registered.must_change_password&&registered.approval_status==='PENDING','Registro requiere aprobación y cambio');
 check((await adminJson('/api/admin/users/import',{mode:'import',centreId:centre.id,defaultCourseId:course.id,approve:true,importId:crypto.randomUUID(),csv:'usuario;contrasena;nombre;perfil\nimported_student;'+original+';Persona sintética;alumno'})).status===201,'Alta CSV');
 const [imported]=await db`SELECT must_change_password FROM users WHERE username='imported_student'`;check(imported.must_change_password,'CSV exige cambio');
 const edit={id:ids.student_password,name:'Persona sintética',role:'STUDENT',centreId:centre.id,courseId:course.id};
 check((await adminJson('/api/users',edit,'PUT')).status===200,'Editar ficha sin restablecer');
 const [kept]=await db`SELECT must_change_password FROM users WHERE id=${ids.student_password}`;check(!kept.must_change_password,'Editar ficha no reimpone cambio');
 check((await adminJson('/api/users',{...edit,password:original},'PUT')).status===200,'Restablecimiento administrativo');
 const [reset]=await db`SELECT must_change_password,session_version FROM users WHERE id=${ids.student_password}`;check(reset.must_change_password&&reset.session_version===2,'Restablecer obliga a cambiar y revoca sesiones');
 check(!await login('reset_old','student_password',replacement),'Restablecimiento retira contraseña anterior');
 check(await login('reset_new','student_password',original),'Nueva inicial permite acceso restringido');
 check((await request('reset_new','/api/assistants')).status===401,'Restablecido aún no utiliza asistentes');
 // Return this synthetic account to the earlier state for the rate-window tests.
 await db`UPDATE users SET password_hash=${await bcrypt.hash(replacement,12)},must_change_password=false WHERE id=${ids.student_password}`;
 check(await login('student_password-new','student_password',replacement),'Reconexión de fixture tras restablecimiento');
 const who='student_password-new';
 for(let i=0;i<3;i++)check((await change(who,{currentPassword:'incorrecta',newPassword:original})).status===400,'Intento incorrecto contabilizado');
 check((await change(who,{currentPassword:replacement,newPassword:original})).status===429,'Sexto intento bloqueado aunque sea correcto');
 await db`UPDATE password_change_attempts SET window_started_at=now()-interval '16 minutes' WHERE user_id=${ids.student_password}`;
 check((await change(who,{currentPassword:replacement,newPassword:original})).status===200,'Recupera presupuesto tras 15 minutos');
 console.log(`Prueba de contraseñas completada: ${count} comprobaciones; solo cuentas sintéticas.`);
}finally{
 if(server&&server.exitCode===null){const stopped=new Promise(r=>server.once('exit',r));server.kill();await stopped;}
 if(db)await db.end({timeout:2});
 if(created){await admin`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=${database} AND pid<>pg_backend_pid()`;await admin.unsafe(`DROP DATABASE "${database}"`);console.log('Base sintética eliminada.');}
 await admin.end({timeout:2});
}
