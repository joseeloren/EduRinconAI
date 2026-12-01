export type ListingQuery=Record<string,string|string[]|undefined>;
export type AssistantView='cards'|'list';
export function listingOptions(query:ListingQuery){
 const one=(key:string)=>typeof query[key]==='string'?query[key] as string:undefined;
 const page=Number(one('page'));
 return {page:Number.isSafeInteger(page)&&page>0?Math.min(page,1000000):1,pageSize:[12,24,48].includes(Number(one('size')))?Number(one('size')):12,view:one('view')==='list'?'list' as const:'cards' as const};
}
export function listingPage(total:number,options:ReturnType<typeof listingOptions>){
 const pages=Math.max(1,Math.ceil(total/options.pageSize)),page=Math.min(options.page,pages);
 return {...options,page,pages,offset:(page-1)*options.pageSize,total};
}
export function listingHref(base:string,query:ListingQuery,changes:Record<string,string|number>){
 const params=new URLSearchParams();
 for(const [key,value] of Object.entries(query)){if(Array.isArray(value))value.forEach(v=>params.append(key,v));else if(value!==undefined)params.set(key,value);}
 for(const [key,value] of Object.entries(changes))params.set(key,String(value));
 return base+'?'+params.toString();
}
