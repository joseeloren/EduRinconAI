import {it,expect} from 'vitest';
import fs from 'node:fs';
import catalogue from '@/data/socratic-demos/manifest.json';
import original from '@/data/thematic-demos/manifest.json';
import {parseSocraticGuide,socraticStep} from './socratic';
import {extractFragments} from '@/lib/ingestion/extract';
import {answerText} from './policy';
it('las 24 guías conservan preguntas y cuatro ayudas sin copiar el solucionario',async()=>{
 for(const a of catalogue.assistants)for(const d of a.documents){
  const bytes=fs.readFileSync('data/socratic-demos/'+d.file),text=bytes.toString('utf8'),guide=parseSocraticGuide(text);
  expect(guide?.steps).toEqual(d.steps);expect(text.length).toBeLessThanOrEqual(1200);
  expect(text).not.toContain(original.assistants.find(x=>x.code===a.code)!.documents.find(x=>x.file===d.file)!.answer);
  const extracted=await extractFragments(d.file,bytes);expect(extracted.fragments).toHaveLength(1);expect(parseSocraticGuide(extracted.fragments[0].content)).not.toBeNull();
  expect(socraticStep(text,0)?.content).toBe(d.steps[0]);expect(socraticStep(text,1)?.content).toBe(d.steps[1]);expect(socraticStep(text,99)?.content).toBe(d.steps[3]);
 }
});
it('no convierte un solucionario normal en tutoría y rechaza guías incompletas',()=>{
 expect(parseSocraticGuide(fs.readFileSync('data/thematic-demos/pgc-02.txt','utf8'))).toBeNull();
 expect(parseSocraticGuide('MENTORIA_SOCRATIC_V1\nPregunta: ejercicio\nPaso 1: Esta es una solución directa.')).toBeNull();
});
it('presenta las pistas con escape de imágenes y enlaces, sin explicación inventada',()=>{
 const text=answerText('grounded',[{content:'¿Qué probarías primero? ![imagen](https://example.invalid)'} as any],'es','socratic-v1');
 expect(text).toContain('Pregunta o pista');expect(text).not.toContain('![imagen](');expect(text).not.toContain('Extractos verificados');
});
