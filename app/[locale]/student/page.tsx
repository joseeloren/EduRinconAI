import {listAccessibleAssistants} from '@/lib/auth/access';
import {auth} from '@/auth';
import {redirect} from '@/i18n/navigation';
import {db} from '@/db';
import {assistantAccess,courses} from '@/db/schema';
import {eq,inArray} from 'drizzle-orm';
import {AssistantListing} from '@/components/assistants/assistant-listing';
import {listingOptions,listingPage,type ListingQuery} from '@/lib/assistants/listing';
import {searchOptions,matchesAssistantSearch} from '@/lib/assistants/search';
import {Bot} from 'lucide-react';
import {Navbar} from '@/components/ui/navbar';
import {getTranslations} from 'next-intl/server';

export default async function StudentDashboard({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<ListingQuery>}){
 const session=await auth(),{locale}=await params;
 if(!session?.user||session.user.role!=='STUDENT'){redirect({href:'/login',locale});return;}
 const assignments=await db.query.assistantAccess.findMany({where:eq(assistantAccess.userId,session.user.id)}),assignedIds=new Set(assignments.map(a=>a.assistantId));
 // Authorize and project the published configuration before counting or slicing.
 const all=await listAccessibleAssistants(session.user);
 const query=await searchParams,search=searchOptions(query);
 const courseIds=[...new Set(all.map(a=>a.courseId).filter((id):id is string=>Boolean(id)))];
 const courseFacets=courseIds.length?await db.select({id:courses.id,name:courses.name}).from(courses).where(inArray(courses.id,courseIds)).orderBy(courses.name):[];
 const filtered=all.filter(a=>matchesAssistantSearch(a,search));
 filtered.sort((a,b)=>Number(assignedIds.has(b.id))-Number(assignedIds.has(a.id))||
  (search.sort==='name'?a.name.localeCompare(b.name,locale):search.sort==='oldest'?a.createdAt.getTime()-b.createdAt.getTime():search.sort==='updated'?b.updatedAt.getTime()-a.updatedAt.getTime():b.createdAt.getTime()-a.createdAt.getTime())||b.id.localeCompare(a.id));
 const state=listingPage(filtered.length,listingOptions(query));
 const items=filtered.slice(state.offset,state.offset+state.pageSize).map(a=>({...a,group:assignedIds.has(a.id)?'assigned':'public'}));
 const t=await getTranslations();
 return <><Navbar user={session.user}/><div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50"><div className="container mx-auto px-4 py-8">
  <div className="mb-8"><h1 className="text-4xl font-bold text-gray-900">{t('student.title')}</h1><p className="text-gray-600">{t('student.subtitle')}</p></div>
  <AssistantListing items={items} state={state} query={query} base="/student" userRole="STUDENT" groups={{assigned:t('student.assigned'),public:t('student.public')}} facets={{courses:courseFacets}}/>
 </div></div></>;
}
