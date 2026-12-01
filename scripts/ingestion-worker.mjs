import fs from 'node:fs';
import { parse } from 'dotenv';
if(fs.existsSync('.env.local')){const values=parse(fs.readFileSync('.env.local'));for(const [key,value] of Object.entries(values))if(process.env[key]===undefined)process.env[key]=value;}
let stopping=false;for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stopping=true;});
try{
 const workerModule=await import('../lib/ingestion/worker.ts');const {runIngestionOnce,workerCount}=workerModule.default??workerModule;const dbModule=await import('../db/index.ts');const {client}=dbModule.default??dbModule;
 try{if(process.argv.includes('--once')){await runIngestionOnce();}else{console.log('Procesador documental iniciado.');while(!stopping){try{const worked=await Promise.all(Array.from({length:workerCount()},()=>runIngestionOnce()));if(!worked.some(Boolean))await new Promise(r=>setTimeout(r,1000));}catch{console.error('No se pudo completar un ciclo documental; se reintentará.');await new Promise(r=>setTimeout(r,3000));}}}}finally{await client.end({timeout:2});}
}catch{console.error('No se pudo iniciar el procesador documental. Revisa la conexión, las migraciones y la configuración.');process.exitCode=1;}
