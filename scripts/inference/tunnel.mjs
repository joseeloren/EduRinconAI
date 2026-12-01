import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {tunnelArgs} from './tunnel-config.mjs';
const file=process.argv[2];if(!file)throw Error('Indica un perfil privado de túnel.');
const args=tunnelArgs(JSON.parse(fs.readFileSync(file,'utf8')));
let child,timer,closing=false,delay=1000;
function connect(){
 if(closing)return;const started=Date.now();child=spawn('ssh',args,{windowsHide:true,stdio:'ignore'});let ended=false;
 const retry=()=>{if(ended)return;ended=true;if(closing)return;if(Date.now()-started>60000)delay=1000;console.error('Túnel RTX desconectado; se reintentará el transporte. No se reenvían inferencias.');timer=setTimeout(connect,delay);delay=Math.min(30000,delay*2);};
 child.once('exit',retry);child.once('error',retry);
}
function stop(){closing=true;clearTimeout(timer);if(child&&child.exitCode===null)child.kill('SIGTERM');}
process.on('SIGTERM',stop);process.on('SIGINT',stop);connect();
