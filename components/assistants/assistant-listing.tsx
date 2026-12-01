import {useTranslations} from 'next-intl';
import {LayoutGrid,List,ChevronLeft,ChevronRight} from 'lucide-react';
import {Link} from '@/i18n/navigation';
import {AssistantCard,type AssistantCardProps} from './assistant-card';
import {listingHref,type ListingQuery,listingPage} from '@/lib/assistants/listing';
import {AssistantSearch} from './assistant-search';
import type {SearchFacets} from '@/lib/assistants/search';

type Item=AssistantCardProps['assistant'] & {documentCount?:number;group?:string};
export function AssistantListing({items,state,query,base,userRole='TEACHER',groups,facets}:{items:Item[];state:ReturnType<typeof listingPage>;query:ListingQuery;base:string;userRole?:AssistantCardProps['userRole'];groups?:Record<string,string>;facets?:SearchFacets}){
 const t=useTranslations('assistantListing'),href=(change:Record<string,string|number>)=>listingHref(base,query,{page:state.page,size:state.pageSize,view:state.view,...change});
 const linkClass='inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600';
 const renderItems=(rows:Item[])=><ul data-assistant-view={state.view} className={state.view==='cards'?'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6':'space-y-3'}>{rows.map(a=><li key={a.id} data-assistant-id={a.id} className="min-w-0"><AssistantCard assistant={a} documentCount={a.documentCount} userRole={userRole} view={state.view}/></li>)}</ul>;
 const pagination=<nav aria-label={t('pagination')} className="flex flex-wrap items-center justify-between gap-3 py-5">
  {state.page>1?<Link className={linkClass} href={href({page:state.page-1})}><ChevronLeft size={16} aria-hidden="true"/>{t('previous')}</Link>:<span aria-disabled="true" className="rounded-md border px-3 py-2 text-sm text-gray-400">{t('previous')}</span>}
  <span aria-live="polite" className="text-sm">{t('page',{page:state.page,pages:state.pages})}</span>
  {state.page<state.pages?<Link className={linkClass} href={href({page:state.page+1})}>{t('next')}<ChevronRight size={16} aria-hidden="true"/></Link>:<span aria-disabled="true" className="rounded-md border px-3 py-2 text-sm text-gray-400">{t('next')}</span>}
 </nav>;
 return <div>
  <AssistantSearch query={query} base={base} view={state.view} size={state.pageSize} role={userRole} facets={facets}/>
  <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-4">
   <p className="text-sm text-gray-600">{t('range',{start:state.total?state.offset+1:0,end:Math.min(state.offset+items.length,state.total),total:state.total})}</p>
   <div className="flex flex-wrap items-center gap-3">
    <nav aria-label={t('size')} className="flex items-center gap-1 text-sm"><span className="mr-1">{t('size')}</span>{[12,24,48].map(size=><Link key={size} href={href({size,page:1})} aria-current={size===state.pageSize?'true':undefined} className={linkClass+(size===state.pageSize?' bg-blue-100 font-semibold':'')}>{size}</Link>)}</nav>
    <nav aria-label={t('view')} className="flex gap-1">{(['cards','list'] as const).map(view=><Link key={view} href={href({view})} aria-current={view===state.view?'true':undefined} className={linkClass+(state.view===view?' bg-blue-100 font-semibold':'')}>{view==='cards'?<LayoutGrid size={16} aria-hidden="true"/>:<List size={16} aria-hidden="true"/>}{t(view)}</Link>)}</nav>
   </div>
  </div>
  {state.pages>1&&pagination}
  {!items.length&&<p role="status" className="rounded-xl border border-dashed bg-white p-8 text-center text-gray-600">{t('noResults')}</p>}
  {groups?Object.entries(groups).map(([key,title])=>{const rows=items.filter(a=>a.group===key);return rows.length?<section className="mb-8" key={key}><h2 className="mb-4 text-2xl font-bold">{title}</h2>{renderItems(rows)}</section>:null;}):renderItems(items)}
  {pagination}
 </div>;
}
