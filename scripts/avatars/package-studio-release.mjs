import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const version=JSON.parse(fs.readFileSync('package.json','utf8')).version;
if(!/^0\.1\.\d+$/.test(version))throw Error('Versión no compatible con este empaquetador');
const release=version.replaceAll('.',''),previous=version.replace(/\d+$/,value=>String(Number(value)-1));
const root='.local-inference/studio-'+release,delta=root+'/delta';fs.mkdirSync(delta,{recursive:true});
const files=['lib/avatars/studio-catalogue.ts','lib/avatars/studio-compose.ts','lib/avatars/studio-compose.test.ts','components/assistants/studio-builder.tsx','data/user-guide.json','data/guide-review.json','data/changelog.json','package.json','package-lock.json','docs/CHARACTERSTUDIO_MODULAR.md'];
files.push('scripts/avatars/package-studio-release.mjs');
for(const filename of fs.readdirSync('public/character-studio/mentoria'))files.push('public/character-studio/mentoria/'+filename);
for(const filename of files){const target=delta+'/'+filename;fs.mkdirSync(target.slice(0,target.lastIndexOf('/')),{recursive:true});fs.copyFileSync(filename,target);}
fs.writeFileSync(root+'/Dockerfile.studio-'+release,'FROM mentoria-app:'+previous+'\nWORKDIR /app\nCOPY --chown=node:node delta/ ./\nRUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run version:check && DATABASE_URL=postgresql://build:build@localhost:5432/build npm run build\n');
const result=spawnSync('tar',['-czf','studio-'+release+'.tgz','Dockerfile.studio-'+release,...files.map(filename=>'delta/'+filename)],{cwd:root,stdio:'inherit',windowsHide:true});if(result.status!==0)throw Error('No se pudo empaquetar');console.log(files.length+' archivos explícitos empaquetados sin perfiles ni credenciales.');
