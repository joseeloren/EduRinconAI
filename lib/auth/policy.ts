import type { UserRole } from './roles';

export type Principal = { id: string; role: UserRole; centreId?: string | null };
export type ScopedResource = { ownerId: string; centreId: string | null };
export type ScopedAssistant = { createdById: string; centreId: string | null; isPublic: number; courseId?: string | null };
export const sameCentre = (a?: string | null, b?: string | null): boolean => Boolean(a && b && a === b);
export function canManageResource(actor: Principal, resource: ScopedResource): boolean {
    return actor.role === 'ADMIN' || (actor.role === 'TEACHER' && actor.id === resource.ownerId && sameCentre(actor.centreId, resource.centreId));
}
export function canUseAssistant(actor: Principal, assistant: ScopedAssistant, assigned = false): boolean {
    if (actor.role === 'ADMIN') return true;
    if (!sameCentre(actor.centreId, assistant.centreId)) return false;
    if (actor.role === 'TEACHER') return actor.id === assistant.createdById;
    return actor.role === 'STUDENT' && (assistant.isPublic === 1 || assigned);
}
export function isEligibleAssistantStudent(assistant: ScopedAssistant, student: { role: string; approvalStatus: string; centreId: string | null; courseId?: string | null }): boolean {
    return student.role === 'STUDENT' && student.approvalStatus === 'APPROVED' && sameCentre(assistant.centreId, student.centreId) && (!assistant.courseId || assistant.courseId === student.courseId);
}

export function canAssignStudent(actor: Principal, assistant: ScopedAssistant, student: Parameters<typeof isEligibleAssistantStudent>[1]): boolean {
    return canManageResource(actor, { ownerId: assistant.createdById, centreId: assistant.centreId }) && isEligibleAssistantStudent(assistant, student);
}
