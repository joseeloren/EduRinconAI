import { config } from 'dotenv';
import { readFile } from 'node:fs/promises';
config({ path: '.env.local' });
async function migrate() {
    const { client } = await import('./index');
    try {
        const migration = await readFile(new URL('./migrations/0001_registration.sql', import.meta.url), 'utf8');
        await client.begin(async tx => { await tx.unsafe(migration.replace(/^\uFEFF/, '')); });
        console.log('Migración de registro y aprobación completada.');
    } finally { await client.end(); }
}
migrate().catch(() => { console.error('Error al migrar. Comprueba la conexión y los permisos de la base de datos.'); process.exitCode = 1; });
