import {and,asc,desc,eq,isNull,sql} from 'drizzle-orm';
import {assistants} from '@/db/schema';
import {searchOptions,searchWords} from './search';
export function assistantSearchWhere(search:ReturnType<typeof searchOptions>){
 const text=sql`translate(lower(coalesce(${assistants.name},'') || ' ' || coalesce(${assistants.description},'')), 'áéíóúüñ', 'aeiouun')`;
 return and(...searchWords(search.q).map(word=>sql`${text} LIKE ${'%'+word.replace(/[\\%_]/g,'\\$&')+'%'}`),
  search.centre?(search.centre==='none'?isNull(assistants.centreId):eq(assistants.centreId,search.centre)):undefined,
  search.course?(search.course==='none'?isNull(assistants.courseId):eq(assistants.courseId,search.course)):undefined,
  search.status?eq(assistants.workflowStatus,search.status):undefined,
  search.visibility?eq(assistants.isPublic,search.visibility==='public'?1:0):undefined);
}
export function assistantSearchOrder(sort:string){
 return sort==='name'?[asc(assistants.name),asc(assistants.id)]:sort==='oldest'?[asc(assistants.createdAt),asc(assistants.id)]:sort==='updated'?[desc(assistants.updatedAt),desc(assistants.id)]:[desc(assistants.createdAt),desc(assistants.id)];
}
