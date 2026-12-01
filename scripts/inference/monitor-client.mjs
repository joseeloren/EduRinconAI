import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const [output,stop]=process.argv.slice(2),privateRoot=path.resolve('.local-inference')+path.sep;
if(!output||!stop||![output,stop].every(p=>path.resolve(p).startsWith(privateRoot)))throw Error('Usa destinos privados en .local-inference.');
const ticks=()=>{const times=os.cpus().map(c=>c.times);return {total:times.reduce((s,t)=>s+Object.values(t).reduce((a,b)=>a+b,0),0),idle:times.reduce((s,t)=>s+t.idle,0)};};
let previous=ticks();const out=fs.openSync(output,'wx',0o600);
try{while(!fs.existsSync(stop)){await new Promise(r=>setTimeout(r,1000));const next=ticks(),total=next.total-previous.total;fs.writeSync(out,JSON.stringify({at:new Date().toISOString(),cpuBusyPct:total?100*(total-(next.idle-previous.idle))/total:null,availableMemMiB:os.freemem()/1048576,totalMemMiB:os.totalmem()/1048576,cpuThreads:os.cpus().length})+'\n');previous=next;}}
finally{fs.closeSync(out);}
