// Model-only activation of the single hardware tutor. Preview by default.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';
import {verifyBackup} from '../operations/backup.mjs';
const id='00f46ecc-d006-4dd4-bc5a-a3d5ffc8211e';
const model=JSON.parse(fs.readFileSync('data/rtx-large-models.json','utf8')).find(m=>m.id==='mentoria-rtx-qwen35-35b-a3b-q4km');
const apply=process.argv.includes('--apply'),backup=process.argv.find(a=>a.startsWith('--backup='))?.slice(9);
const sql=postgres(process.env.DATABASE_URL,{max:1,onnotice:()=>{}});
let client;
try{
 const [actor]=await sql`SELECT id,role,centre_id FROM users WHERE username='josefranciscolorenzo' AND role='ADMIN' AND approval_status='APPROVED'`;assert.ok(actor);
 const rows=await sql`SELECT a.id,a.latest_version_id,v.config,v.number FROM assistants a JOIN assistant_versions v ON v.id=a.latest_version_id`;assert.equal(rows.length,1);assert.equal(rows[0].id,id);
 const previous=rows[0];assert.equal(previous.config.retrievalPolicy,'socratic-context-v2');assert.equal(previous.config.retrievalMode,'required');assert.equal(previous.config.retrievalSources.length,7);
 const history=await sql`SELECT id,md5(config::text) AS hash FROM assistant_versions WHERE assistant_id=${id} ORDER BY number`;
 const chats=await sql`SELECT id,assistant_version_id FROM chats WHERE assistant_id=${id} ORDER BY id`;
 if(apply){assert.match(backup??'',/^backup-\d+-[a-f0-9]{12}$/);await verifyBackup(path.join(process.env.BACKUP_DIR||'backups',backup));}
 const up=await import('../../lib/assistants/upgrade.ts'),db=await import('../../db/index.ts');client=(db.default??db).client;
 const {upgradeAssistants}=up.default??up;
 const result=await upgradeAssistants({id:actor.id,role:actor.role,centreId:actor.centre_id},{providerId:'llamacpp',modelId:model.id,modelRevision:model.sha256},apply,true);
 if(apply){
  assert.deepEqual(await sql`SELECT id,md5(config::text) AS hash FROM assistant_versions WHERE assistant_id=${id} AND id=ANY(${history.map(r=>r.id)}::uuid[]) ORDER BY number`,history);
  assert.deepEqual(await sql`SELECT id,assistant_version_id FROM chats WHERE assistant_id=${id} ORDER BY id`,chats);
  const [next]=await sql`SELECT v.config,v.number FROM assistants a JOIN assistant_versions v ON v.id=a.latest_version_id WHERE a.id=${id}`;
  assert.deepEqual(next.config,{...previous.config,providerId:'llamacpp',modelId:model.id,modelRevision:model.sha256});
  assert.equal(next.number,previous.number+(result.changed?1:0));
  const report={at:new Date().toISOString(),backup,assistantId:id,number:next.number,modelId:model.id,revision:model.sha256,preservedVersions:history.length,preservedChats:chats.length,sources:next.config.retrievalSources.length,modelOnly:true};
  fs.writeFileSync(path.join(process.env.BACKUP_DIR||'backups','hardware-35b-activation-0157.json'),JSON.stringify(report,null,2),{mode:0o600});
  console.log(JSON.stringify(report));
 }else console.log(JSON.stringify({preview:true,model:model.id,currentVersion:previous.number,...result}));
}finally{await sql.end({timeout:2});await client?.end({timeout:2});}
