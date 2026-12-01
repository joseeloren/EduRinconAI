import fs from 'node:fs';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import composition from '../../lib/avatars/human-compose.ts';
import catalogue from '../../lib/avatars/human-catalogue.ts';
import compact from '../../lib/avatars/compact.ts';
import validation from '../../lib/avatars/validate.ts';
import studio from '../../lib/avatars/studio-compose.ts';
const {composeHuman}=composition,{humanFiles,initialHumanRecipe}=catalogue,{compactAvatar}=compact,{validateAvatar}=validation,{disposeStudioAvatar}=studio;
globalThis.FileReader=class {readAsArrayBuffer(blob){blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}};
const models=new Map(),joints=JSON.parse(fs.readFileSync('public/character-studio/humans/base_body.joints.json','utf8'));
const root='.local-inference/human-0171/generated';fs.mkdirSync(root,{recursive:true});
for(const sex of ['male','female']){const recipe={...initialHumanRecipe(),sex,hair:sex==='male'?'short02':'bob02',bottom:sex==='male'?'jeans':'skirt',outerwear:sex==='male'?'jacket':'trenchcoat',glasses:true,glassesStyle:sex==='male'?'square':'round',earrings:true,headphones:true};for(const file of humanFiles(recipe)){if(models.has(file))continue;const bytes=fs.readFileSync('public/character-studio/humans/'+file),loader=new GLTFLoader();loader.register(()=>({name:'GEOMETRY_TEST_ONLY',loadTexture:()=>Promise.resolve(null)}));models.set(file,await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),''));}const human=composeHuman(models,joints,recipe),buffer=await new GLTFExporter().parseAsync(human,{binary:true}),bytes=Buffer.from(compactAvatar(new Uint8Array(buffer))),checked=await validateAvatar(bytes,'human.glb');fs.writeFileSync(root+'/'+sex+'.glb',bytes);console.log(sex+': geometría humana con accesorios validada, '+checked.metadata.triangles+' triángulos, '+bytes.length+' bytes, sin texturas en esta muestra Node.');disposeStudioAvatar(human);}
