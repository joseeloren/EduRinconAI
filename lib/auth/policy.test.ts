import { describe, expect, it } from 'vitest';
import { canManageResource, canUseAssistant, canAssignStudent, sameCentre, type Principal } from './policy';
const admin: Principal = { id: 'admin', role: 'ADMIN', centreId: null };
const teacherA: Principal = { id: 'teacherA', role: 'TEACHER', centreId: 'A' };
const otherA: Principal = { id: 'otherA', role: 'TEACHER', centreId: 'A' };
const teacherB: Principal = { id: 'teacherB', role: 'TEACHER', centreId: 'B' };
const studentA: Principal = { id: 'studentA', role: 'STUDENT', centreId: 'A' };
const studentB: Principal = { id: 'studentB', role: 'STUDENT', centreId: 'B' };
const assistant = { createdById: teacherA.id, centreId: 'A', isPublic: 0 };
describe('resource isolation', () => {
    it.each([null, undefined, ''])('missing centre %s is never a shared scope', value => {
        expect(sameCentre(value, value)).toBe(false);
        expect(canUseAssistant({ ...studentA, centreId: value }, { ...assistant, centreId: null, isPublic: 1 }, true)).toBe(false);
    });
    it.each([otherA, teacherB, studentA, studentB])('denies management to $id', actor => expect(canManageResource(actor, { ownerId: teacherA.id, centreId: 'A' })).toBe(false));
    it('allows only the owner teacher in the same centre', () => {
        expect(canManageResource(teacherA, { ownerId: teacherA.id, centreId: 'A' })).toBe(true);
        expect(canManageResource({ ...teacherA, centreId: 'B' }, { ownerId: teacherA.id, centreId: 'A' })).toBe(false);
    });
    it('reserves unclassified resources to the administrator', () => {
        expect(canManageResource(teacherA, { ownerId: teacherA.id, centreId: null })).toBe(false);
        expect(canManageResource(admin, { ownerId: teacherA.id, centreId: null })).toBe(true);
    });
    it.each([false, true])('an explicit grant never overrides centre boundaries (%s)', assigned => {
        expect(canUseAssistant(studentB, assistant, assigned)).toBe(false);
        expect(canUseAssistant(studentB, { ...assistant, isPublic: 1 }, assigned)).toBe(false);
    });
    it('allows private student access only with an assignment in the same centre', () => {
        expect(canUseAssistant(studentA, assistant)).toBe(false);
        expect(canUseAssistant(studentA, assistant, true)).toBe(true);
        expect(canUseAssistant(studentA, { ...assistant, isPublic: 1 })).toBe(true);
    });
    it('does not give another teacher editing/testing access through public status', () => expect(canUseAssistant(otherA, { ...assistant, isPublic: 1 }, true)).toBe(false));
    it.each(['PENDING', 'REJECTED'])('cannot assign a %s student', approvalStatus => expect(canAssignStudent(teacherA, assistant, { role: 'STUDENT', centreId: 'A', approvalStatus })).toBe(false));
    it('does not allow even an administrator to create a cross-centre student grant', () => {
        expect(canAssignStudent(admin, assistant, { role: 'STUDENT', centreId: 'B', approvalStatus: 'APPROVED' })).toBe(false);
        expect(canAssignStudent(admin, assistant, { role: 'STUDENT', centreId: 'A', approvalStatus: 'APPROVED' })).toBe(true);
    });
});

it('la asignación curricular exige también el curso de matrícula',()=>{
    expect(canAssignStudent(teacherA,{...assistant,courseId:'course-a'},{role:'STUDENT',approvalStatus:'APPROVED',centreId:'A',courseId:'course-b'})).toBe(false);
    expect(canAssignStudent(teacherA,{...assistant,courseId:'course-a'},{role:'STUDENT',approvalStatus:'APPROVED',centreId:'A',courseId:'course-a'})).toBe(true);
});
