import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inferenceSpecs } from './config.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const specs=inferenceSpecs(root);
const children=[];let closing=false;
const stop=code=>{if(closing)return;closing=true;process.exitCode=code;for(const child of children)if(child.exitCode===null)child.kill('SIGTERM');};
for(const spec of specs){const child=spawn(spec.binary,spec.args,{cwd:root,stdio:'inherit',windowsHide:true});children.push(child);child.on('error',()=>{console.error('No se pudo iniciar '+spec.name);stop(1);});child.on('exit',()=>{if(!closing){console.error('Se ha detenido '+spec.name);stop(1);}});}
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>stop(0));
