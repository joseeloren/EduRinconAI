import type {ListingQuery} from './listing';
export type SearchFacets={centres?:{id:string;name:string}[];courses?:{id:string;name:string}[]};
export const workflowFilters=['DRAFT','REVIEW','PUBLISHED','DISABLED'] as const;
export function searchOptions(query:ListingQuery){
 const one=(key:string)=>typeof query[key]==='string'?(query[key] as string).trim():'';
 const reference=(key:string)=>/^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|none)$/i.test(one(key))?one(key).toLowerCase():'';
 return {q:one('q').slice(0,120),centre:reference('centre'),course:reference('course'),status:workflowFilters.includes(one('status') as any)?one('status'):'',visibility:['public','private'].includes(one('visibility'))?one('visibility'):'',sort:['name','oldest','updated'].includes(one('sort'))?one('sort'):'newest'};
}
export function searchWords(q:string){return q.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().split(/\s+/).filter(Boolean).slice(0,8);}
export function matchesAssistantSearch(item:{name:string;description?:string|null;courseId?:string|null},search:ReturnType<typeof searchOptions>){
 const normalized=(item.name+' '+(item.description??'')).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 return searchWords(search.q).every(word=>normalized.includes(word))&&(!search.course||(search.course==='none'?!item.courseId:item.courseId===search.course));
}
