import { db } from '@/db';
import { professionalFamilies, trainingCycles, courses, centres, academicPeriods, curricularModules, academicActivities, studentGroups, studentGroupMembers, teacherGroupAccess, assistantGroupAccess, assistants, users } from '@/db/schema';
import { and, eq, exists, or, sql } from 'drizzle-orm';
import type { Principal } from '@/lib/auth/policy';
import { accessibleAssistant } from '@/lib/auth/access';
import {isApproved} from '@/lib/auth/registration';
import { curriculumInput, CurriculumError } from './input';
export { CurriculumError } from './input';

export function groupScope(actor: Principal) {
    if (actor.role === 'ADMIN') return undefined;
    if (actor.role !== 'TEACHER' || !actor.centreId) return sql`false`;
    return and(eq(studentGroups.centreId, actor.centreId), or(eq(studentGroups.createdById, actor.id), sql`EXISTS (SELECT 1 FROM teacher_group_access group_teacher WHERE group_teacher.group_id=${studentGroups.id} AND group_teacher.teacher_id=${actor.id})`));
}
export async function curriculumOverview(actor: Principal) {
    if (!['ADMIN','TEACHER'].includes(actor.role)) throw new CurriculumError('Acceso denegado',403);
    const admin=actor.role==='ADMIN';
    const scopedCourses=await db.select().from(courses).where(admin?undefined:actor.centreId?eq(courses.centreId,actor.centreId):sql`false`).orderBy(courses.name);
    const modules=await db.select({id:curricularModules.id,name:curricularModules.name,courseId:curricularModules.courseId}).from(curricularModules).innerJoin(courses,eq(courses.id,curricularModules.courseId)).where(admin?undefined:actor.centreId?eq(courses.centreId,actor.centreId):sql`false`).orderBy(curricularModules.name);
    const activities=await db.select({id:academicActivities.id,name:academicActivities.name,moduleId:academicActivities.moduleId,periodId:academicActivities.periodId,createdById:academicActivities.createdById,courseId:curricularModules.courseId}).from(academicActivities).innerJoin(curricularModules,eq(curricularModules.id,academicActivities.moduleId)).innerJoin(courses,eq(courses.id,curricularModules.courseId)).where(admin?undefined:and(eq(academicActivities.createdById,actor.id),actor.centreId?eq(courses.centreId,actor.centreId):sql`false`)).orderBy(academicActivities.name);
    return {
        centres:await db.select().from(centres).where(admin?undefined:actor.centreId?eq(centres.id,actor.centreId):sql`false`).orderBy(centres.name),
        families:await db.select().from(professionalFamilies).orderBy(professionalFamilies.name),
        cycles:await db.select().from(trainingCycles).orderBy(trainingCycles.name),
        courses:scopedCourses, modules, activities,
        periods:await db.select().from(academicPeriods).where(admin?undefined:actor.centreId?eq(academicPeriods.centreId,actor.centreId):sql`false`).orderBy(academicPeriods.startsOn),
        groups:await db.select().from(studentGroups).where(groupScope(actor)).orderBy(studentGroups.name),
    };
}
export async function groupDetail(actor: Principal,id:string) {
    const group=await db.query.studentGroups.findFirst({where:and(eq(studentGroups.id,id),groupScope(actor))});
    if (!group) throw new CurriculumError('Grupo no disponible',404);
    // Password hashes, e-mails and conversations never form part of group management.
    const candidates=group.centreId?await db.select({id:users.id,name:users.name,username:users.username,role:users.role,courseId:users.courseId}).from(users).where(and(eq(users.centreId,group.centreId),eq(users.approvalStatus,'APPROVED'),or(eq(users.role,'TEACHER'),and(eq(users.role,'STUDENT'),eq(users.courseId,group.courseId!))))).orderBy(users.name):[];
    const members=await db.select({userId:studentGroupMembers.userId}).from(studentGroupMembers).where(eq(studentGroupMembers.groupId,id));
    const teachers=await db.select({teacherId:teacherGroupAccess.teacherId}).from(teacherGroupAccess).where(eq(teacherGroupAccess.groupId,id));
    const available=await db.select({id:assistants.id,name:assistants.name,courseId:assistants.courseId,activityId:assistants.activityId}).from(assistants).where(and(group.centreId?eq(assistants.centreId,group.centreId):sql`false`,actor.role==='ADMIN'?undefined:eq(assistants.createdById,actor.id)));
    const links=await db.select({assistantId:assistantGroupAccess.assistantId,name:assistants.name,createdById:assistants.createdById}).from(assistantGroupAccess).innerJoin(assistants,eq(assistants.id,assistantGroupAccess.assistantId)).where(and(eq(assistantGroupAccess.groupId,id),group.centreId?eq(assistants.centreId,group.centreId):sql`false`));
    return {group,candidates,members,teachers,assistants:available,links};
}

