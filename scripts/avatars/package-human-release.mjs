import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const version=JSON.parse(fs.readFileSync('package.json','utf8')).version;if(version!=='0.1.71')throw Error('Paquete específico de la entrega de humanos 0.1.71');
const root='.local-inference/human-0171',delta=root+'/delta';fs.mkdirSync(delta,{recursive:true});
const files=['lib/avatars/human-catalogue.ts','lib/avatars/human-compose.ts','lib/avatars/human-compose.test.ts','lib/avatars/body-motion.ts','lib/avatars/validate.ts','lib/avatars/validate.test.ts','components/assistants/human-builder.tsx','components/assistants/character-studio.tsx','components/assistants/avatar-configurator.tsx','components/chat/avatar-canvas.tsx','data/human-assets.json','data/user-guide.json','data/guide-review.json','data/changelog.json','package.json','package-lock.json','docs/HUMANOS_DETALLADOS.md','scripts/avatars/install-human-assets.mjs','scripts/avatars/package-human-release.mjs'];
files.push('scripts/avatars/check-human-catalogue.mjs','scripts/avatars/integration-cases.mjs');
for(const name of fs.readdirSync('public/character-studio/humans'))files.push('public/character-studio/humans/'+name);
for(const file of files){const target=delta+'/'+file;fs.mkdirSync(target.slice(0,target.lastIndexOf('/')),{recursive:true});fs.copyFileSync(file,target);}
fs.writeFileSync(root+'/Dockerfile.human','FROM mentoria-app:0.1.70\nWORKDIR /app\nCOPY --chown=node:node delta/ ./\nRUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run version:check && DATABASE_URL=postgresql://build:build@localhost:5432/build npm run build\n');
const result=spawnSync('tar',['-czf','human-0171.tgz','Dockerfile.human',...files.map(file=>'delta/'+file)],{cwd:root,stdio:'inherit',windowsHide:true});if(result.status!==0)throw Error('No se pudo empaquetar');console.log(files.length+' archivos explícitos, sin perfiles ni credenciales.');
