import fs from 'node:fs';
import { inferenceSpecs } from '../inference/config.mjs';
import { parse } from 'dotenv';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { migrateVersioned } from '../../db/migrate-versioned.mjs';

if(fs.existsSync('.env.local')){const values=parse(fs.readFileSync('.env.local'));for(const [key,value] of Object.entries(values))if(process.env[key]===undefined)process.env[key]=value;}
try {
    if(!(process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET) || (process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET).length<32) throw Error('Configura un secreto privado de sesión de al menos 32 caracteres.');
    if((process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET).includes('REEMPLAZAR')) throw Error('Sustituye el secreto de ejemplo antes del arranque.');
    if(!process.env.DATABASE_URL)throw Error('Configura DATABASE_URL para este entorno.');
    await mkdir('public/models/uploads',{recursive:true});
    await mkdir(process.env.BACKUP_DIR || 'backups',{recursive:true});
    await migrateVersioned(process.env.DATABASE_URL);
    const children=[];let closing=false;
    const stop=(code=0)=>{if(closing)return;closing=true;process.exitCode=code;for(const child of children)if(child.exitCode===null)child.kill('SIGTERM');const forced=setTimeout(()=>{for(const child of children)if(child.exitCode===null)child.kill('SIGKILL');},5000);forced.unref();};
    for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>stop(0));
    if(process.env.RTX_SSH_TUNNEL_PROFILE){
        const {tunnelArgs}=await import('../inference/tunnel-config.mjs');
        tunnelArgs(JSON.parse(fs.readFileSync(process.env.RTX_SSH_TUNNEL_PROFILE,'utf8')));
        const tunnel=spawn(process.execPath,['scripts/inference/tunnel.mjs',process.env.RTX_SSH_TUNNEL_PROFILE],{stdio:'inherit',windowsHide:true});children.push(tunnel);
        tunnel.on('error',()=>console.error('No se pudo iniciar el supervisor del túnel RTX. El motor remoto puede estar inaccesible.'));
    }
    if(process.env.LOCAL_INFERENCE_ENABLED==='1'){
        const localSpecs=inferenceSpecs(process.cwd());
        for(const spec of localSpecs){
            const inference=spawn(spec.binary,spec.args,{stdio:'inherit',windowsHide:true});children.push(inference);
            inference.on('error',()=>stop(1));inference.on('exit',()=>{if(!closing)stop(1);});
        }
        let ready=false;
        for(let attempt=0;attempt<120&&!closing;attempt++){
            try{const results=await Promise.all(localSpecs.map(({port})=>fetch('http://127.0.0.1:'+port+'/health',{signal:AbortSignal.timeout(1000)})));ready=results.every(r=>r.ok);}catch{}
            if(ready)break;await new Promise(resolve=>setTimeout(resolve,1000));
        }
        if(!ready){stop(1);throw Error('Los servicios locales de inferencia no están disponibles.');}
    }
    const app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H',process.env.APP_HOST||'127.0.0.1','-p',process.env.PORT||'3301'],{stdio:'inherit',windowsHide:true});children.push(app);
    const worker=spawn(process.execPath,['--max-old-space-size=384','--import','tsx','scripts/ingestion-worker.mjs'],{stdio:'inherit',windowsHide:true});children.push(worker);
    for(const child of children){child.on('error',()=>{console.error('No se pudo iniciar un servicio de la aplicación.');stop(1);});child.on('exit',()=>{if(!closing){console.error('Un servicio se ha detenido. Se cierra el conjunto para permitir un reinicio supervisado.');stop(1);}});}
} catch(error){console.error(error.message);process.exitCode=1;}
