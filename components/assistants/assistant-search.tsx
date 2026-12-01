import {useLocale,useTranslations} from 'next-intl';
import {Link} from '@/i18n/navigation';
import {Search} from 'lucide-react';
import {listingHref,type ListingQuery} from '@/lib/assistants/listing';
import {searchOptions,workflowFilters,type SearchFacets} from '@/lib/assistants/search';
export function AssistantSearch({query,base,view,size,role,facets={}}:{query:ListingQuery;base:string;view:string;size:number;role:string;facets?:SearchFacets}){
 const t=useTranslations('assistantListing'),locale=useLocale(),s=searchOptions(query),field='rounded-md border bg-white px-3 py-2 w-full';
 const references=(key:'centre'|'course',rows:{id:string;name:string}[]=[])=> <label className="text-sm space-y-1"><span>{t(key)}</span><select name={key} defaultValue={s[key]} className={field}><option value="">{t('all')}</option><option value="none">{t('unclassified')}</option>{rows.map(row=><option value={row.id} key={row.id}>{row.name}</option>)}{s[key]&&s[key]!=='none'&&!rows.some(row=>row.id===s[key])&&<option value={s[key]}>{t('unavailableFilter')}</option>}</select></label>;
 return <form action={'/'+locale+base} method="get" role="search" aria-label={t('searchTitle')} className="mb-5 rounded-xl border bg-white p-4 space-y-4">
  <input type="hidden" name="page" value="1"/><input type="hidden" name="size" value={size}/><input type="hidden" name="view" value={view}/>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
   <label className="text-sm space-y-1 sm:col-span-2 lg:col-span-3"><span>{t('searchLabel')}</span><input type="search" name="q" maxLength={120} defaultValue={s.q} placeholder={t('searchPlaceholder')} className={field}/></label>
   {role==='ADMIN'&&references('centre',facets.centres)}
   {references('course',facets.courses)}
   {role!=='STUDENT'&&<><label className="text-sm space-y-1"><span>{t('status')}</span><select name="status" defaultValue={s.status} className={field}><option value="">{t('all')}</option>{workflowFilters.map(status=><option value={status} key={status}>{t(status)}</option>)}</select></label>
   <label className="text-sm space-y-1"><span>{t('visibility')}</span><select name="visibility" defaultValue={s.visibility} className={field}><option value="">{t('all')}</option><option value="public">{t('public')}</option><option value="private">{t('private')}</option></select></label></>}
   <label className="text-sm space-y-1"><span>{t('sort')}</span><select name="sort" defaultValue={s.sort} className={field}>{['newest','oldest','name','updated'].map(sort=><option key={sort} value={sort}>{t(sort)}</option>)}</select></label>
  </div>
  <div className="flex flex-wrap gap-3 items-center"><button type="submit" className="inline-flex items-center gap-2 rounded-md bg-blue-600 text-white px-4 py-2 text-sm"><Search size={16} aria-hidden="true"/>{t('apply')}</button><Link className="text-sm underline px-2 py-2" href={listingHref(base,{}, {view,size,page:1})}>{t('clear')}</Link></div>
 </form>;
}
