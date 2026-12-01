import {avatarPresentationSchema} from '@/lib/avatars/config';
import {pedagogicalBindingSchema} from '@/lib/pedagogy/binding-config';
import { z } from 'zod';
export const assistantConfigSchema=z.object({
 name:z.string().trim().min(1).max(255),description:z.string().max(4000).nullable(),systemPrompt:z.string().trim().min(1).max(30000),
 centreId:z.string().uuid().nullable(),courseId:z.string().uuid().nullable(),activityId:z.string().uuid().nullable(),
 avatarPresentation:avatarPresentationSchema.nullable().optional(),
 pedagogicalBinding:pedagogicalBindingSchema.nullable().optional(),
 isPublic:z.boolean(),temperature:z.number().min(0).max(1),avatar:z.string().max(255).nullable(),
 purpose:z.string().trim().max(4000),level:z.string().trim().max(500),helpStyle:z.string().trim().max(2000),limitations:z.string().trim().max(4000),sourceNotes:z.string().trim().max(4000),
 initialMessage:z.string().trim().min(1).max(4000),providerId:z.string().min(1).max(80),modelId:z.string().min(1).max(255),modelRevision:z.string().max(255).nullable(),
 imagePolicy:z.enum(['ocr-local-v1','image-input-v1']).default('ocr-local-v1'),
 imageMode:z.enum(['disabled','ocr','vision']).default('disabled'),
 retrievalMode:z.enum(['disabled','required']),
 retrievalPolicy:z.enum(['extractive-v1','socratic-v1','socratic-context-v2']).default('extractive-v1'),
 retrievalSources:z.array(z.string().uuid()).max(1000).default([]),
}).strict();
export type AssistantConfig=z.infer<typeof assistantConfigSchema>;
export function configurationPrompt(config:AssistantConfig){
 return [config.systemPrompt,...[['Finalidad',config.purpose],['Nivel',config.level],['Estilo de ayuda',config.helpStyle],['Límites',config.limitations],['Orientaciones docentes sobre fuentes (no son documentos recuperados)',config.sourceNotes]].filter(([,value])=>value).map(([label,value])=>label+': '+value)].join('\n\n');
}
