import { z } from 'zod';

export const incidentInput = z.object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(3).max(2000),
}).strict();
export const resolveInput = z.object({
    id: z.string().uuid(),
    resolution: z.string().trim().min(3).max(2000),
}).strict();
