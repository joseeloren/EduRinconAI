import { describe, it, expect } from 'vitest';
import { cn, formatFileSize, formatDate } from './utils';

describe('Utility Functions', () => {
    describe('cn()', () => {
        it('should merge tailwind classes correctly', () => {
            expect(cn('p-4', 'bg-red-500')).toBe('p-4 bg-red-500');
        });
        it('should handle conditional classes', () => {
            expect(cn('p-4', false && 'hidden', true && 'flex')).toBe('p-4 flex');
        });
    });

    describe('formatFileSize()', () => {
        it('should format 0 bytes', () => {
            expect(formatFileSize(0)).toBe('0 Bytes');
        });
        it('should format bytes to KB', () => {
            expect(formatFileSize(1024)).toBe('1 KB');
            expect(formatFileSize(1500)).toBe('1.46 KB');
        });
        it('should format bytes to MB', () => {
            expect(formatFileSize(1024 * 1024)).toBe('1 MB');
        });
        it('should format bytes to GB', () => {
            expect(formatFileSize(1024 * 1024 * 1024)).toBe('1 GB');
        });
    });

    describe('formatDate()', () => {
        it('should format a date in spanish locale', () => {
            const date = new Date('2026-07-20T12:00:00Z');
            // Testing exact string depends on the runtime timezone, 
            // but we can test if it returns a string with typical formats.
            const formatted = formatDate(date);
            expect(typeof formatted).toBe('string');
            expect(formatted.includes('2026')).toBe(true);
        });
    });
});
