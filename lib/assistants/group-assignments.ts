import {db} from '@/db';
import {studentGroups,assistantGroupAccess,teacherGroupAccess,users,academicActivities,courses,academicPeriods} from '@/db/schema';
import {and,eq,sql} from 'drizzle-orm';
import {accessibleAssistant,type Principal} from '@/lib/auth/access';
import {groupScope,CurriculumError} from '@/lib/curriculum/manage';
import {isApproved} from '@/lib/auth/registration';

export async function assignmentGroups(actor:Principal,assistantId:string){
 const assistant=await accessibleAssistant(actor,assistantId,'edit');
 if(!assistant)throw new CurriculumError('Recurso no disponible',404);
 if(!assistant.centreId)return [];
 const owner=await db.query.users.findFirst({where:eq(users.id,assistant.createdById)});
 const activity=assistant.activityId?await db.query.academicActivities.findFirst({where:eq(academicActivities.id,assistant.activityId)}):null;
 const groups=await db.select({id:studentGroups.id,name:studentGroups.name,isActive:studentGroups.isActive,courseId:studentGroups.courseId,courseName:courses.name,periodId:studentGroups.periodId,periodName:academicPeriods.name,createdById:studentGroups.createdById,
  assigned:sql<boolean>`EXISTS (SELECT 1 FROM ${assistantGroupAccess} WHERE ${assistantGroupAccess.groupId}=${studentGroups.id} AND ${assistantGroupAccess.assistantId}=${assistant.id})`,
  responsible:sql<boolean>`EXISTS (SELECT 1 FROM ${teacherGroupAccess} WHERE ${teacherGroupAccess.groupId}=${studentGroups.id} AND ${teacherGroupAccess.teacherId}=${assistant.createdById})`,
 }).from(studentGroups).leftJoin(courses,eq(courses.id,studentGroups.courseId)).leftJoin(academicPeriods,eq(academicPeriods.id,studentGroups.periodId)).where(and(groupScope(actor),eq(studentGroups.centreId,assistant.centreId))).orderBy(studentGroups.name);
 return groups.map(g=>{
  let reason='';
  if(!g.isActive)reason='Grupo archivado';
  else if(!g.courseId||!g.periodId||!g.createdById)reason='Grupo pendiente de clasificación';
  else if(assistant.courseId&&assistant.courseId!==g.courseId)reason='Otro curso';
  else if(assistant.activityId&&(!activity||activity.periodId!==g.periodId))reason='Otro periodo';
  else if(!owner||!isApproved(owner))reason='Responsable del asistente sin acceso';
  else if(owner.role!=='ADMIN'&&(owner.role!=='TEACHER'||owner.centreId!==assistant.centreId||(owner.id!==g.createdById&&!g.responsible)))reason='El docente propietario no es responsable del grupo';
  return {id:g.id,name:g.name,courseName:g.courseName,periodName:g.periodName,assigned:g.assigned,canAssign:!reason,reason};
 });
}
