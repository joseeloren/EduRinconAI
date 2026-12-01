import { z } from 'zod';

export const INSTRUMENT = 'perceived-help-v1';
export const rating = z.number().int().min(1).max(5).nullable();
export const answersSchema = z.object({ usefulness: rating, understanding: rating, autonomy: rating,
    satisfaction: rating, achievement: z.enum(['yes', 'partly', 'no', 'unable']),
    comment: z.string().trim().max(1000), wordCloudConsent:z.boolean().optional(),
}).strict();
export type FeedbackAnswers = z.infer<typeof answersSchema>;
export const commandSchema = z.object({ commandId: z.string().uuid(), instrument: z.literal(INSTRUMENT),
    expectedRevision: z.number().int().nonnegative(), action: z.enum(['finish', 'draft', 'submit', 'correct', 'skip']),
    answers: answersSchema.optional(),
}).strict().superRefine((v,ctx)=>{
    if (['draft','submit','correct'].includes(v.action) !== Boolean(v.answers)) ctx.addIssue({code:'custom',message:'Answers required only for draft/submit/correct'});
});
export const observationSchema = z.object({ eventId:z.string().uuid(), kind:z.enum(['active','pause']) }).strict();
export const items = [
    { key:'usefulness', es:'La ayuda me ha resultado útil', en:'The help was useful' },
    { key:'understanding', es:'La ayuda me ha permitido comprender mejor', en:'The help improved my understanding' },
    { key:'autonomy', es:'La ayuda me ha permitido avanzar de forma autónoma', en:'The help enabled me to progress independently' },
    { key:'satisfaction', es:'Satisfacción global con la ayuda', en:'Overall satisfaction with the help' },
] as const;
export const helpAnchors = {es:['Nada','Poco','Moderadamente','Bastante','Mucho'], en:['Not at all','A little','Moderately','Quite a lot','Very much']};
export const satisfactionAnchors = {es:['Muy insatisfecho','Insatisfecho','Ni satisfecho ni insatisfecho','Satisfecho','Muy satisfecho'], en:['Very dissatisfied','Dissatisfied','Neither satisfied nor dissatisfied','Satisfied','Very satisfied']};

// One attempt is one chat; finishing never closes access to the chat or awards a grade.
export function allowedCommand(status:string,action:string) {
    if (action==='correct') return status==='SUBMITTED';
    if (['draft','submit','skip'].includes(action)) return status!=='SUBMITTED';
    return action==='finish';
}
export function observedSeconds(previous:Date|null,now:Date) {
    const seconds=previous?Math.floor((now.getTime()-previous.getTime())/1000):0;
    return seconds>=10 && seconds<=20 ? seconds : 0;
}
// PostgreSQL timestamp (without time zone) is stored as UTC by this application.
// The Drizzle adapter leaves raw postgres.js timestamps as strings.
export function observationTime(value:Date|string|null):Date|null {
    if(value===null)return null;
    return value instanceof Date?value:new Date(value.replace(' ','T')+'Z');
}
