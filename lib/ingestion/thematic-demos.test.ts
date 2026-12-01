import {describe,it,expect} from 'vitest';
import fs from 'node:fs';import {createHash} from 'node:crypto';
const catalogue=JSON.parse(fs.readFileSync('data/thematic-demos/manifest.json','utf8'));
describe('tres demostraciones temáticas',()=>{
 it('mantiene 24 fuentes originales íntegras y preguntas con solución dentro de un fragmento',()=>{
  expect(catalogue.assistants).toHaveLength(3);const files=new Set();
  for(const a of catalogue.assistants){expect(a.documents).toHaveLength(8);for(const d of a.documents){expect(files.has(d.file)).toBe(false);files.add(d.file);const bytes=fs.readFileSync('data/thematic-demos/'+d.file),text=bytes.toString('utf8');expect(createHash('sha256').update(bytes).digest('hex')).toBe(d.sha256);expect(text.startsWith('MATERIAL SINTÉTICO DE PRUEBA')).toBe(true);expect(text.length).toBeLessThan(1200);expect(text).toContain(d.question);expect(text).toContain(d.answer);}}
  expect(files.size).toBe(24);
 });
 it('los cinco asientos sencillos equilibran Debe y Haber',()=>{
  const docs=catalogue.assistants.find((a:any)=>a.code==='pgc').documents;
  for(const d of docs.slice(1,6)){const m=d.answer.match(/Debe: .*?, (\d+) euros\. Haber: .*?, (\d+) euros/);expect(m,d.file).not.toBeNull();expect(Number(m[1])).toBe(Number(m[2]));expect(Number(m[1])).toBeGreaterThan(0);}
 });
 it('contrasta las soluciones numéricas de los casos ficticios',()=>{
  const cases:Record<string,number>={'pgc-07.txt':5000-2000,'pgc-08.txt':1000+350-200,'hardware-03.txt':4+4,'hardware-04.txt':256-180,'hardware-07.txt':10-8,'hardware-08.txt':16*8,'manchester-07.txt':2+3};
  for(const a of catalogue.assistants)for(const d of a.documents)if(d.file in cases){const expected=cases[d.file];expect(d.answer).toMatch(new RegExp('(?:^|\\D)'+expected+'(?:\\D|$)'));}
 });
 it('delimita las simplificaciones contables y la simulación sin algoritmos clínicos',()=>{
  const pgc=catalogue.assistants.find((a:any)=>a.code==='pgc'),mts=catalogue.assistants.find((a:any)=>a.code==='manchester');
  expect(pgc.limits).toContain('no una exención');expect(mts.limits).toContain('No asigna colores a personas');expect(mts.limits).toContain('no reproduce discriminadores');expect(mts.documents.at(-1).answer).toContain('no valora pacientes');
 });
});
