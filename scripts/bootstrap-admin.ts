import { config } from 'dotenv';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
const localConfig = config({ path: '.env.local' });
async function bootstrap() {
    const password = localConfig.parsed?.ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD;
    if (!password || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) throw new Error('Define ADMIN_PASSWORD con entre 12 y 72 bytes.');
    const { db, client } = await import('../db');
    const { users } = await import('../db/schema');
    try {
        const username = 'josefranciscolorenzo';
        const passwordHash = await bcrypt.hash(password, 12);
        await db.transaction(async tx => {
            const existing = await tx.query.users.findFirst({ where: eq(users.username, username) });
            if (existing) {
                await tx.update(users).set({ passwordHash, role: 'ADMIN', approvalStatus: 'APPROVED', updatedAt: new Date() }).where(eq(users.id, existing.id));
            } else {
                await tx.insert(users).values({ username, email: `${username}@users.invalid`, name: 'Jose', role: 'ADMIN', approvalStatus: 'APPROVED', passwordHash });
            }
        });
        console.log('Administrador josefranciscolorenzo configurado.');
    } finally { await client.end(); }
}
bootstrap().catch(error => { console.error(error.message); process.exitCode = 1; });
