import './environment.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=path.resolve(process.env.TTS_DATA_DIR||'.local-inference/tts');
const python=path.join(root,'venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
fs.mkdirSync(root,{recursive:true});
const run=(bin,args)=>{const result=spawnSync(bin,args,{stdio:'inherit',windowsHide:true});if(result.status!==0)throw Error('No se pudo preparar Piper');};
if(!fs.existsSync(python))run(process.env.TTS_SETUP_PYTHON||(process.platform==='win32'?'python':'python3'),['-m','venv',path.join(root,'venv')]);
run(python,['-m','pip','install','-r','scripts/tts/requirements.txt']);
const revision='c10ece1aade47bb51c153c893d14e5bf8e5b7117';
const base=`https://huggingface.co/rhasspy/piper-voices/resolve/${revision}/es/es_ES/davefx/medium/`;
const files={};
const expected={'es_ES-davefx-medium.onnx':'6658b03b1a6c316ee4c265a9896abc1393353c2d9e1bca7d66c2c442e222a917','es_ES-davefx-medium.onnx.json':'0e0dda87c732f6f38771ff274a6380d9252f327dca77aa2963d5fbdf9ec54842','MODEL_CARD':'420703b5d8ea239b729f13d83f31eea9bae5fcb89447de23ebc94aa8a4768f95'};
for(const name of ['es_ES-davefx-medium.onnx','es_ES-davefx-medium.onnx.json','MODEL_CARD']){
 const saved=path.join(root,name);if(fs.existsSync(saved)){const digest=createHash('sha256').update(fs.readFileSync(saved)).digest('hex');if(digest===expected[name]){files[name]=digest;continue;}}
 const response=await fetch(base+name,{signal:AbortSignal.timeout(180000)});if(!response.ok)throw Error('No se pudo descargar la voz');
 const data=Buffer.from(await response.arrayBuffer());files[name]=createHash('sha256').update(data).digest('hex');if(files[name]!==expected[name])throw Error('Huella de voz incorrecta: '+name);fs.writeFileSync(path.join(root,name),data);
}
const license=await fetch('https://raw.githubusercontent.com/OHF-Voice/piper1-gpl/v1.4.2/COPYING');if(!license.ok)throw Error('Falta licencia de Piper');fs.writeFileSync(path.join(root,'LICENSE.piper'),await license.text());
const voiceReadme=await fetch(`https://huggingface.co/rhasspy/piper-voices/resolve/${revision}/README.md`);if(!voiceReadme.ok)throw Error('Faltan condiciones del catálogo de voces');fs.writeFileSync(path.join(root,'README.voices.md'),await voiceReadme.text());
fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify({engine:'piper-tts',version:'1.4.2',voice:'es_ES-davefx-medium',revision,files,license:'Piper GPL-3.0; catálogo declara MIT; ficha de davefx declara dataset CC0. Conservar ambas fichas, no extrapolar a otras voces.'},null,2)+'\n');
console.log('Piper CPU y voz española preparados; no se descarga nada durante la lectura.');

await import('./install-voices.mjs');
