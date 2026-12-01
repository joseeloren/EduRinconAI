// One-shot, anonymous public HTTPS verification. Never prints headers, cookies or response bodies.
import assert from 'node:assert/strict';
import https from 'node:https';
import {lookup} from 'node:dns/promises';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='https://mentoriafp.ieselrincon.es',report={at:new Date().toISOString(),origin,dns:await lookup(new URL(origin).hostname,{all:true}),checks:[],redirects:[]};
function request(url){return new Promise((resolve,reject)=>{
 const req=https.get(url,{family:4,timeout:15000},res=>{
  const cert=res.socket.getPeerCertificate();let body='';
  res.setEncoding('utf8');res.on('data',chunk=>{body+=chunk;if(body.length>2000000)req.destroy(new Error('Unexpected large response'));});
  res.on('end',()=>resolve({status:res.statusCode,location:res.headers.location,body,certificate:{subject:cert.subject?.CN,issuer:cert.issuer?.CN,validTo:cert.valid_to},tlsVerified:res.socket?.authorized!==false}));
 });req.on('timeout',()=>req.destroy(new Error('Public HTTPS timeout')));req.on('error',reject);
});}
async function login(start,expected){
 let url=new URL(start,origin);
 for(let n=0;n<6;n++){
  assert.equal(url.origin,origin,'Redirect outside the public HTTPS origin');const r=await request(url);
  assert.ok(Date.parse(r.certificate.validTo)>Date.now(),'Expired certificate');report.certificate=r.certificate;
  report.redirects.push({path:url.pathname,status:r.status});
  if([301,302,303,307,308].includes(r.status)){assert.ok(r.location);url=new URL(r.location,url);continue;}
  assert.equal(r.status,200);assert.equal(url.pathname,expected);assert.match(r.body,/MentorIA-FP/);report.checks.push(start+' opens '+expected+' over verified HTTPS');return;
 }
 throw Error('Too many public redirects');
}
await login('/','/es/login');await login('/en','/en/login');
for(const route of ['/api/guide','/api/admin/inference']){assert.equal((await request(new URL(route,origin))).status,401);report.checks.push(route+' rejects anonymous access');}
const directory=path.resolve(process.env.BACKUP_DIR||'backups');
for(const folder of ['public','.next','out']){const p=path.resolve(folder);assert.ok(directory!==p&&!directory.startsWith(p+path.sep),'Report directory must be private');}
await fs.mkdir(directory,{recursive:true,mode:0o700});const file=path.join(directory,'public-access-'+Date.now()+'.json');await fs.writeFile(file,JSON.stringify({...report,complete:true},null,2),{mode:0o600});
for(const check of report.checks)console.log('OK '+check);console.log('Certificate valid to '+report.certificate.validTo);console.log('Private report: '+path.basename(file));
