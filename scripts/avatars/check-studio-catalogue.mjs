import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import composition from '../../lib/avatars/studio-compose.ts';
import catalogue from '../../lib/avatars/studio-catalogue.ts';
import validation from '../../lib/avatars/validate.ts';
import compact from '../../lib/avatars/compact.ts';
const {composeStudioAvatar,disposeStudioAvatar}=composition,{studioModels,initialStudioRecipe}=catalogue,{validateAvatar}=validation,{compactAvatar}=compact;
class BlobReader {readAsArrayBuffer(blob){blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}}
globalThis.FileReader=BlobReader;
const models=new Map();
for(const entry of studioModels){const bytes=fs.readFileSync('public/character-studio/mentoria/'+entry.file);if(createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('Huella no coincidente');models.set(entry.id,await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),''));}
fs.mkdirSync('.local-inference/studio-0167/generated',{recursive:true});
for(const family of ['male','female']){const entries=studioModels.filter(entry=>entry.family===family),recipe={...initialStudioRecipe(family),head:entries[0].id,body:entries[1].id,legs:entries[2].id,feet:entries[3].id,glasses:true,glassesStyle:'square',earrings:true,headphones:true};const root=composeStudioAvatar(models,recipe),buffer=await new GLTFExporter().parseAsync(root,{binary:true}),bytes=Buffer.from(compactAvatar(new Uint8Array(buffer)));const checked=await validateAvatar(bytes,'modular.glb');fs.writeFileSync('.local-inference/studio-0167/generated/'+family+'.glb',bytes);disposeStudioAvatar(root);console.log(family+': GLB combinado validado; '+checked.metadata.triangles+' triángulos; '+bytes.length+' bytes.');}
