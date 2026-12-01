import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { validId, type Principal } from '@/lib/auth/access';
import { AssistantError } from './manage';

export async function reviewerOptions(actor: Principal, assistantId: string, centreId: string) {
    if (actor.role !== 'ADMIN') throw new AssistantError('Solo administración asigna revisores.', 403);
    return db.execute<{ id: string; name: string; username: string; assigned: boolean }>(sql`
        SELECT u.id, u.name, u.username, ar.teacher_id IS NOT NULL AS assigned
        FROM users u LEFT JOIN assistant_reviewers ar
          ON ar.teacher_id=u.id AND ar.assistant_id=${assistantId}
        WHERE (u.role='TEACHER' AND u.approval_status='APPROVED' AND u.centre_id=${centreId})
           OR ar.teacher_id IS NOT NULL
        ORDER BY u.name, u.username
    `);
}

export async function setAssistantReviewer(actor: Principal, assistantId: string, teacherId: unknown, grant: boolean) {
    if (actor.role !== 'ADMIN') throw new AssistantError('Solo administración asigna revisores.', 403);
    if (!validId(assistantId) || !validId(teacherId)) throw new AssistantError('Selecciona un docente válido.', 400);
    await db.transaction(async tx => {
        const [assistant] = await tx.execute(sql`SELECT centre_id, created_by_id FROM assistants WHERE id=${assistantId} FOR UPDATE`);
        if (!assistant?.centre_id) throw new AssistantError('El asistente debe pertenecer a un centro.', 400);
        if (!grant) {
            await tx.execute(sql`DELETE FROM assistant_reviewers WHERE assistant_id=${assistantId} AND teacher_id=${teacherId}`);
            return;
        }
        if (teacherId === assistant.created_by_id) throw new AssistantError('El propietario ya tiene acceso.', 400);
        const [teacher] = await tx.execute(sql`
            SELECT id FROM users WHERE id=${teacherId} AND role='TEACHER'
            AND approval_status='APPROVED' AND centre_id=${assistant.centre_id} FOR SHARE
        `);
        if (!teacher) throw new AssistantError('Elige un docente aprobado del mismo centro.', 400);
        await tx.execute(sql`
            INSERT INTO assistant_reviewers (assistant_id,teacher_id,granted_by_id)
            VALUES (${assistantId},${teacherId},${actor.id}) ON CONFLICT DO NOTHING
        `);
    });
}
