import { GuideCard } from '@/components/guide/guide-card';
import { assistantScope } from '@/lib/auth/access';
import { auth } from '@/auth';
import { redirect } from '@/i18n/navigation';
import { db } from '@/db';
import { assistants,assistantDocuments,centres,courses } from '@/db/schema';
import { eq, and, count, inArray, ne } from 'drizzle-orm';
import { AssistantListing } from '@/components/assistants/assistant-listing';
import {listingOptions,listingPage,type ListingQuery} from '@/lib/assistants/listing';
import {searchOptions} from '@/lib/assistants/search';
import {assistantSearchWhere,assistantSearchOrder} from '@/lib/assistants/search-sql';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { Plus, BookOpen, Users, Bot } from 'lucide-react';
import { Navbar } from '@/components/ui/navbar';
import { getTranslations } from 'next-intl/server';

export default async function TeacherDashboard({ params,searchParams }: { params: Promise<{ locale: string }>;searchParams:Promise<ListingQuery> }) {
    const session = await auth();
    const { locale } = await params;

    if (!session?.user || !['TEACHER', 'ADMIN'].includes(session.user.role)) {
        redirect({ href: '/login', locale });
        return;
    }

    const query=await searchParams;
    const scope=assistantScope(session.user),search=searchOptions(query);
    if(session.user.role!=='ADMIN')search.centre='';
    const filtered=and(scope,assistantSearchWhere(search));
    const [totals]=await db.select({total:count()}).from(assistants).where(filtered);
    const courseScope=and(scope,assistantSearchWhere({...search,q:'',status:'',visibility:'',course:''}));
    const [courseFacets,centreFacets]=await Promise.all([
      db.selectDistinct({id:courses.id,name:courses.name}).from(courses).innerJoin(assistants,eq(assistants.courseId,courses.id)).where(courseScope).orderBy(courses.name),
      session.user.role==='ADMIN'?db.selectDistinct({id:centres.id,name:centres.name}).from(centres).innerJoin(assistants,eq(assistants.centreId,centres.id)).where(scope).orderBy(centres.name):Promise.resolve([]),
    ]);
    const state=listingPage(totals.total,listingOptions(query));

    // Get only this authorized page
    const assistantsList = await db.query.assistants.findMany({
        where: filtered,
        limit:state.pageSize,offset:state.offset,
        orderBy: assistantSearchOrder(search.sort),
    });

    const documentCounts=assistantsList.length?await db.select({assistantId:assistantDocuments.assistantId,total:count()}).from(assistantDocuments).where(and(inArray(assistantDocuments.assistantId,assistantsList.map(a=>a.id)),ne(assistantDocuments.status,'withdrawn'))).groupBy(assistantDocuments.assistantId):[];
    const teacherAssistants=assistantsList.map(assistant=>({...assistant,documentCount:documentCounts.find(c=>c.assistantId===assistant.id)?.total??0}));

    const t = await getTranslations();

    return (
        <>
            <Navbar user={session.user} />
            <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
                <div className="container mx-auto px-4 py-8">
                    {/* Header */}
                    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h1 className="text-4xl font-bold text-gray-900">
                                {t('teacher.title')}
                            </h1>
                            <p className="text-gray-600">{t('teacher.subtitle')}</p>
                        </div>
                        <div className="flex items-center gap-4">
                            <Link href="/teacher/assistants/create">
                                <Button className="w-full">
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t('teacher.createNewAssistant')}
                                </Button>
                            </Link>
                        </div>
                    </div>

                    <GuideCard role={session.user.role === 'ADMIN' ? 'ADMIN' : 'TEACHER'} />

                    {/* Assistants Grid */}
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-6">
                            {t('teacher.myAssistants')}
                        </h2>


                        <AssistantListing items={teacherAssistants} state={state} query={query} base="/teacher" userRole={session.user.role as 'ADMIN'|'TEACHER'} facets={{centres:centreFacets,courses:courseFacets}}/>
                    </div>
                </div>
            </div >
        </>
    );
}
