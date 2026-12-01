import './environment.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const catalogue=JSON.parse(fs.readFileSync(new URL('../../data/local-voices.json',import.meta.url),'utf8'));
const root=path.resolve(process.env.TTS_DATA_DIR||'.local-inference/tts');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
fs.mkdirSync(root,{recursive:true});
const records=[];
for(const model of catalogue.models){
 for(const [name,expected]of Object.entries(model.files)){
  const target=path.join(root,name==='MODEL_CARD'?model.id+'.MODEL_CARD':name);
  if(fs.existsSync(target)&&sha(fs.readFileSync(target))===expected)continue;
  const response=await fetch('https://huggingface.co/rhasspy/piper-voices/resolve/'+catalogue.revision+'/'+model.folder+'/'+name,{signal:AbortSignal.timeout(240000)});
  if(!response.ok)throw Error('No se pudo descargar '+name);
  const bytes=Buffer.from(await response.arrayBuffer());if(sha(bytes)!==expected)throw Error('Huella incorrecta: '+name);
  fs.writeFileSync(target+'.partial',bytes,{mode:0o600});fs.renameSync(target+'.partial',target);
 }
 records.push({id:model.id,files:model.files,license:model.license,attribution:model.attribution});
 console.log('Voz verificada: '+model.id);
}
fs.writeFileSync(path.join(root,'voices-manifest.json'),JSON.stringify({revision:catalogue.revision,models:records},null,2)+'\n',{mode:0o600});
console.log('Catálogo local instalado: '+catalogue.voices.length+' voces. No se descarga nada al leer.');
