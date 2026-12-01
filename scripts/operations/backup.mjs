import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import postgres from 'postgres';

export function safeChild(root, relative) {
    if (typeof relative !== 'string' || !relative || relative.includes('\\') || relative.split('/').some(p => !p || p === '.' || p === '..') || /^[A-Za-z]:/.test(relative)) throw new Error('Ruta de copia inválida.');
    const resolved = path.resolve(root, relative);
    if (!resolved.startsWith(path.resolve(root) + path.sep)) throw new Error('Ruta fuera de la copia.');
    return resolved;
}
export async function digest(file) {
    const hash = createHash('sha256');
    for await (const data of createReadStream(file)) hash.update(data);
    return hash.digest('hex');
}
export function localDatabase(url) {
    const db = new URL(url);
    if (!['postgres:', 'postgresql:'].includes(db.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(db.hostname)) throw new Error('Las herramientas de copia solo admiten PostgreSQL local.');
    if (!/^\/[A-Za-z0-9_]+$/.test(db.pathname)) throw new Error('Nombre de base de datos inválido.');
    return db;
}
export async function pgTool(tool, args, { url, driver = 'docker', input, output, container = 'edurinconai-postgres' }) {
    const db = localDatabase(url);
    if (!['pg_dump','pg_restore'].includes(tool) || !['docker','native'].includes(driver) || !/^[A-Za-z0-9_-]+$/.test(container)) throw new Error('Herramienta de copia inválida.');
    const env = { ...process.env, PGPASSWORD: decodeURIComponent(db.password) };
    const connection = ['--host', driver === 'docker' ? '127.0.0.1' : db.hostname.replace(/[\[\]]/g,''), '--port', driver === 'docker' ? '5432' : (db.port || '5432'), '--username', decodeURIComponent(db.username), '--dbname', db.pathname.slice(1)];
    if (driver === 'docker' && (db.port || '5432') !== '5432') throw new Error('El driver Docker requiere el puerto local 5432.');
    const command = driver === 'docker' ? 'docker' : tool;
    const commandArgs = driver === 'docker' ? ['exec', ...(input ? ['-i'] : []), '--env','PGPASSWORD',container,tool,...connection,...args] : [...connection,...args];
    const child = spawn(command, commandArgs, {env, windowsHide:true, stdio:['pipe','pipe','pipe']});
    let stderr = '';
    child.stderr.on('data', data => { stderr = (stderr + data.toString()).slice(-2000); });
    const completed = new Promise((resolve,reject) => {
        child.once('error', () => reject(new Error('No se pudo iniciar la herramienta PostgreSQL.')));
        child.once('exit', code => code === 0 ? resolve() : reject(new Error('La herramienta PostgreSQL falló; comprueba versión, conexión y permisos.')));
    });
    // Consume both streams and child completion, including failures, to avoid abandoned pipes.
    const jobs = [completed];
    if (input) jobs.push(pipeline(createReadStream(input), child.stdin)); else child.stdin.end();
    if (output) jobs.push(pipeline(child.stdout, createWriteStream(output, {flags:'wx',mode:0o600}))); else child.stdout.resume();
    const timeout = setTimeout(() => child.kill(), 300000);
    try { await Promise.all(jobs); } finally { clearTimeout(timeout); if (child.exitCode === null) child.kill(); }
}
async function assetFiles(root, prefix = '') {
    let entries;
    try { entries = await fs.readdir(root, {withFileTypes:true}); } catch(error) { if (error.code === 'ENOENT') return []; throw error; }
    const result=[];
    for (const entry of entries) {
        if (entry.isSymbolicLink()) throw new Error('No se admiten enlaces simbólicos en las copias.');
        const relative=prefix+entry.name;
        if (entry.isDirectory()) result.push(...await assetFiles(path.join(root,entry.name),relative+'/'));
        else if (entry.isFile()) result.push(relative);
    }
    return result.sort();
}
async function snapshotTables(sql) {
    const tables=await sql`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename`;
    const counts={};
    for (const {tablename} of tables) { const [row]=await sql`SELECT count(*)::text AS count FROM ${sql('public.'+tablename)}`; counts[tablename]=row.count; }
    return counts;
}
export async function writeStatus(directory, update) {
    await fs.mkdir(directory, {recursive:true,mode:0o700});
    let previous={};
    try { previous=JSON.parse(await fs.readFile(path.join(directory,'status.json'),'utf8')); } catch {}
    const temp=path.join(directory,`status-${randomBytes(8).toString('hex')}.tmp`);
    await fs.writeFile(temp,JSON.stringify({...previous,...update},null,2)+'\n',{mode:0o600});
    await fs.rename(temp,path.join(directory,'status.json'));
}
export async function createBackup({url, directory, assetsDirectory, version, driver='docker', container}) {
    localDatabase(url);
    const id=`backup-${Date.now()}-${randomBytes(6).toString('hex')}`;
    const folder=safeChild(directory,id);
    await fs.mkdir(folder,{recursive:true,mode:0o700});
    const db=postgres(url,{max:1,connect_timeout:5,onnotice:()=>{}});
    const started=Date.now();
    try {
        const tables=await db.begin('isolation level repeatable read read only',async tx => {
            const [row]=await tx`SELECT pg_export_snapshot() AS snapshot`;
            await pgTool('pg_dump',['--format=custom','--no-owner','--no-acl','--snapshot',row.snapshot],{url,driver,container,output:path.join(folder,'database.dump')});
            return snapshotTables(tx);
        });
        const files=[];
        for (const name of await assetFiles(assetsDirectory)) {
            const target=safeChild(folder,'assets/'+name);
            await fs.mkdir(path.dirname(target),{recursive:true,mode:0o700});
            await fs.copyFile(safeChild(assetsDirectory,name),target);
            files.push({path:'assets/'+name,sha256:await digest(target)});
        }
        files.unshift({path:'database.dump',sha256:await digest(path.join(folder,'database.dump'))});
        const manifest={format:1,version,createdAt:new Date().toISOString(),tables,files};
        await fs.writeFile(path.join(folder,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
        await writeStatus(directory,{backup:{at:manifest.createdAt,status:'ok',durationMs:Date.now()-started}});
        return {folder,manifest};
    } catch(error) {
        await writeStatus(directory,{backup:{at:new Date().toISOString(),status:'error',durationMs:Date.now()-started}});
        throw error;
    } finally { await db.end({timeout:2}); }
}
export async function verifyBackup(folder) {
    const manifest=JSON.parse(await fs.readFile(path.join(folder,'manifest.json'),'utf8'));
    if (manifest.format!==1 || !Array.isArray(manifest.files) || !manifest.files.length || !manifest.tables || typeof manifest.tables!=='object' || Array.isArray(manifest.tables)) throw new Error('Manifiesto de copia inválido.');
    const seen=new Set();
    for (const file of manifest.files) {
        if (seen.has(file.path) || (file.path!=='database.dump' && !file.path?.startsWith('assets/')) || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('Archivo de copia inválido.');
        seen.add(file.path);
        const target=safeChild(folder,file.path);
        // Reject symlinks at every level, including parent directories.
        let current=folder;
        for (const part of file.path.split('/')) { current=path.join(current,part); if ((await fs.lstat(current)).isSymbolicLink()) throw new Error('Enlace simbólico en la copia.'); }
        if (await digest(target)!==file.sha256) throw new Error('La integridad de la copia no coincide.');
    }
    if (!seen.has('database.dump') || Object.entries(manifest.tables).some(([key,value]) => !/^[a-z_][a-z0-9_]*$/.test(key) || typeof value!=='string' || !/^\d+$/.test(value))) throw new Error('Inventario de la copia inválido.');
    return manifest;
}
export async function restoreDrill({url,folder,directory,driver='docker',container,verifyRestored}) {
    const source=localDatabase(url);
    const manifest=await verifyBackup(folder);
    const database=`mentor_restore_${Date.now()}_${randomBytes(6).toString('hex')}`;
    const target=new URL(source); target.pathname='/'+database;
    const admin=postgres(source.href,{max:1,connect_timeout:5,onnotice:()=>{}});
    let restored,created=false,assetsCreated=false;
    const started=Date.now();
    const assetsTarget=safeChild(directory,database);
    try {
        await admin.unsafe(`CREATE DATABASE "${database}"`); created=true;
        await pgTool('pg_restore',['--no-owner','--no-acl','--exit-on-error','--single-transaction'],{url:target.href,driver,container,input:path.join(folder,'database.dump')});
        restored=postgres(target.href,{max:1,connect_timeout:5,onnotice:()=>{}});
        const actual=await snapshotTables(restored);
        if (JSON.stringify(actual)!==JSON.stringify(manifest.tables)) throw new Error('Los recuentos de la restauración no coinciden con la copia.');
        const [vector]=await restored`SELECT extversion FROM pg_extension WHERE extname='vector'`;
        if (!vector) throw new Error('La restauración no incluye pgvector.');
        if(verifyRestored)await verifyRestored(restored);
        await fs.mkdir(assetsTarget,{mode:0o700}); assetsCreated=true;
        for (const file of manifest.files.filter(f=>f.path.startsWith('assets/'))) {
            const targetFile=safeChild(assetsTarget,file.path.slice(7));
            await fs.mkdir(path.dirname(targetFile),{recursive:true,mode:0o700});
            await fs.copyFile(safeChild(folder,file.path),targetFile);
            if (await digest(targetFile)!==file.sha256) throw new Error('Un avatar restaurado no coincide.');
        }
        const report={at:new Date().toISOString(),status:'ok',durationMs:Date.now()-started,tables:Object.keys(actual).length,assets:manifest.files.length-1,version:manifest.version};
        await writeStatus(directory,{restore:report});
        return report;
    } catch(error) {
        await writeStatus(directory,{restore:{at:new Date().toISOString(),status:'error',durationMs:Date.now()-started}});
        throw error;
    } finally {
        if(restored)await restored.end({timeout:2});
        // Only this invocation's newly created database and directory can be removed.
        if(created && /^mentor_restore_\d+_[a-f0-9]{12}$/.test(database) && database!==source.pathname.slice(1)) {
            await admin.unsafe('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()',[database]);
            await admin.unsafe(`DROP DATABASE "${database}"`);
        }
        await admin.end({timeout:2});
        const resolved=path.resolve(assetsTarget);
        if(assetsCreated && resolved.startsWith(path.resolve(directory)+path.sep) && path.basename(resolved)===database) await fs.rm(resolved,{recursive:true,force:true});
    }
}
