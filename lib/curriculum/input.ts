import { z } from 'zod';
const id = z.string().uuid();
const name = z.string().trim().min(1).max(120);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => { const d = new Date(v + 'T00:00:00Z'); return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === v; });
export const curriculumInput = z.discriminatedUnion('kind', [
    z.object({kind:z.literal('family'),name}).strict(),
    z.object({kind:z.literal('cycle'),name,familyId:id}).strict(),
    z.object({kind:z.literal('courseCycle'),courseId:id,cycleId:id.nullable()}).strict(),
    z.object({kind:z.literal('period'),name,centreId:id,startsOn:day,endsOn:day}).strict(),
    z.object({kind:z.literal('module'),name,courseId:id}).strict(),
    z.object({kind:z.literal('activity'),name,moduleId:id,periodId:id}).strict(),
    z.object({kind:z.literal('group'),name,courseId:id,periodId:id,teacherId:id.optional()}).strict(),
    z.object({kind:z.literal('classifyGroup'),id,courseId:id,periodId:id,teacherId:id}).strict(),
    z.object({kind:z.literal('groupState'),id,isActive:z.boolean()}).strict(),
    z.object({kind:z.literal('member'),id,userId:id,remove:z.boolean().default(false)}).strict(),
    z.object({kind:z.literal('responsible'),id,userId:id,remove:z.boolean().default(false)}).strict(),
    z.object({kind:z.literal('assistant'),id,assistantId:id,remove:z.boolean().default(false)}).strict(),
]);
export class CurriculumError extends Error {
    constructor(message:string,public status=400){super(message);}
}
