import fs from 'node:fs';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';

// Two explicit guards prevent accidental use against the production database.
const url = new URL(process.env.DATABASE_URL);
if (process.env.MENTORIA_ENVIRONMENT !== 'development' || url.pathname !== '/mentoria_development') {
    throw Error('Este inicializador solo admite la base mentoria_development del laboratorio.');
}
const {accounts} = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const db = postgres(url.href, {max: 1});
try {
    await db.begin(async tx => {
        if ((await tx`SELECT id FROM users LIMIT 1`).length) throw Error('La base ya contiene usuarios; no se sobrescriben.');
        const [centre] = await tx`INSERT INTO centres(name) VALUES('Centro ficticio · Laboratorio de sistemas') RETURNING id`;
        const [course] = await tx`INSERT INTO courses(centre_id,name) VALUES(${centre.id},'Curso ficticio de pruebas') RETURNING id`;
        for (const [username, role] of [['josefranciscolorenzo', 'ADMIN'], ['sistemas_docente', 'TEACHER'], ['sistemas_alumna', 'STUDENT']]) {
            if (typeof accounts[username] !== 'string' || accounts[username].length < 12) throw Error('Faltan credenciales privadas del laboratorio.');
            await tx`INSERT INTO users(username,email,name,role,password_hash,approval_status,centre_id,course_id,analytics_excluded) VALUES(${username},${username+'@synthetic.invalid'},${username},${role},${await bcrypt.hash(accounts[username],12)},'APPROVED',${centre.id},${course.id},true)`;
        }
    });
    console.log('Tres cuentas ficticias creadas; ninguna contraseña se muestra en el registro.');
} finally { await db.end(); }
