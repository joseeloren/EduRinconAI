import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {buildMaterials} from '../../scripts/inference/test-materials.mjs';
import {extractFragments} from '@/lib/ingestion/extract';
const catalogue=JSON.parse(readFileSync('data/mentoria-assistant-catalogue.json','utf8'));
describe('Materiales sintéticos por módulo',()=>{
 it('cubren todo el catálogo sin mezclar centros ni cursos',()=>{const rows=buildMaterials(catalogue);expect(rows).toHaveLength(69);expect(new Set(rows.map(r=>r.file)).size).toBe(69);for(const c of catalogue.courses){const scoped=rows.filter(r=>r.centre===c.centre&&r.course===c.course);expect(scoped).toHaveLength(Math.max(1,c.modules.length));expect(scoped.map(r=>r.module)).toEqual(c.modules.length?c.modules:[null]);}});
 it('los archivos entregados coinciden con su huella y su solución',()=>{for(const r of buildMaterials(catalogue)){const bytes=readFileSync('data/rag-test-materials/'+r.file);expect(bytes.toString('utf8')).toBe(r.text);expect(createHash('sha256').update(bytes).digest('hex')).toBe(r.sha256);expect(r.text).toContain(r.question);expect(r.text).toContain(r.answer);expect(r.text).toContain('MATERIAL SINTÉTICO DE PRUEBA');expect(r.text).toContain('No es temario oficial');}});
 it('el extractor acepta las fichas sin pérdida de preguntas ni soluciones',async()=>{for(const r of buildMaterials(catalogue)){const result=await extractFragments(r.file,Buffer.from(r.text));expect(result.warning).toBeNull();expect(result.fragments.some(f=>f.content.includes(r.question))).toBe(true);expect(result.fragments.some(f=>f.content.includes(r.answer))).toBe(true);expect(result.fragments.every(f=>f.content.length<=1200)).toBe(true);}});
 it('un módulo sin caso específico no recibe un ejercicio genérico silencioso',()=>{expect(()=>buildMaterials({courses:[{centre:'Ficticio',course:'Ficticio',modules:['Tema desconocido sin ejercicio']}]})).toThrow('Falta un ejercicio específico');});
});
