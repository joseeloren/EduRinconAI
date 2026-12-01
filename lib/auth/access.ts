import { db } from '@/db';
import { assistants, assistantAccess, chats, assistantVersions } from '@/db/schema';
import { and, eq, exists, or, sql, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { canManageResource, type Principal } from './policy';
export { canManageResource, canUseAssistant, canAssignStudent, sameCentre } from './policy';
export type { Principal } from './policy';
export const validId = (id: unknown): id is string => z.string().uuid().safeParse(id).success;
export const assistantSummaryColumns = { id: true, name: true, description: true, avatar: true, isPublic: true, centreId: true, createdById: true, temperature: true, createdAt: true, updatedAt: true } as const;

export function assistantScope(actor: Principal) {
    if (actor.role === 'ADMIN') return undefined;
    if (!actor.centreId) return sql`false`;
    const centre = eq(assistants.centreId, actor.centreId);
    if (actor.role === 'TEACHER') return and(centre, or(eq(assistants.createdById, actor.id), sql`EXISTS (
        SELECT 1 FROM assistant_reviewers ar JOIN users reviewer ON reviewer.id=ar.teacher_id
        WHERE ar.assistant_id=${assistants.id} AND ar.teacher_id=${actor.id}
        AND reviewer.role='TEACHER' AND reviewer.approval_status='APPROVED'
        AND reviewer.centre_id=${assistants.centreId}
    )`));
    const assigned = exists(db.select({ id: assistantAccess.id }).from(assistantAccess).where(and(eq(assistantAccess.assistantId, assistants.id), eq(assistantAccess.userId, actor.id))));
    const publishedConfig=sql`(SELECT pv.config FROM assistant_versions pv WHERE pv.id=${assistants.publishedVersionId} AND pv.assistant_id=${assistants.id})`;
    const publishedCourse=sql`(${publishedConfig}->>'courseId')::uuid`;
    const publishedActivity=sql`(${publishedConfig}->>'activityId')::uuid`;
    const course = or(sql`${publishedCourse} IS NULL`, sql`EXISTS (SELECT 1 FROM users current_student WHERE current_student.id=${actor.id} AND current_student.course_id=${publishedCourse})`);
    const groupAssigned = sql`EXISTS (
        SELECT 1 FROM assistant_group_access ga
        JOIN student_groups g ON g.id=ga.group_id
        JOIN student_group_members gm ON gm.group_id=g.id
        JOIN users student ON student.id=gm.user_id
        JOIN users owner ON owner.id=${assistants.createdById}
        JOIN courses group_course ON group_course.id=g.course_id AND group_course.centre_id=g.centre_id
        JOIN academic_periods group_period ON group_period.id=g.period_id AND group_period.centre_id=g.centre_id
        WHERE ga.assistant_id=${assistants.id} AND gm.user_id=${actor.id}
        AND g.is_active=true AND g.centre_id=${assistants.centreId}
        AND student.centre_id=g.centre_id AND student.course_id=g.course_id
        AND student.role='STUDENT' AND student.approval_status='APPROVED'
        AND owner.approval_status='APPROVED'
        AND ((owner.role='ADMIN' AND owner.username='josefranciscolorenzo') OR
          (owner.centre_id=g.centre_id AND owner.role='TEACHER' AND (g.created_by_id=owner.id OR EXISTS (SELECT 1 FROM teacher_group_access gt WHERE gt.group_id=g.id AND gt.teacher_id=owner.id))))
        AND (${publishedCourse} IS NULL OR ${publishedCourse}=g.course_id)
        AND (${publishedActivity} IS NULL OR EXISTS (SELECT 1 FROM academic_activities activity WHERE activity.id=${publishedActivity} AND activity.period_id=g.period_id))
    )`;
    return and(centre,eq(assistants.isEnabled,true),sql`${assistants.publishedVersionId} IS NOT NULL`,course,or(sql`(${publishedConfig}->>'isPublic')::boolean=true`,assigned,groupAssigned));
}
export async function accessibleAssistant(actor: Principal, id: unknown, mode: 'use' | 'manage' | 'edit' = 'use', store: Pick<typeof db, 'query'> = db) {
    if (!validId(id)) return null;
    if (mode === 'edit' && !['ADMIN', 'TEACHER'].includes(actor.role)) return null;
    const assistant = await store.query.assistants.findFirst({ where: eq(assistants.id, id) });
    if (!assistant) return null;
    if (mode === 'manage') return canManageResource(actor, { ownerId: assistant.createdById, centreId: assistant.centreId }) ? assistant : null;
    // Use exactly the same scope for detail, chat, quiz, lists and histories.
    const row=await store.query.assistants.findFirst({ where: and(eq(assistants.id,id),assistantScope(actor)) });
    if(!row)return null;
    if(actor.role!=='STUDENT')return row;
    const version=row.publishedVersionId?await db.query.assistantVersions.findFirst({where:and(eq(assistantVersions.id,row.publishedVersionId),eq(assistantVersions.assistantId,row.id))}):null;
    return version?publishedView(row,version.config):null;
}
export async function ownedChat(actor: Principal, id: unknown, assistantId?: string, store: typeof db = db) {
    if (!validId(id)) return null;
    const chat = await db.query.chats.findFirst({ where: and(eq(chats.id, id), eq(chats.userId, actor.id), assistantId ? eq(chats.assistantId, assistantId) : undefined) });
    if (!chat || !await accessibleAssistant(actor, chat.assistantId)) return null;
    if(actor.role==='STUDENT'&&!await db.query.chats.findFirst({where:and(eq(chats.id,chat.id),chatVersionScope(actor))}))return null;
    return chat;
}

export function chatScope(actor: Principal) {
    return and(eq(chats.userId, actor.id),chatVersionScope(actor), exists(db.select({ id: assistants.id }).from(assistants).where(and(eq(assistants.id, chats.assistantId), assistantScope(actor)))));
}

function chatVersionScope(actor:Principal){
 if(actor.role!=='STUDENT')return undefined;
 return sql`(${chats.assistantVersionId} IS NULL OR EXISTS(SELECT 1 FROM assistant_versions cv JOIN users student ON student.id=${actor.id} WHERE cv.id=${chats.assistantVersionId} AND cv.assistant_id=${chats.assistantId} AND cv.config->>'centreId'=student.centre_id::text AND (cv.config->>'courseId' IS NULL OR cv.config->>'courseId'=student.course_id::text) AND EXISTS(SELECT 1 FROM assistant_reviews cr WHERE cr.version_id=cv.id AND cr.action='PUBLISH')))`;
}
function publishedView(row:typeof assistants.$inferSelect,config:typeof assistantVersions.$inferSelect['config']){
 return {...row,name:config.name,description:config.description,systemPrompt:config.systemPrompt,centreId:config.centreId,courseId:config.courseId,activityId:config.activityId,isPublic:config.isPublic?1:0,temperature:Math.round(config.temperature*100),avatar:config.avatar};
}
export async function listAccessibleAssistants(actor:Principal){
 const rows=await db.query.assistants.findMany({where:assistantScope(actor)});
 if(actor.role!=='STUDENT')return rows.map(row=>({id:row.id,name:row.name,description:row.description,avatar:row.avatar,isPublic:row.isPublic,centreId:row.centreId,courseId:row.courseId,createdById:row.createdById,temperature:row.temperature,createdAt:row.createdAt,updatedAt:row.updatedAt}));
 const ids=rows.map(row=>row.publishedVersionId).filter((id):id is string=>Boolean(id));
 const versions=ids.length?await db.query.assistantVersions.findMany({where:inArray(assistantVersions.id,ids)}):[];
 return rows.flatMap(row=>{const version=versions.find(v=>v.id===row.publishedVersionId&&v.assistantId===row.id);if(!version)return [];const view=publishedView(row,version.config);return [{id:view.id,name:view.name,description:view.description,avatar:view.avatar,isPublic:view.isPublic,centreId:view.centreId,courseId:view.courseId,createdById:view.createdById,temperature:view.temperature,createdAt:view.createdAt,updatedAt:view.updatedAt}];});
}
