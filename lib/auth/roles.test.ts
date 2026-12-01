import { describe, it, expect } from 'vitest';
import {
    canCreateAssistant,
    canUploadDocuments,
    canManageUsers,
    canAccessAssistant,
    canViewAnalytics,
    canEditAssistant
} from './roles';

describe('Role Authorization Utilities', () => {
    describe('canCreateAssistant', () => {
        it('should allow TEACHER and ADMIN', () => {
            expect(canCreateAssistant('TEACHER')).toBe(true);
            expect(canCreateAssistant('ADMIN')).toBe(true);
        });
        it('should deny STUDENT', () => {
            expect(canCreateAssistant('STUDENT')).toBe(false);
        });
    });

    describe('canUploadDocuments', () => {
        it('should allow TEACHER and ADMIN', () => {
            expect(canUploadDocuments('TEACHER')).toBe(true);
            expect(canUploadDocuments('ADMIN')).toBe(true);
        });
        it('should deny STUDENT', () => {
            expect(canUploadDocuments('STUDENT')).toBe(false);
        });
    });

    describe('canManageUsers', () => {
        it('should allow ADMIN only', () => {
            expect(canManageUsers('ADMIN')).toBe(true);
            expect(canManageUsers('TEACHER')).toBe(false);
            expect(canManageUsers('STUDENT')).toBe(false);
        });
    });

    describe('canAccessAssistant', () => {
        it('should allow ADMIN access to anything', () => {
            expect(canAccessAssistant('ADMIN', 'user1', 'creator1', false, false)).toBe(true);
        });

        it('should allow TEACHER access only to their own assistants', () => {
            expect(canAccessAssistant('TEACHER', 'creator1', 'creator1', false, false)).toBe(true);
            expect(canAccessAssistant('TEACHER', 'user1', 'creator1', true, true)).toBe(false);
        });

        it('should allow STUDENT access to public or explicitly granted assistants', () => {
            expect(canAccessAssistant('STUDENT', 'user1', 'creator1', true, false)).toBe(true);
            expect(canAccessAssistant('STUDENT', 'user1', 'creator1', false, true)).toBe(true);
            expect(canAccessAssistant('STUDENT', 'user1', 'creator1', false, false)).toBe(false);
        });
    });

    describe('canViewAnalytics', () => {
        it('should allow TEACHER and ADMIN', () => {
            expect(canViewAnalytics('TEACHER')).toBe(true);
            expect(canViewAnalytics('ADMIN')).toBe(true);
        });
        it('should deny STUDENT', () => {
            expect(canViewAnalytics('STUDENT')).toBe(false);
        });
    });

    describe('canEditAssistant', () => {
        it('should allow ADMIN edit access to anything', () => {
            expect(canEditAssistant('ADMIN', 'user1', 'creator1')).toBe(true);
        });

        it('should allow TEACHER edit access only to their own assistants', () => {
            expect(canEditAssistant('TEACHER', 'creator1', 'creator1')).toBe(true);
            expect(canEditAssistant('TEACHER', 'user1', 'creator1')).toBe(false);
        });

        it('should deny STUDENT edit access', () => {
            expect(canEditAssistant('STUDENT', 'creator1', 'creator1')).toBe(false);
        });
    });
});
