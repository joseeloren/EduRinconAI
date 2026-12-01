import fs from 'node:fs';import net from 'node:net';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {randomBytes} from 'node:crypto';import {parse} from 'dotenv';import postgres from 'postgres';import bcrypt from 'bcryptjs';import {migrateVersioned} from '../db/migrate-versioned.mjs';
const env={...(fs.existsSync('.env.local')?parse(fs.readFileSync('.env.local')):{}),...process.env},source=new URL(env.DATABASE_URL);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(source.hostname));
const name='mentor_listing_'+Date.now()+'_'+process.pid,target=new URL(source);target.pathname='/'+name;
const admin=postgres(source.href,{max:1,onnotice:()=>{}}),password=randomBytes(24).toString('hex'),jars=new Map(),ids={};let sql,server,created=false,base,count=0;
const check=(label,ok)=>{assert.ok(ok,label);console.log('OK '+(++count)+': '+label);};
async function request(actor,path,options={}){const jar=jars.get(actor)??new Map();jars.set(actor,jar);const r=await fetch(base+path,{...options,redirect:'manual',signal:AbortSignal.timeout(30000),headers:{...options.headers,Cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')}});for(const c of r.headers.getSetCookie()){const p=c.split(';')[0],i=p.indexOf('=');jar.set(p.slice(0,i),p.slice(i+1));}return r;}
async function login(actor){const c=await(await request(actor,'/api/auth/csrf')).json();await request(actor,'/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({username:actor==='admin'?'josefranciscolorenzo':actor,password,csrfToken:c.csrfToken,callbackUrl:base+'/es'})});assert.ok((await(await request(actor,'/api/auth/session')).json()).user);}
const pageIds=html=>[...html.matchAll(/<li[^>]*data-assistant-id="([^"]+)"/g)].map(m=>m[1]);
async function page(actor,path){const r=await request(actor,path);assert.equal(r.status,200);const html=await r.text();return {html,ids:pageIds(html)};}
try{
 await admin.unsafe('CREATE DATABASE "'+name+'"');created=true;await migrateVersioned(target.href);sql=postgres(target.href,{max:2,onnotice:()=>{}});
 const [a]=await sql`INSERT INTO centres(name) VALUES('SYNTHETIC_LIST_A') RETURNING id`,[b]=await sql`INSERT INTO centres(name) VALUES('SYNTHETIC_LIST_B') RETURNING id`,hash=await bcrypt.hash(password,10);
 for(const [key,role,centre] of [['admin','ADMIN',null],['teacher_a','TEACHER',a.id],['teacher_a2','TEACHER',a.id],['teacher_b','TEACHER',b.id],['student_a','STUDENT',a.id],['student_b','STUDENT',b.id]]){const [u]=await sql`INSERT INTO users(username,name,email,role,centre_id,password_hash,approval_status) VALUES(${key==='admin'?'josefranciscolorenzo':key},${key},${key+'@synthetic.invalid'},${role},${centre},${hash},'APPROVED') RETURNING id`;ids[key]=u.id;}
 async function assistant(owner,centre,label,{publicly=true,published=true}={}){
  const [row]=await sql`INSERT INTO assistants(name,system_prompt,created_by_id,centre_id,is_public,is_enabled,workflow_status,created_at) VALUES(${'DRAFT_'+label},'SYNTHETIC_PRIVATE_INSTRUCTIONS',${ids[owner]},${centre},${publicly?1:0},${published},${published?'PUBLISHED':'DRAFT'},'2026-01-01') RETURNING id`;
  const cfg={name:'PUBLISHED_'+label,description:'Synthetic published description',systemPrompt:'SYNTHETIC_PRIVATE_INSTRUCTIONS',centreId:centre,courseId:null,activityId:null,isPublic:publicly,temperature:0,avatar:null,purpose:'Synthetic',level:'FP',helpStyle:'Synthetic',limitations:'Synthetic',sourceNotes:'Synthetic',initialMessage:'Hello',providerId:'configured',modelId:'synthetic',modelRevision:null,retrievalMode:'disabled',retrievalPolicy:'extractive-v1',retrievalSources:[]};
  const [v]=await sql`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES(${row.id},1,${sql.json(cfg)},${ids[owner]}) RETURNING id`;
  await sql`UPDATE assistants SET latest_version_id=${v.id},published_version_id=${published?v.id:null} WHERE id=${row.id}`;
  if(published)await sql`INSERT INTO assistant_reviews(assistant_id,version_id,actor_id,action,note) VALUES(${row.id},${v.id},${ids.admin},'PUBLISH','Synthetic fixture')`;
  return row.id;
 }
 const own=[];for(let i=0;i<25;i++)own.push(await assistant('teacher_a',a.id,'A_'+i,{publicly:i!==0}));
 await sql`INSERT INTO assistant_access(assistant_id,user_id,granted_by_id) VALUES(${own[0]},${ids.student_a},${ids.teacher_a})`;
 const other=await assistant('teacher_a2',a.id,'OTHER_TEACHER');await assistant('teacher_a2',a.id,'HIDDEN_PRIVATE',{publicly:false});await assistant('teacher_a2',a.id,'HIDDEN_DRAFT',{published:false});
 const foreign=await assistant('teacher_b',b.id,'FOREIGN_CENTRE');await assistant('admin',null,'ADMIN_UNCLASSIFIED');
 const [courseA]=await sql`INSERT INTO courses(centre_id,name) VALUES(${a.id},'SYNTHETIC_COURSE_A') RETURNING id`,[courseB]=await sql`INSERT INTO courses(centre_id,name) VALUES(${b.id},'SYNTHETIC_SECRET_COURSE_B') RETURNING id`;
 await sql`UPDATE assistants SET course_id=${courseA.id} WHERE id IN ${sql(own.slice(0,10))}`;
 await sql`UPDATE assistants SET course_id=${courseB.id} WHERE id=${foreign}`;
 await sql`UPDATE assistants SET description='Información de contabilidad básica' WHERE id=${own[0]}`;
 const socket=net.createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));base='http://127.0.0.1:'+port;
 const secret=randomBytes(32).toString('hex');server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{windowsHide:true,env:{...env,NODE_ENV:'production',DATABASE_URL:target.href,AUTH_URL:base,NEXTAUTH_URL:base,AUTH_SECRET:secret,NEXTAUTH_SECRET:secret,AUTH_TRUST_HOST:'true'},stdio:['ignore','pipe','pipe']});server.stdout.resume();server.stderr.resume();
 for(let i=0;i<80;i++){try{if((await request('anon','/api/health')).ok)break;}catch{}if(i===79)throw Error('Fixture no iniciada');await new Promise(r=>setTimeout(r,250));}
 for(const actor of Object.keys(ids))await login(actor);
 const p1=await page('teacher_a','/es/teacher'),p2=await page('teacher_a','/es/teacher?page=2&view=list'),p3=await page('teacher_a','/es/teacher?page=3');
 check('docente pagina 12/12/1',p1.ids.length===12&&p2.ids.length===12&&p3.ids.length===1);
 const seen=[...p1.ids,...p2.ids,...p3.ids];check('sin duplicados ni asistentes ajenos en ninguna página',new Set(seen).size===25&&own.every(id=>seen.includes(id))&&!seen.includes(other)&&!seen.includes(foreign));
 check('lista y tarjetas disponibles',p1.html.includes('data-assistant-view="cards"')&&p2.html.includes('data-assistant-view="list"'));
 const cards=await page('teacher_a','/es/teacher?page=2&view=cards');check('cambiar vista conserva exactamente la página',JSON.stringify(cards.ids)===JSON.stringify(p2.ids));
 check('siguiente mantiene vista y tamaño',[...p2.html.matchAll(/href="([^"]+)"/g)].some(m=>{const u=new URL(m[1].replaceAll('&amp;','&'),base);return u.searchParams.get('page')==='3'&&u.searchParams.get('size')==='12'&&u.searchParams.get('view')==='list';}));
 check('tamaño 24 deja un elemento en segunda página',(await page('teacher_a','/es/teacher?page=2&size=24')).ids.length===1);
 check('página fuera de rango muestra la última',JSON.stringify((await page('teacher_a','/es/teacher?page=999')).ids)===JSON.stringify(p3.ids));
 check('parámetros inválidos vuelven a valores seguros',(await page('teacher_a','/es/teacher?page=-3&size=999&view=bad')).ids.length===12);
 check('total docente solo incluye recursos propios',p1.html.includes('de 25 asistentes'));
 check('otro docente del centro solo ve sus tres asistentes',(await page('teacher_a2','/es/teacher?view=list')).ids.length===3);
 const otherCentre=await page('teacher_b','/es/teacher?page=999&view=list');check('otra página no cruza centros',otherCentre.ids.length===1&&otherCentre.ids[0]===foreign);
 const allAdmin=await page('admin','/es/teacher?size=48&view=list');check('administración conserva su alcance global',allAdmin.ids.length===30);
 const students=[];for(let i=1;i<=3;i++)students.push(await page('student_a','/es/student?page='+i+'&view=list'));
 check('alumno pagina solo publicaciones accesibles',students.map(p=>p.ids.length).join(',')==='12,12,2'&&new Set(students.flatMap(p=>p.ids)).size===26);
 check('asignación privada aparece primero y una sola vez',students[0].ids[0]===own[0]&&students.flatMap(p=>p.ids).filter(id=>id===own[0]).length===1);
 check('no expone borradores, instrucciones o centros ajenos',students.every(p=>!p.html.includes('DRAFT_')&&!p.html.includes('HIDDEN_')&&!p.html.includes('SYNTHETIC_PRIVATE_INSTRUCTIONS')&&!p.ids.includes(foreign)));
 check('alumno de otro centro solo ve su publicación',(await page('student_b','/es/student?view=cards&size=48')).ids.join()===foreign);
 check('el alumno no abre gestión docente',[302,303,307,308].includes((await request('student_a','/es/teacher?page=2')).status));
 check('anónimo no obtiene el listado',[302,303,307,308].includes((await request('anon','/es/teacher?view=list')).status));
 const en=await page('teacher_a','/en/teacher?page=2&view=list');check('controles y navegación en inglés',en.html.includes('Page 2 of 3')&&en.html.includes('Assistant pagination')&&en.html.includes('/en/teacher?'));
 const search=await page('teacher_a','/es/teacher?q=CONTABILIDAD+basica&view=list&size=24');
 check('busca nombre y descripción sin distinguir tildes o mayúsculas',search.ids.join()===own[0]);
 check('buscar conserva controles con cero resultados',(await page('teacher_a','/es/teacher?q=NONEXISTENT')).html.includes('name="q"')&&(await page('teacher_a','/es/teacher?q=NONEXISTENT')).ids.length===0);
 check('porcentaje se busca literalmente',(await page('teacher_a','/es/teacher?q=%25')).ids.length===0);
 check('guion bajo no actúa como comodín SQL',(await page('teacher_a','/es/teacher?q=A_1')).ids.length===11);
 check('combina texto y curso antes de paginar',(await page('teacher_a','/es/teacher?q=DRAFT_A&course='+courseA.id+'&size=48')).ids.length===10);
 check('sin curso devuelve solo los no clasificados',(await page('teacher_a','/es/teacher?course=none&size=48')).ids.length===15);
 check('visibilidad privada filtra antes del recuento',(await page('teacher_a','/es/teacher?visibility=private')).ids.join()===own[0]);
 check('estado sin coincidencias no oculta el buscador',(await page('teacher_a','/es/teacher?status=DRAFT')).ids.length===0);
 check('filtros de otro centro no revelan sus cursos',!(await page('teacher_a','/es/teacher?course='+courseB.id)).html.includes('SYNTHETIC_SECRET_COURSE_B'));
 check('búsqueda no amplía permisos del docente',(await page('teacher_a','/es/teacher?q=OTHER_TEACHER')).ids.length===0);
 check('administración filtra por centro',(await page('admin','/es/teacher?centre='+b.id)).ids.join()===foreign);
 const sorted=await page('teacher_a','/es/teacher?sort=name&size=48');
 const expectedSort=await sql`SELECT id FROM assistants WHERE created_by_id=${ids.teacher_a} ORDER BY name ASC,id ASC`;
 check('orden alfabético estable',JSON.stringify(sorted.ids)===JSON.stringify(expectedSort.map(r=>r.id)));
 check('alumno busca solo la ficha publicada',(await page('student_a','/es/student?q=DRAFT_A')).ids.length===0&&(await page('student_a','/es/student?q=PUBLISHED_A&size=48')).ids.length===25);
 check('curso de borrador no aparece en filtros del alumno',!(await page('student_a','/es/student')).html.includes('SYNTHETIC_COURSE_A'));
 check('alumno no recibe filtros administrativos',!(await page('student_a','/es/student')).html.includes('name="status"')&&!(await page('student_a','/es/student')).html.includes('name="centre"'));
 await sql`UPDATE users SET approval_status='PENDING' WHERE id=${ids.teacher_a}`;check('revocar aprobación impide abrir otra página',[302,303,307,308].includes((await request('teacher_a','/es/teacher?page=2')).status));
 console.log('Listado: '+count+' comprobaciones HTTP/SQL, solo datos sintéticos.');
}finally{
 if(server&&server.exitCode===null){const done=new Promise(r=>server.once('exit',r));server.kill();await done;}
 if(sql)await sql.end({timeout:2});if(created){assert.match(name,/^mentor_listing_\d+_\d+$/);await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[name]);await admin.unsafe('DROP DATABASE "'+name+'"');console.log('Base sintética eliminada.');}await admin.end({timeout:2});
}