export async function changeCurriculum(actor:Principal,input:unknown) {
    if (!['ADMIN','TEACHER'].includes(actor.role)) throw new CurriculumError('Acceso denegado',403);
    const parsed=curriculumInput.safeParse(input);
    if (!parsed.success) throw new CurriculumError('Revisa los campos, fechas e identificadores.');
    const data=parsed.data;
    const admin=actor.role==='ADMIN';
    if (['family','cycle','courseCycle','period','module','classifyGroup','responsible'].includes(data.kind)&&!admin) throw new CurriculumError('Solo administración puede modificar el catálogo y los responsables.',403);
    return db.transaction(async tx=>{
        const course=async(id:string)=>{
            const row=await tx.query.courses.findFirst({where:eq(courses.id,id)});
            if (!row||(!admin&&row.centreId!==actor.centreId)) throw new CurriculumError('Curso no disponible',404);
            return row;
        };
        const period=async(id:string,centreId:string)=>{
            const row=await tx.query.academicPeriods.findFirst({where:and(eq(academicPeriods.id,id),eq(academicPeriods.centreId,centreId))});
            if(!row)throw new CurriculumError('El periodo no pertenece al centro.');
            return row;
        };
        const teacher=async(id:string,centreId:string)=>{
            const row=await tx.query.users.findFirst({where:and(eq(users.id,id),eq(users.role,'TEACHER'),eq(users.approvalStatus,'APPROVED'),eq(users.centreId,centreId))});
            if(!row)throw new CurriculumError('El responsable debe ser un docente aprobado del centro.');
            return row;
        };
        if(data.kind==='family')return (await tx.insert(professionalFamilies).values({name:data.name}).returning())[0];
        if(data.kind==='cycle'){
            if(!await tx.query.professionalFamilies.findFirst({where:eq(professionalFamilies.id,data.familyId)}))throw new CurriculumError('Familia no disponible');
            return (await tx.insert(trainingCycles).values({name:data.name,familyId:data.familyId}).returning())[0];
        }
        if(data.kind==='courseCycle'){
            await course(data.courseId);
            if(data.cycleId&&!await tx.query.trainingCycles.findFirst({where:eq(trainingCycles.id,data.cycleId)}))throw new CurriculumError('Ciclo no disponible');
            return (await tx.update(courses).set({cycleId:data.cycleId}).where(eq(courses.id,data.courseId)).returning())[0];
        }
        if(data.kind==='period'){
            if(data.startsOn>data.endsOn)throw new CurriculumError('La fecha final debe ser posterior o igual a la inicial.');
            if(!await tx.query.centres.findFirst({where:eq(centres.id,data.centreId)}))throw new CurriculumError('Centro no disponible');
            return (await tx.insert(academicPeriods).values({centreId:data.centreId,name:data.name,startsOn:data.startsOn,endsOn:data.endsOn}).returning())[0];
        }
        if(data.kind==='module'){
            await course(data.courseId);
            return (await tx.insert(curricularModules).values({courseId:data.courseId,name:data.name}).returning())[0];
        }
        if(data.kind==='activity'){
            const module=await tx.query.curricularModules.findFirst({where:eq(curricularModules.id,data.moduleId)});
            if(!module)throw new CurriculumError('Módulo no disponible');
            const target=await course(module.courseId);await period(data.periodId,target.centreId);
            return (await tx.insert(academicActivities).values({moduleId:data.moduleId,periodId:data.periodId,name:data.name,createdById:actor.id}).returning())[0];
        }
        if(data.kind==='group'){
            const target=await course(data.courseId);await period(data.periodId,target.centreId);
            if(!admin&&data.teacherId&&data.teacherId!==actor.id)throw new CurriculumError('No puedes elegir otro propietario para tu grupo.',403);
            const owner=admin?data.teacherId:actor.id;
            if(!owner)throw new CurriculumError('Elige un docente responsable.');
            await teacher(owner,target.centreId);
            return (await tx.insert(studentGroups).values({name:data.name,centreId:target.centreId,courseId:target.id,periodId:data.periodId,createdById:owner,isActive:true}).returning())[0];
        }
        // Serialize all enrolment and grant changes for the same group.
        await tx.execute(sql`SELECT id FROM student_groups WHERE id=${data.id} FOR UPDATE`);
        const group=await tx.query.studentGroups.findFirst({where:and(eq(studentGroups.id,data.id),groupScope(actor))});
        if(!group)throw new CurriculumError('Grupo no disponible',404);
        if(data.kind==='classifyGroup'){
            if(group.centreId||group.courseId||group.periodId||group.createdById)throw new CurriculumError('El grupo ya está clasificado; crea otro para cambiar su ámbito.',409);
            const target=await course(data.courseId);await period(data.periodId,target.centreId);await teacher(data.teacherId,target.centreId);
            // Unreviewed legacy grants cannot become live when classifying a group.
            await tx.delete(studentGroupMembers).where(eq(studentGroupMembers.groupId,group.id));
            await tx.delete(teacherGroupAccess).where(eq(teacherGroupAccess.groupId,group.id));
            await tx.delete(assistantGroupAccess).where(eq(assistantGroupAccess.groupId,group.id));
            return (await tx.update(studentGroups).set({centreId:target.centreId,courseId:target.id,periodId:data.periodId,createdById:data.teacherId,isActive:false,updatedAt:new Date()}).where(eq(studentGroups.id,group.id)).returning())[0];
        }
        if(!group.centreId||!group.courseId||!group.periodId||!group.createdById)throw new CurriculumError('El grupo está pendiente de clasificación administrativa.',409);
        if(data.kind==='groupState'){
            if(!admin&&group.createdById!==actor.id)throw new CurriculumError('Solo el propietario o administración puede activar o archivar el grupo.',403);
            return (await tx.update(studentGroups).set({isActive:data.isActive,updatedAt:new Date()}).where(eq(studentGroups.id,group.id)).returning())[0];
        }
        if(data.kind==='member'){
            const where=and(eq(studentGroupMembers.groupId,group.id),eq(studentGroupMembers.userId,data.userId));
            if(data.remove){await tx.delete(studentGroupMembers).where(where);return {removed:true};}
            const student=await tx.query.users.findFirst({where:and(eq(users.id,data.userId),eq(users.role,'STUDENT'),eq(users.approvalStatus,'APPROVED'),eq(users.centreId,group.centreId),eq(users.courseId,group.courseId))});
            if(!student)throw new CurriculumError('El alumno debe estar aprobado y pertenecer al centro y curso del grupo.');
            if(!await tx.query.studentGroupMembers.findFirst({where}))await tx.insert(studentGroupMembers).values({groupId:group.id,userId:student.id});
            return {enrolled:true};
        }
        if(data.kind==='responsible'){
            if(data.userId===group.createdById)throw new CurriculumError('El responsable principal se conserva; crea otro grupo para cambiarlo.',409);
            const where=and(eq(teacherGroupAccess.groupId,group.id),eq(teacherGroupAccess.teacherId,data.userId));
            if(data.remove){await tx.delete(teacherGroupAccess).where(where);return {removed:true};}
            await teacher(data.userId,group.centreId);
            if(!await tx.query.teacherGroupAccess.findFirst({where}))await tx.insert(teacherGroupAccess).values({groupId:group.id,teacherId:data.userId});
            return {assigned:true};
        }
        if(data.kind==='assistant'){
            await tx.execute(sql`SELECT id FROM assistants WHERE id=${data.assistantId} FOR SHARE`);
            const assistant=await accessibleAssistant(actor,data.assistantId,'edit',tx);
            if(!assistant||assistant.centreId!==group.centreId)throw new CurriculumError('Asistente no disponible en este grupo',404);
            const where=and(eq(assistantGroupAccess.groupId,group.id),eq(assistantGroupAccess.assistantId,assistant.id));
            if(data.remove){await tx.delete(assistantGroupAccess).where(where);return {removed:true};}
            if(!group.isActive)throw new CurriculumError('Activa el grupo antes de asignar asistentes.',409);
            if(assistant.courseId&&assistant.courseId!==group.courseId)throw new CurriculumError('El asistente está clasificado en otro curso.');
            if(assistant.activityId){const activity=await tx.query.academicActivities.findFirst({where:eq(academicActivities.id,assistant.activityId)});if(!activity||activity.periodId!==group.periodId)throw new CurriculumError('La actividad pertenece a otro periodo.');}
            const owner=await tx.query.users.findFirst({where:eq(users.id,assistant.createdById)});
            if(!owner||!isApproved(owner))throw new CurriculumError('El responsable del asistente no tiene acceso.');
            if(owner.role!=='ADMIN'){
                await teacher(assistant.createdById,group.centreId);
                if(assistant.createdById!==group.createdById&&!await tx.query.teacherGroupAccess.findFirst({where:and(eq(teacherGroupAccess.groupId,group.id),eq(teacherGroupAccess.teacherId,assistant.createdById))}))throw new CurriculumError('El propietario del asistente debe ser responsable del grupo.');
            }
            if(!await tx.query.assistantGroupAccess.findFirst({where}))await tx.insert(assistantGroupAccess).values({groupId:group.id,assistantId:assistant.id,grantedById:actor.id});
            return {assigned:true};
        }
        throw new CurriculumError('Operación no disponible');
    });
}
