// Synthetic evaluation corpus only. Never copy learner conversations into these artifacts.
import './environment.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const root=path.resolve(process.env.TTS_DATA_DIR||'.local-inference/tts'),directory=path.join(root,'evaluation');fs.mkdirSync(directory,{recursive:true});
const python=process.env.TTS_PYTHON||path.join(root,'venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
const corpus=[
 ['modulos','En Formación Profesional estudiamos Sistemas Microinformáticos y Redes, Administración de Sistemas Informáticos en Red y Desarrollo de Aplicaciones Web.'],
 ['numeros','La factura asciende a 125,50 euros, con un IVA del 21 por ciento. Conserva el alimento a 4 grados. La fecha es 19 de octubre de 2026.'],
 ['siglas-formula','En SMR y ASIR, comprueba la dirección IP, el servidor DNS y la memoria RAM. En DAM y DAW, revisa SQL y HTTP. Área igual a base por altura.']
];
const samples=[];
for(const [id,text] of corpus){
 const start=Date.now(),chunks=[];
 const child=spawn(python,['scripts/tts/synthesize.py'],{windowsHide:true,stdio:['pipe','pipe','pipe'],env:{...process.env,OMP_NUM_THREADS:'2'}});
 child.stdout.on('data',b=>chunks.push(b));child.stderr.on('data',()=>{});child.stdin.on('error',()=>{});
 const timer=setTimeout(()=>{child.stdin.destroy();child.kill('SIGKILL');},60000);
 child.stdin.write(JSON.stringify({model:path.join(root,'es_ES-davefx-medium.onnx'),text,rate:1})+'\n');
 const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',resolve);});clearTimeout(timer);assert.equal(code,0);
 const bytes=Buffer.concat(chunks);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.readUInt32LE(24),22050);assert.equal(bytes.readUInt16LE(22),1);
 let peak=0,sum=0;for(let offset=44;offset+1<bytes.length;offset+=2){const value=bytes.readInt16LE(offset);peak=Math.max(peak,Math.abs(value));sum+=value*value;}const rms=Math.sqrt(sum/((bytes.length-44)/2));assert.ok(rms>10,'No debe ser silencio');
 const audioSeconds=(bytes.length-44)/44100,elapsedMs=Date.now()-start;fs.writeFileSync(path.join(directory,id+'.wav'),bytes);samples.push({id,text,elapsedMs,audioSeconds,realTimeFactor:elapsedMs/1000/audioSeconds,peak,rms});console.log(id+': '+elapsedMs+' ms para '+audioSeconds.toFixed(2)+' s de audio.');
}
fs.writeFileSync(path.join(directory,'report.json'),JSON.stringify({at:new Date().toISOString(),engine:'piper-tts 1.4.2 CPU / Davefx',listenerCount:0,certifiesQuality:false,certifiesRTX:false,samples},null,2)+'\n');
console.log('Muestras sintéticas privadas preparadas. Falta puntuar inteligibilidad, naturalidad y pronunciación con oyentes.');
