import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'dotenv';
import { verifyBackup } from '../operations/backup.mjs';
const local=parse(fs.readFileSync('.env.local','utf8'));for(const [key,value] of Object.entries(local))if(process.env[key]===undefined)process.env[key]=value;
const apply=process.argv.includes('--apply');
if(apply){const id=process.argv.find(a=>a.startsWith('--backup='))?.slice(9);if(!/^backup-\d+-[a-f0-9]{12}$/.test(id??''))throw Error('Indica --backup= seguido de una copia privada creada antes de actualizar.');await verifyBackup(path.join(process.env.BACKUP_DIR||'backups',id));}
const module=await import('../../lib/assistants/upgrade.ts');const {upgradeAssistants}=module.default??module;
const dbModule=await import('../../db/index.ts');const {db,client}=dbModule.default??dbModule;
try{
 const actor=await db.query.users.findFirst({where:(u,{eq})=>eq(u.username,'josefranciscolorenzo')});if(!actor)throw Error('Administrador no disponible');
 const manifest=JSON.parse(fs.readFileSync('.local-inference/manifest.json','utf8'));
 const result=await upgradeAssistants({id:actor.id,role:actor.role,centreId:actor.centreId},{providerId:'llamacpp',modelId:manifest.chat.modelId,modelRevision:manifest.chat.sha256},apply,process.argv.includes('--model-only'));
 const report={at:new Date().toISOString(),...result};
 fs.writeFileSync('.local-inference/assistant-upgrade-'+(apply?'applied':'preview')+'.json',JSON.stringify(report,null,2));
 console.log((apply?'Aplicada':'Vista previa')+': '+result.changed+' asistentes requieren actualización; '+result.unchanged+' ya coinciden.');
 for(const item of result.assistants)console.log(JSON.stringify(item));
}finally{await client.end({timeout:2});}
