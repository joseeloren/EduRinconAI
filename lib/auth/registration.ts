import { z } from 'zod';
export const ADMIN_USERNAME = 'josefranciscolorenzo';
export const usernameSchema = z.string().trim().toLowerCase().min(3).max(40).regex(/^[a-z0-9_.-]+$/, 'Usa letras sin tildes, números, puntos, guiones o guiones bajos');
export const passwordSchema = z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(72).refine(value => new TextEncoder().encode(value).length <= 72, 'La contraseña supera el máximo de 72 bytes');
export const registrationSchema = z.object({
    username: usernameSchema.refine(value => value !== ADMIN_USERNAME, 'Este usuario está reservado'),
    password: passwordSchema,
    name: z.string().trim().min(1).max(80),
    role: z.enum(['TEACHER', 'STUDENT']),
    centreId: z.string().uuid(),
    courseId: z.string().uuid(),
});
export const isApproved = (user: { approvalStatus: string; role: string; username: string | null }) =>
    user.approvalStatus === 'APPROVED' && (user.role !== 'ADMIN' || user.username === ADMIN_USERNAME);
