import { sql, type SQL } from 'drizzle-orm';

// The document author is joined as u by ingestion, publication and retrieval.
export function authorizedDocumentAuthor(assistantId: SQL, ownerId: SQL, centreId: SQL) {
    return sql`u.approval_status='APPROVED' AND (
        u.role='ADMIN' OR (u.role='TEACHER' AND u.centre_id=${centreId} AND (
            u.id=${ownerId} OR EXISTS (
                SELECT 1 FROM assistant_reviewers reviewer
                WHERE reviewer.assistant_id=${assistantId} AND reviewer.teacher_id=u.id
            )
        ))
    )`;
}
