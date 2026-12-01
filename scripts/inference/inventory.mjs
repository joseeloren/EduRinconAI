import os from 'node:os';
import fs from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);let gpus=[],gpuError=false;
try{const {stdout}=await run('nvidia-smi',['--query-gpu=name,memory.total,driver_version','--format=csv,noheader,nounits'],{timeout:10000,windowsHide:true});gpus=stdout.trim().split(/\r?\n/).filter(Boolean).map(line=>{const [name,memoryMiB,driver]=line.split(',').map(s=>s.trim());return {name,memoryMiB:Number(memoryMiB),driver};});}catch{gpuError=true;}
const report={at:new Date().toISOString(),hostname:os.hostname(),os:os.platform(),release:os.release(),architecture:os.arch(),node:process.version,cpu:os.cpus()[0]?.model,cpuThreads:os.cpus().length,ramMiB:Math.round(os.totalmem()/1048576),freeRamMiB:Math.round(os.freemem()/1048576),gpus,gpuError,rtx96GBObserved:gpus.some(g=>g.name.includes('6000')&&g.memoryMiB>=90000),certifiesCapacity:false};
fs.mkdirSync('.local-inference',{recursive:true});fs.writeFileSync('.local-inference/rtx-inventory.json',JSON.stringify(report,null,2),{mode:0o600});console.log('Inventario privado guardado. RTX de 96 GB observada: '+report.rtx96GBObserved+'. No acredita concurrencia.');
