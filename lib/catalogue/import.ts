import { z } from 'zod';

const name=z.string().trim().min(1).max(120);
export const catalogueInput=z.object({centres:z.array(z.object({name,cycles:z.array(z.object({
    name,level:z.enum(['CFGM','CFGS']),modality:z.enum(['Presencial','Semipresencial']).nullable(),
    years:z.array(z.union([z.literal(1),z.literal(2)])).refine(years=>new Set(years).size===years.length),
})).min(1)})).min(1)});
export type CatalogueImport=z.infer<typeof catalogueInput>;
export function catalogueKey(name:string) {
    return name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/[^a-z0-9]/g,'');
}
export function catalogueRows(input:unknown) {
    const parsed=catalogueInput.parse(input);
    const seen=new Set<string>();
    return parsed.centres.map(centre=>{
        const key=catalogueKey(centre.name);
        if(seen.has(key))throw Error('Centro duplicado en el catálogo de entrada.');seen.add(key);
        const courses=centre.cycles.flatMap(cycle=>(cycle.years.length?cycle.years:[null]).map(year=>`${year?`${year}º `:''}${cycle.level} ${cycle.name}${cycle.modality?` — ${cycle.modality}`:''}`));
        if(courses.some(course=>course.length>120)||new Set(courses.map(catalogueKey)).size!==courses.length)throw Error('Opciones académicas inválidas o duplicadas.');
        return {name:centre.name,courses};
    });
}
export function uniqueCatalogueMatch<T extends {name:string}>(rows:T[],name:string) {
    const matches=rows.filter(row=>catalogueKey(row.name)===catalogueKey(name));
    if(matches.length>1)throw Error('Hay nombres equivalentes duplicados. Revísalos antes de importar.');
    return matches[0] ?? null;
}
