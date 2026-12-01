import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merges CSS classes safely using tailwind-merge and clsx.
 * Handles conditional classes and conflicting tailwind utility classes.
 * @param inputs - Array of class values or conditionals.
 * @returns A merged string of classes.
 */
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

/**
 * Formats a file size in bytes to a human-readable string (KB, MB, GB).
 * @param bytes - The number of bytes.
 * @returns Formatted size string, e.g., "1.5 MB".
 */
export function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Formats a Date object into a readable Spanish locale string.
 * @param date - The Date object to format.
 * @returns Formatted date string.
 */
export function formatDate(date: Date): string {
    return new Intl.DateTimeFormat('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}
