import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { validId, type Principal } from '@/lib/auth/access';
import { assessmentSets, comparison, isAssessmentSet, scoreAnswers, type Participant, type Phase } from './instruments';

function scope(actor: Principal) {
    return sql`u.role=${actor.role} AND u.approval_status='APPROVED' AND g.is_active AND (
        u.role='ADMIN' OR (u.centre_id=g.centre_id AND (
            (u.role='TEACHER' AND (g.created_by_id=u.id OR EXISTS (
                SELECT 1 FROM teacher_group_access t WHERE t.group_id=g.id AND t.teacher_id=u.id
            ))) OR (u.role='STUDENT' AND u.course_id=g.course_id AND EXISTS (
                SELECT 1 FROM student_group_members m WHERE m.group_id=g.id AND m.user_id=u.id
            ))
        ))
    )`;
}

type Assessment = {
    id: string;
    group_id: string;
    group_name: string;
    topic: string;
    revision: number;
    post_open: boolean;
    post_closed: boolean;
    student_pre_count: number | null;
    student_pre_average: number | null;
    student_post_count: number | null;
    pre_done: boolean;
    post_done: boolean;
};

export async function classroomAssessments(actor: Principal) {
    return db.execute<Assessment>(sql`
        SELECT a.id, a.group_id, g.name group_name, a.topic, a.revision, a.post_open, a.post_closed,
            baseline.total AS student_pre_count, baseline.average AS student_pre_average,
            CASE WHEN u.role<>'STUDENT' THEN (SELECT count(*)::int FROM classroom_assessment_responses r
                WHERE r.assessment_id=a.id AND r.participant_role='STUDENT' AND r.phase='post') END student_post_count,
            EXISTS (SELECT 1 FROM classroom_assessment_responses r
                WHERE r.assessment_id=a.id AND r.user_id=u.id AND r.phase='pre' AND r.participant_role=u.role::text) pre_done,
            EXISTS (SELECT 1 FROM classroom_assessment_responses r
                WHERE r.assessment_id=a.id AND r.user_id=u.id AND r.phase='post' AND r.participant_role=u.role::text) post_done
        FROM classroom_assessments a JOIN student_groups g ON g.id=a.group_id
        JOIN users u ON u.id=${actor.id}
        LEFT JOIN LATERAL (
            SELECT count(*)::int AS total,
                CASE WHEN count(r.score)>=5 THEN avg(r.score)::float END AS average
            FROM classroom_assessment_responses r
            WHERE u.role<>'STUDENT' AND r.assessment_id=a.id AND r.participant_role='STUDENT' AND r.phase='pre'
        ) baseline ON u.role<>'STUDENT'
        WHERE ${scope(actor)} ORDER BY g.name,a.topic,a.revision
    `);
}

export async function assessmentGroups(actor: Principal) {
    if (actor.role !== 'ADMIN') return [];
    return db.execute<{id: string; name: string; course_name: string; centre_name: string; period_name: string}>(sql`
        SELECT g.id,g.name,c.name course_name,ce.name centre_name,p.name period_name
        FROM student_groups g JOIN courses c ON c.id=g.course_id
        JOIN centres ce ON ce.id=g.centre_id JOIN academic_periods p ON p.id=g.period_id
        JOIN users u ON u.id=${actor.id}
        WHERE ${scope(actor)} ORDER BY ce.name,c.name,g.name,p.name
    `);
}

export async function activateAssessments(actor: Principal, groupId: unknown, set: unknown = 'express') {
    if (actor.role !== 'ADMIN' || !validId(groupId)) throw new Error('Selecciona un grupo válido desde administración.');
    if (!isAssessmentSet(set)) throw new Error('Selecciona un conjunto de pruebas válido.');
    const groups = await assessmentGroups(actor);
    if (!groups.some(g => g.id === groupId)) throw new Error('Grupo no disponible.');
    await db.execute(sql`
        INSERT INTO classroom_assessments (group_id,topic)
        SELECT ${groupId}::uuid,topic FROM unnest(ARRAY[${sql.join(assessmentSets[set].topics.map(topic => sql`${topic}`), sql`,`)}]::text[]) AS items(topic)
        ON CONFLICT (group_id,topic,revision) DO NOTHING
    `);
}

export async function openPost(actor: Principal, id: unknown) {
    if (actor.role === 'STUDENT' || !validId(id)) throw new Error('Evaluación no disponible.');
    const result = await db.execute(sql`
        UPDATE classroom_assessments a SET post_open=true
        FROM student_groups g, users u
        WHERE a.id=${id} AND g.id=a.group_id AND u.id=${actor.id} AND ${scope(actor)}
        RETURNING a.id
    `);
    if (!result.length) throw new Error('Evaluación no disponible.');
}

