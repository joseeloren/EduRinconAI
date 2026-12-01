import fs from 'node:fs';
import {createHash} from 'node:crypto';
const revision='852e48f316b90a0937234886630e4fb4cdfd1f78';
const base=`https://raw.githubusercontent.com/kblood/CharacterCreator/${revision}/`;
const files=['base_body.glb','base_body.joints.json','asset_licenses.json','clothing.json','hair.json',...['short02','short04','bob01','bob02','long01','ponytail01','braid01','afro01'].map(id=>'hair_'+id+'.glb'),...['tshirt','shirt','hoodie','jeans','shorts','shoes','boots','dress','skirt','jacket','trenchcoat'].map(id=>'clothing_'+id+'.glb')];
const root='public/character-studio/humans';fs.mkdirSync(root,{recursive:true});
const expected=fs.existsSync('data/human-assets.json')?JSON.parse(fs.readFileSync('data/human-assets.json','utf8')):null;
const license=await (await fetch(base+'LICENSE-NOTES.md')).text();
if(!license.includes('CC0'))throw Error('Revisar licencia de recursos');
fs.writeFileSync(root+'/LICENSE-NOTES.md',license);
const manifest={revision,source:'https://github.com/kblood/CharacterCreator',license:'CC0-1.0',files:{}};
for(const file of files){const response=await fetch(base+'output/'+file);if(!response.ok)throw Error('Descarga fallida: '+file);const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>12*1024*1024)throw Error('Recurso excesivo');if(file.endsWith('.glb')){if(bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(8)!==bytes.length)throw Error('GLB inválido');const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));if(/"uri"\s*:/.test(JSON.stringify(doc))||(doc.extensionsUsed??[]).some(name=>name!=='KHR_mesh_quantization'))throw Error('Recurso externo o extensión no admitida');}const sha256=createHash('sha256').update(bytes).digest('hex');if(expected?.revision===revision&&expected.files[file]&&expected.files[file].sha256!==sha256)throw Error('Huella distinta de la revisión instalada: '+file);fs.writeFileSync(root+'/'+file,bytes);manifest.files[file]={bytes:bytes.length,sha256};console.log(file+': '+bytes.length+' bytes');}
const assets=JSON.parse(fs.readFileSync(root+'/asset_licenses.json','utf8'));if(assets.some(asset=>asset.license!=='CC0'))throw Error('Hay recursos con otra licencia: revisar antes de publicar');
fs.writeFileSync('data/human-assets.json',JSON.stringify(manifest,null,2)+'\n');
