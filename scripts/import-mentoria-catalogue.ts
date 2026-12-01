import { readFile } from 'node:fs/promises';
import { config } from 'dotenv';
import postgres from 'postgres';
import { catalogueRows, uniqueCatalogueMatch } from '../lib/catalogue/import';

config({path:'.env.local',quiet:true});
async function main() {
    const args=process.argv.slice(2);
    if(args.some(arg=>arg!=='--dry-run'))throw Error('Uso: catalogue:import:mentoria [--dry-run]');
    const dryRun=args.includes('--dry-run');
    const input=JSON.parse((await readFile(new URL('../data/mentoria-catalogue.json',import.meta.url),'utf8')).replace(/^\uFEFF/,''));
    const rows=catalogueRows(input);
    if(!process.env.DATABASE_URL)throw Error('Falta DATABASE_URL.');
    const sql=postgres(process.env.DATABASE_URL,{max:1,connect_timeout:5});
    try {
        const result=await sql.begin(async tx=>{
            await tx.unsafe('SELECT pg_advisory_xact_lock(5072, 2027)');
            const existingCentres=await tx.unsafe<{id:string;name:string}[]>('SELECT id,name FROM centres FOR UPDATE');
            const existingCourses=await tx.unsafe<{id:string;name:string;centre_id:string}[]>('SELECT id,name,centre_id FROM courses FOR UPDATE');
            let createdCentres=0,createdCourses=0;
            const result=[];
            for(const row of rows){
                let centre=uniqueCatalogueMatch(existingCentres,row.name);
                if(!centre){
                    createdCentres++;
                    centre=dryRun?{id:`preview-${createdCentres}`,name:row.name}:(await tx.unsafe<{id:string;name:string}[]>('INSERT INTO centres (name) VALUES ($1) RETURNING id,name',[row.name]))[0];
                    existingCentres.push(centre);
                }
                for(const course of row.courses){
                    if(!uniqueCatalogueMatch(existingCourses.filter(item=>item.centre_id===centre!.id),course)){
                        createdCourses++;
                        const added=dryRun?{id:`preview-${createdCourses}`,name:course,centre_id:centre.id}:(await tx.unsafe<{id:string;name:string;centre_id:string}[]>('INSERT INTO courses (name,centre_id) VALUES ($1,$2) RETURNING id,name,centre_id',[course,centre.id]))[0];
                        existingCourses.push(added);
                    }
                }
                result.push({centre:centre.name,options:row.courses});
            }
            return {mode:dryRun?'preview':'applied',createdCentres,createdCourses,catalogue:result};
        });
        console.log(JSON.stringify(result,null,2));
    } finally {await sql.end({timeout:2});}
}
main().catch(()=>{console.error('No se pudo importar el catálogo. Comprueba conexión, datos y posibles nombres equivalentes duplicados. No se conservan escrituras parciales.');process.exitCode=1;});
