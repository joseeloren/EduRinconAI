import {z} from 'zod';
export const thresholdSchema=z.object({usefulness:z.number().min(1).max(5).multipleOf(.1),understanding:z.number().min(1).max(5).multipleOf(.1),autonomy:z.number().min(1).max(5).multipleOf(.1),satisfaction:z.number().min(1).max(5).multipleOf(.1),achievement:z.number().min(.05).max(.95).multipleOf(.05)}).strict();
export type Thresholds=z.infer<typeof thresholdSchema>;
export const DEFAULT_THRESHOLDS:Thresholds={usefulness:3,understanding:3,autonomy:3,satisfaction:3,achievement:.5};
export const thresholdChange=z.object({centreId:z.string().uuid(),expectedRevision:z.number().int().min(0).max(100000),thresholds:thresholdSchema,note:z.string().trim().min(8).max(2000)}).strict();