export async function closePost(actor: Principal, id: unknown) {
    if (actor.role === 'STUDENT' || !validId(id)) throw new Error('Evaluación no disponible.');
    const result = await db.execute(sql`
        UPDATE classroom_assessments a SET post_closed=true
        FROM student_groups g, users u
        WHERE a.id=${id} AND a.post_open AND g.id=a.group_id AND u.id=${actor.id} AND ${scope(actor)}
        RETURNING a.id
    `);
    if (!result.length) throw new Error('Evaluación no disponible.');
}

export async function submitAssessment(
    actor: Principal, id: unknown, phase: unknown, answers: unknown[], compare: unknown, comment: unknown,
) {
    if (!validId(id) || (phase !== 'pre' && phase !== 'post') || (actor.role !== 'TEACHER' && actor.role !== 'STUDENT')) {
        throw new Error('Evaluación no disponible.');
    }
    if (typeof comment !== 'string' || comment.length > 2000 || comment.includes('\0')) throw new Error('El comentario admite hasta 2000 caracteres.');
    if (phase === 'post' && !comparison.some(([value]) => value === compare)) throw new Error('Elige una opción de comparación.');
    return db.transaction(async tx => {
        const [assessment] = await tx.execute<Pick<Assessment, 'id' | 'topic' | 'revision' | 'post_open' | 'post_closed'>>(sql`
            SELECT a.id,a.topic,a.revision,a.post_open,a.post_closed
            FROM classroom_assessments a JOIN student_groups g ON g.id=a.group_id
            JOIN users u ON u.id=${actor.id}
            WHERE a.id=${id} AND ${scope(actor)} FOR UPDATE OF a
        `);
        if (!assessment) throw new Error('Evaluación no disponible.');
        if (assessment.post_closed || (phase === 'post') !== assessment.post_open) throw new Error('Esa fase no está abierta.');
        if (phase === 'post') {
            const [pre] = await tx.execute(sql`
                SELECT 1 FROM classroom_assessment_responses WHERE assessment_id=${id}
                AND user_id=${actor.id} AND participant_role=${actor.role} AND phase='pre'
            `);
            if (!pre) throw new Error('La prueba previa es necesaria para acceder a la posterior.');
        }
        const score = scoreAnswers(assessment.topic, assessment.revision, phase, actor.role as Participant, answers);
        const inserted = await tx.execute(sql`
            INSERT INTO classroom_assessment_responses (assessment_id,user_id,participant_role,phase,answers,score,comparison,comment)
            VALUES (${id},${actor.id},${actor.role},${phase as Phase},${JSON.stringify(answers)}::jsonb,
                ${score},${phase === 'post' ? String(compare) : null},${comment.trim()})
            ON CONFLICT DO NOTHING RETURNING assessment_id
        `);
        if (!inserted.length) throw new Error('Ya has enviado una respuesta para esta fase.');
    });
}

export async function assessmentResults(actor: Principal) {
    if (actor.role === 'STUDENT') return [];
    return db.execute<{id: string; pairs: number; gain: number | null; comparison: Record<string, number>; comments: string[]; teacher_responses: {phase: Phase; observation: number; comparison: string | null}[]}>(sql`
        SELECT a.id, paired.pairs, paired.gain, feedback.comparison,
          remarks.comments, faculty.teacher_responses
        FROM classroom_assessments a JOIN student_groups g ON g.id=a.group_id JOIN users u ON u.id=${actor.id}
        CROSS JOIN LATERAL (
            SELECT count(*)::int pairs, CASE WHEN count(*)>=5 THEN avg(post.score-pre.score)::float END gain
            FROM classroom_assessment_responses pre JOIN classroom_assessment_responses post
                ON pre.assessment_id=post.assessment_id AND pre.user_id=post.user_id
            WHERE pre.assessment_id=a.id AND pre.phase='pre' AND post.phase='post'
            AND pre.participant_role='STUDENT' AND post.participant_role='STUDENT'
        ) paired
        CROSS JOIN LATERAL (
            SELECT COALESCE(jsonb_object_agg(comparison,total), '{}'::jsonb) comparison FROM (
                SELECT comparison,count(*)::int total FROM classroom_assessment_responses
                WHERE assessment_id=a.id AND participant_role='STUDENT' AND phase='post'
                GROUP BY comparison HAVING count(*)>=5
            ) totals
        ) feedback
        CROSS JOIN LATERAL (
            SELECT COALESCE(array_agg(r.comment ORDER BY r.submitted_at), ARRAY[]::text[]) comments
            FROM classroom_assessment_responses r
            WHERE u.role='ADMIN' AND r.assessment_id=a.id AND r.comment<>''
        ) remarks
        CROSS JOIN LATERAL (
            SELECT COALESCE(jsonb_agg(jsonb_build_object('phase',r.phase,
                'observation',(r.answers->>0)::int,'comparison',r.comparison)), '[]'::jsonb) teacher_responses
            FROM classroom_assessment_responses r
            WHERE u.role='ADMIN' AND r.assessment_id=a.id AND r.participant_role='TEACHER'
        ) faculty
        WHERE a.post_closed AND ${scope(actor)}
    `);
}
