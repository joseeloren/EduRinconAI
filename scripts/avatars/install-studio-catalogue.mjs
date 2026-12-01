import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';

const root='public/character-studio/mentoria';
const packs=[
 {id:'male',url:'https://poly.pizza/bundle/Ultimate-Modular-Men-Pack-ZiH8muWqwQ'},
 {id:'female',url:'https://poly.pizza/bundle/Ultimate-Modular-Women-Pack-aCBDXDdTNN'},
];
const labels={'Casual Character':'Informal','Business Man':'Traje','Hoodie Character':'Sudadera',Worker:'Trabajo','Animated Woman':'Informal',Suit:'Traje',Punk:'Creativo',Adventurer:'Aventura',King:'Realeza',Farmer:'Campo','Beach Character':'Verano',SWAT:'Protección',Astronaut:'Astronauta','Sci Fi Character':'Ciencia ficción',Witch:'Fantasía',Soldier:'Uniforme','Hooded Adventurer':'Aventura con capucha'};
const previous=JSON.parse(await fs.readFile('data/studio-catalogue.json','utf8'));
await fs.mkdir(root,{recursive:true});
const models=[];
for(const pack of packs){
 const response=await fetch(pack.url);if(!response.ok)throw Error('Catálogo inaccesible');
 const html=(await response.text()).replaceAll('\\u002F','/');
 const rows=[...html.matchAll(/\{"id":\d+,"title":"([^"]+)".*?"previewUrl":"([^"]+)".*?"publicID":"([^"]+)".*?"licence":"([^"]+)"/g)];
 for(const [,title,preview,publicId,license] of rows){
  if(!['CC0 1.0','CC-BY 3.0','CC-BY'].includes(license))throw Error('Licencia no revisada: '+license);
  const id=pack.id+'-'+publicId,sourceUrl='https://static.poly.pizza/'+preview.split('/').at(-1).replace(/\.[^.]+$/,'.glb');
  const existing=previous.models.find(model=>model.id===id);
  if(existing&&await fs.access(root+'/'+existing.file).then(()=>true,()=>false)){const bytes=await fs.readFile(root+'/'+existing.file);if(createHash('sha256').update(bytes).digest('hex')!==existing.sha256)throw Error('Original modificado: '+id);if(!await fs.access(root+'/'+existing.poster).then(()=>true,()=>false)){const poster=await fetch(preview);if(!poster.ok)throw Error('Miniatura inaccesible');await fs.writeFile(root+'/'+existing.poster,Buffer.from(await poster.arrayBuffer()));}models.push(existing);continue;}
  const result=await fetch(existing?.sourceUrl??sourceUrl);if(!result.ok)throw Error('Modelo inaccesible: '+id);
  const bytes=Buffer.from(await result.arrayBuffer());
  if(existing&&createHash('sha256').update(bytes).digest('hex')!==existing.sha256)throw Error('La descarga no coincide con el original registrado: '+id);
  if(bytes.length>10*1024*1024||bytes.toString('ascii',0,4)!=='glTF')throw Error('GLB no admitido');
  const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  if(!doc.skins?.length||!['Head','Body','Legs','Feet'].every(part=>doc.meshes.some(mesh=>mesh.name.endsWith('_'+part)||(part==='Legs'&&mesh.name.endsWith('_Pants'))))){console.log('No modular compatible: '+id);continue;}
  await fs.writeFile(root+'/'+id+'.glb',bytes);
  const poster=await fetch(preview);if(!poster.ok)throw Error('Miniatura inaccesible');
  await fs.writeFile(root+'/'+id+'.webp',Buffer.from(await poster.arrayBuffer()));
  models.push(existing??{id,family:pack.id,label:labels[title]+' · '+(pack.id==='male'?'M':'F'),file:id+'.glb',poster:id+'.webp',author:'Quaternius',license,licenseUrl:license==='CC0 1.0'?'https://creativecommons.org/publicdomain/zero/1.0/':'https://creativecommons.org/licenses/by/3.0/',source:'https://poly.pizza/m/'+publicId,sourceUrl,sha256:createHash('sha256').update(bytes).digest('hex')});
 }
}
if(models.filter(model=>model.family==='male').length<4||models.filter(model=>model.family==='female').length<4)throw Error('Catálogo incompleto');
for(const original of previous.models)if(!models.some(model=>model.id===original.id))models.push(original);
await fs.writeFile('data/studio-catalogue.json',JSON.stringify({revision:'mentoria-modular-v3',models},null,2)+'\n');
console.log('Catálogo instalado: '+models.length+' modelos; originales y créditos conservados.');
