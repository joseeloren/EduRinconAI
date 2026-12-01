import { config } from 'dotenv';
import { readFile } from 'node:fs/promises';
config({ path: '.env.local' });
async function migrate() {
    const { client } = await import('./index');
    try {
        const sql = await readFile(new URL('./migrations/0002_centre_isolation.sql', import.meta.url), 'utf8');
        await client.begin(async tx => { await tx.unsafe(sql.replace(/^\uFEFF/, '')); });
        console.log('Migración de aislamiento por centro completada.');
    } finally { await client.end(); }
}
migrate().catch(() => { console.error('No se ha podido aplicar la migración de centros.'); process.exitCode = 1; });
