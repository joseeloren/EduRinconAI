import os from 'node:os';
import bcrypt from 'bcryptjs';
import {imageFixture} from './ocr/fixtures.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import postgres from 'postgres';
import { parse } from 'dotenv';
import { migrateVersioned } from '../db/migrate-versioned.mjs';

const env={...(fs.existsSync('.env.local')?parse(fs.readFileSync('.env.local','utf8')):{}),...process.env};
const source=new URL(env.DATABASE_URL);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(source.hostname));
const suffix=Date.now()+'_'+randomBytes(6).toString('hex');
const database='mentor_docker_'+suffix,container='mentor-smoke-'+suffix;
const admin=postgres(source.href,{max:1,connect_timeout:5,onnotice:()=>{}});
const target=new URL(source);target.pathname='/'+database;
let created=false,started=false;const ocrFixture=fs.mkdtempSync(path.join(os.tmpdir(),'mentor-docker-ocr-'));
function docker(args,environment=process.env){
    const r=spawnSync('docker',args,{env:environment,encoding:'utf8',windowsHide:true,timeout:60000});
    if(r.status!==0)throw Error('Falló una operación Docker del ensayo.');return r.stdout.trim();
}
try {
    await admin.unsafe(`CREATE DATABASE "${database}"`);created=true;
    await migrateVersioned(target.href);
    const fixturePassword=randomBytes(20).toString('hex'),fixtureDb=postgres(target.href,{max:1,onnotice:()=>{}});
    try{const [centre]=await fixtureDb`INSERT INTO centres(name) VALUES('Docker avatar fixture') RETURNING id`;await fixtureDb`INSERT INTO users(username,email,name,role,password_hash,approval_status,centre_id) VALUES('docker_teacher','docker@synthetic.invalid','Docker teacher','TEACHER',${await bcrypt.hash(fixturePassword,10)},'APPROVED',${centre.id})`;}finally{await fixtureDb.end({timeout:2});}
    const networks=JSON.parse(docker(['inspect','--format','{{json .NetworkSettings.Networks}}',env.BACKUP_PG_CONTAINER || 'edurinconai-postgres']));
    const network=Object.keys(networks)[0];if(!network)throw Error('PostgreSQL no tiene red Docker.');
    const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));
    const inner=new URL(target);inner.hostname=env.BACKUP_PG_CONTAINER || 'edurinconai-postgres';inner.port='5432';
    const runtime={...process.env,DATABASE_URL:inner.href,AUTH_SECRET:randomBytes(32).toString('hex'),AUTH_TRUST_HOST:'true',NEXTAUTH_URL:'http://localhost:'+port,LLM_API_BASE_URL:'http://127.0.0.1:9/v1'};
    docker(['run','--detach','--name',container,'--network',network,'--publish',`127.0.0.1:${port}:3301`,...(env.SMOKE_MIDDLEWARE_OVERRIDE==='1'?['--mount',`type=bind,source=${path.resolve('.next/server/middleware.js')},target=/app/.next/server/middleware.js,readonly`]:[]),'--mount',`type=bind,source=${path.resolve('public/character-studio')},target=/app/public/character-studio,readonly`,...['DATABASE_URL','AUTH_SECRET','AUTH_TRUST_HOST','NEXTAUTH_URL','LLM_API_BASE_URL'].flatMap(key=>['--env',key]),env.OPERATIONS_IMAGE || 'edurinconai-app'],runtime);started=true;
    let ready=false;
    for(let i=0;i<60;i++){
        try {const r=await fetch(`http://127.0.0.1:${port}/api/health`,{headers:{Connection:'close'},signal:AbortSignal.timeout(1000)});if(r.ok&&(await r.json()).status==='alive'){ready=true;break;}}catch{}
        await new Promise(r=>setTimeout(r,500));
    }
    assert.ok(ready,'El contenedor no respondió a la comprobación de vida.');
    const version=docker(['exec',container,'node','-p',"require('./package.json').version"]);
    assert.equal(version,JSON.parse(fs.readFileSync('package.json','utf8')).version,'La imagen debe contener la versión entregada.');
    const denied=await fetch(`http://127.0.0.1:${port}/api/admin/operations`,{headers:{Connection:'close'},signal:AbortSignal.timeout(5000)});
    assert.equal(denied.status,403);
    console.log('OK: contenedor sin usuario root, migraciones al arrancar, HTTP vivo, versión '+version+' y diagnósticos protegidos.');
    docker(['exec',container,'node','scripts/bump-version.mjs','--check']);
    const fixture=path.join(ocrFixture,'synthetic.png');fs.writeFileSync(fixture,await imageFixture());
    docker(['cp',fixture,container+':/tmp/synthetic-ocr.png']);
    docker(['exec',container,'pdftoppm','-v']);
    docker(['exec',container,'node','--import','tsx','--input-type=module','-e',"import assert from 'node:assert/strict';import reader from './lib/vision/vision-ocr.ts';assert.equal(reader.visionOcrConfiguration(),null);await assert.rejects(reader.runVisionOcr(Buffer.from('synthetic'),new AbortController().signal),e=>e.code==='OCR_UNAVAILABLE');"]);
    console.log('OK: Poppler disponible y lector visual cerrado sin configuración privada. La inferencia real se comprueba aparte con el servicio GPU.');
    const voiceProbe="import {spawn} from 'node:child_process';import assert from 'node:assert/strict';const child=spawn('.local-inference/tts/venv/bin/python',['scripts/tts/synthesize.py'],{stdio:['pipe','pipe','pipe']});const chunks=[];child.stdout.on('data',b=>chunks.push(b));child.stderr.on('data',()=>{});const timer=setTimeout(()=>child.kill('SIGKILL'),45000);child.stdin.write(JSON.stringify({model:'/app/.local-inference/tts/es_ES-davefx-medium.onnx',text:'Instalación de sistemas operativos. Comprueba los permisos.',rate:1})+'\\n');const code=await new Promise(r=>child.on('close',r));clearTimeout(timer);const wav=Buffer.concat(chunks);assert.equal(code,0);assert.equal(wav.toString('ascii',0,4),'RIFF');assert.ok(wav.length>10000);";
    docker(['exec',container,'node','--input-type=module','-e',voiceProbe]);
    docker(['run','--rm','--name','mentor-voice-offline-'+suffix,'--network','none','--entrypoint','node',env.OPERATIONS_IMAGE || 'edurinconai-app','--input-type=module','-e',voiceProbe]);
    console.log('OK: síntesis Piper CPU real no root, también en contenedor sin red; audio transitorio sin archivos.');
    docker(['exec',container,'node','--import','tsx','--input-type=module','-e',"import avatar from './lib/avatars/validate.ts';import {avatarFixture,vrmFixture} from './scripts/avatars/fixtures.mjs';for(const [name,bytes] of [['modelo.glb',avatarFixture()],['modelo.vrm',vrmFixture()]]){await avatar.validateAvatar(bytes,name);}console.log('Modelos locales validados.');"]);
    console.log('OK: validación privada GLB y VRM real en Linux, sin recursos externos.');
    const uid=docker(['exec',container,'id','-u']);assert.notEqual(uid,'0');
    docker(['exec',container,'node','-e',"require('fs').writeFileSync('public/models/uploads/.smoke','synthetic');require('fs').unlinkSync('public/models/uploads/.smoke')"]);
    console.log('OK: uploads escribibles por el usuario de aplicación.');
    const editor=await fetch(`http://127.0.0.1:${port}/character-studio/index.html`,{headers:{Connection:'close'},signal:AbortSignal.timeout(5000)});
    assert.equal(editor.status,401);
    const jar=new Map(),base='http://127.0.0.1:'+port;
    const request=async(route,options={})=>{const response=await fetch(base+route,{...options,redirect:'manual',headers:{...options.headers,Cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')},signal:AbortSignal.timeout(10000)});for(const cookie of response.headers.getSetCookie()){const item=cookie.split(';')[0],at=item.indexOf('=');jar.set(item.slice(0,at),item.slice(at+1));}return response;};
    const csrf=await(await request('/api/auth/csrf')).json();await request('/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({username:'docker_teacher',password:fixturePassword,csrfToken:csrf.csrfToken,callbackUrl:base+'/es/teacher'})});
    const privateEditor=await request('/character-studio/index.html');assert.equal(privateEditor.status,200);assert.ok(privateEditor.headers.get('content-security-policy').includes("frame-ancestors 'self'"));await privateEditor.text();
    const partial=await request('/character-studio/style.css',{headers:{Range:'bytes=0-15'}});assert.equal(partial.status,206);assert.equal((await partial.arrayBuffer()).byteLength,16);
    const ktxResponse=await request('/character-studio/ktx2/libktx.js');assert.equal(ktxResponse.status,200);assert.ok(!ktxResponse.headers.get('content-security-policy').includes("'unsafe-eval'"));assert.ok(!/new Function\s*\(|new_\(Function/.test(await ktxResponse.text()));
    docker(['exec',container,'node','node_modules/vitest/vitest.mjs','run','lib/avatars/ktx-csp.test.ts']);
    console.log('OK: docente autenticado abre CharacterStudio local en Linux; CSP, rango y KTX WASM real sin JavaScript dinámico verificados.');
    docker(['exec',container,'node','-e',"const fs=require('fs');try{fs.writeFileSync('public/character-studio/.smoke-proof','synthetic');fs.unlinkSync('public/character-studio/.smoke-proof');process.exit(1);}catch(e){process.exit(e.code==='EROFS'?0:1);}"]);
    console.log('OK: CharacterStudio conservado, acceso anónimo bloqueado y montaje de recursos de solo lectura.');
} catch(error){if(started){const logs=spawnSync('docker',['logs',container],{encoding:'utf8',windowsHide:true,timeout:10000});fs.mkdirSync('.local-inference',{recursive:true});fs.writeFileSync('.local-inference/sprint-e-docker-failure.log',(logs.stdout||'')+(logs.stderr||''));}throw error;
} finally {
    if(started&&/^mentor-smoke-\d+_[a-f0-9]{12}$/.test(container))docker(['rm','--force',container]);
    if(created&&/^mentor_docker_\d+_[a-f0-9]{12}$/.test(database)){
        await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[database]);
        await admin.unsafe(`DROP DATABASE "${database}"`);
    }
    const resolved=path.resolve(ocrFixture);assert.ok(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('mentor-docker-ocr-'));fs.rmSync(resolved,{recursive:true,force:true});
    await admin.end({timeout:2});
}
