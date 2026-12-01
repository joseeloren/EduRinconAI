import fs from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'dotenv';
import { createBackup, restoreDrill, safeChild } from './backup.mjs';

try {
    const local=await fs.readFile('.env.local','utf8').then(parse).catch(()=>({}));
    const env={...local,...process.env};
    const config={url:env.DATABASE_URL,driver:env.BACKUP_PG_DRIVER || 'docker',container:env.BACKUP_PG_CONTAINER || 'edurinconai-postgres',directory:path.resolve(env.BACKUP_DIR || 'backups')};
    // Backups contain private data and must never be placed in a publicly served directory.
    for (const publicRoot of ['public','.next','out']) if (config.directory===path.resolve(publicRoot) || config.directory.startsWith(path.resolve(publicRoot)+path.sep)) throw new Error('El directorio de copias debe ser privado.');
    const mode=process.argv[2];
    if(mode==='create') {
        const version=JSON.parse(await fs.readFile('package.json','utf8')).version;
        const result=await createBackup({...config,assetsDirectory:path.resolve('public/models/uploads'),version});
        console.log(`Copia privada creada: ${path.basename(result.folder)}. Conserva el directorio completo y comprueba su restauración.`);
    } else if(mode==='verify') {
        const name=process.argv[3];
        if(!/^backup-\d+-[a-f0-9]{12}$/.test(name || '')) throw new Error('Indica el identificador de una copia creada por backup:create.');
        const report=await restoreDrill({...config,folder:safeChild(config.directory,name)});
        console.log(`Restauración verificada en entorno separado: ${report.tables} tablas y ${report.assets} avatares; ${report.durationMs} ms. La base temporal se ha eliminado.`);
    } else throw new Error('Uso: backup:create o backup:verify -- backup-<fecha>-<id>');
} catch(error) { console.error(error.message); process.exitCode=1; }
