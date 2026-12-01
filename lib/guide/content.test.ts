import { describe, it, expect } from 'vitest';
import { canReadGuide, getGuide, guideMarkdown,guideHtml,guideImage } from './content';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

describe('guía por perfil', () => {
    it('reserva el gráfico y métricas RTX a administración y explica el uso del modelo a docentes',()=>{expect(guideImage('TEACHER','rtx-mixta')).toBeNull();expect(guideImage('ADMIN','rtx-mixta')).not.toBeNull();expect(guideMarkdown('TEACHER')).not.toContain('Ensayo mixto de 25 alumnos');expect(guideImage('TEACHER','rtx-carga')).toBeNull();expect(guideImage('ADMIN','rtx-carga')).not.toBeNull();expect(guideMarkdown('TEACHER')).not.toContain('11 475 solicitudes');expect(guideMarkdown('ADMIN')).toContain('11 475 solicitudes');expect(guideMarkdown('TEACHER')).toContain('Usar el modelo del servidor RTX en una nueva versión');});
    it('restringe los pasos del comparador técnico a administración',()=>{
        expect(guideMarkdown('ADMIN')).toContain('npm run inference:compare -- --run');
        expect(guideMarkdown('TEACHER')).not.toContain('npm run inference:compare -- --run');
        expect(guideMarkdown('TEACHER')).toContain('El responsable técnico puede ejecutar además el comparador local sintético');
    });
    it('excluye alumnado y sesiones ausentes', () => {
        expect(canReadGuide('STUDENT')).toBe(false);
        expect(canReadGuide(undefined)).toBe(false);
        expect(canReadGuide('TEACHER')).toBe(true);
    });
    it('reserva las instrucciones administrativas al administrador', () => {
        expect(getGuide('TEACHER').sections.every(s => s.audience !== 'admin')).toBe(true);
        expect(getGuide('ADMIN').sections.some(s => s.id === 'administracion')).toBe(true);
        expect(guideMarkdown('TEACHER')).not.toContain('## Administrar centros, cursos y cuentas');
        expect(guideMarkdown('ADMIN')).toContain('## Administrar centros, cursos y cuentas');
    });
    it('mantiene las funciones docentes y sus límites en ambas guías', () => {
        for (const role of ['TEACHER', 'ADMIN'] as const) {
            expect(guideMarkdown(role)).toContain('## Documentos del asistente');
            expect(guideMarkdown(role)).toContain('Consulta documental, fuentes y abstención');
            expect(guideMarkdown(role)).toContain('Fuentes obligatorias');
            expect(guideMarkdown(role)).not.toContain('pendiente de activación');
        }
    });
    it('incluye solo capturas autorizadas, con huella, alternativa y versión de origen',()=>{
        const teacher=getGuide('TEACHER').sections.flatMap(s=>s.images??[]),admin=getGuide('ADMIN').sections.flatMap(s=>s.images??[]);
        expect(teacher).toHaveLength(10);expect(admin).toHaveLength(14);
        for(const image of admin){const asset=guideImage('ADMIN',image.id)!;expect(asset.bytes.subarray(0,3).toString('hex')).toBe('ffd8ff');expect(image.alt.length).toBeGreaterThan(10);expect(image.caption).toMatch(/ficticio|Laboratorio gráfico/);expect(['0.1.39','0.1.40','0.1.41','0.1.43','0.1.46','0.1.73','0.1.79','0.1.85','0.1.86','0.1.88']).toContain(image.capturedVersion);}
        expect(guideImage('TEACHER','administracion')).toBeNull();expect(guideImage('ADMIN','../administracion')).toBeNull();expect(guideImage('ADMIN','missing')).toBeNull();
    });
    it('exporta HTML autónomo, sin scripts ni imágenes remotas, y Markdown incrustado por perfil',()=>{
        for(const role of ['TEACHER','ADMIN'] as const){const html=guideHtml(role),md=guideMarkdown(role),n=role==='ADMIN'?14:10;expect((html.match(/<img /g)??[])).toHaveLength(n);expect((md.match(/data:image\/jpeg;base64,/g)??[])).toHaveLength(n);expect(html).toContain('<html lang="es">');expect(html).toContain('default-src');expect(html).not.toContain('<script');expect(html).not.toMatch(/<img[^>]*src="https?:/);expect(html).toContain('break-inside:avoid');}
        expect(guideHtml('TEACHER')).not.toContain('Gestión administrativa de centros y cursos');
        expect(guideHtml('ADMIN')).toContain('Gestión administrativa de centros y cursos');
    });
});

it('bloquea una entrega sin revisión y detecta cambios posteriores en la guía', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'mentor-guide-'));
    try {
        mkdirSync(path.join(dir, 'scripts')); mkdirSync(path.join(dir, 'data'));
        for (const name of ['guide-review.mjs', 'bump-version.mjs']) copyFileSync(path.resolve('scripts', name), path.join(dir, 'scripts', name));
        const write = (name: string, value: unknown) => writeFileSync(path.join(dir, name), JSON.stringify(value));
        write('package.json', {version:'1.0.0'});
        write('package-lock.json', {version:'1.0.0',packages:{'':{version:'1.0.0'}}});
        write('data/changelog.json', [{version:'1.0.0',date:'2026-10-15',changes:['Inicial']}]);
        const guide = {sections:[{id:'inicio',audience:'common',title:'Inicio',body:'Contenido'}]};
        write('data/user-guide.json', guide);
        const run = (script: string, ...args: string[]) => spawnSync(process.execPath, [path.join(dir,'scripts',script), ...args], {encoding:'utf8'});
        expect(run('bump-version.mjs','Cambio').status).not.toBe(0);
        expect(run('guide-review.mjs','Instrucciones revisadas').status).toBe(0);
        expect(run('bump-version.mjs','Cambio').status).toBe(0);
        expect(JSON.parse(readFileSync(path.join(dir,'package.json'),'utf8')).version).toBe('1.0.1');
        expect(run('bump-version.mjs','--check').status).toBe(0);
        guide.sections[0].body='Contenido nuevo sin revisar'; write('data/user-guide.json',guide);
        expect(run('bump-version.mjs','--check').status).not.toBe(0);
        expect(run('bump-version.mjs','Otro cambio').status).not.toBe(0);
    } finally { rmSync(dir, {recursive:true,force:true}); }
});

it('bloquea la entrega si una captura cambia después de la revisión',()=>{
    const dir=mkdtempSync(path.join(tmpdir(),'mentor-guide-images-'));
    try{
        mkdirSync(path.join(dir,'scripts'));mkdirSync(path.join(dir,'data','guide-images'),{recursive:true});
        for(const name of ['guide-review.mjs','bump-version.mjs'])copyFileSync(path.resolve('scripts',name),path.join(dir,'scripts',name));
        const write=(name:string,value:unknown)=>writeFileSync(path.join(dir,name),JSON.stringify(value));
        write('package.json',{version:'1.0.0'});write('package-lock.json',{version:'1.0.0',packages:{'':{version:'1.0.0'}}});write('data/changelog.json',[{version:'1.0.0',date:'2026-10-15',changes:['Inicial']}]);
        const image=getGuide('TEACHER').sections.flatMap(s=>s.images??[])[0];
        write('data/user-guide.json',{sections:[{id:'inicio',title:'Inicio',audience:'common',body:'Ejemplo',images:[image]}]});
        const imagePath=path.join(dir,'data','guide-images',image.id+'.jpg');copyFileSync(path.resolve('data','guide-images',image.id+'.jpg'),imagePath);
        const run=(script:string,...args:string[])=>spawnSync(process.execPath,[path.join(dir,'scripts',script),...args],{encoding:'utf8'});
        expect(run('guide-review.mjs','Captura revisada').status).toBe(0);expect(run('bump-version.mjs','Guía ilustrada').status).toBe(0);expect(run('bump-version.mjs','--check').status).toBe(0);
        const bytes=readFileSync(imagePath);bytes[bytes.length-1]^=1;writeFileSync(imagePath,bytes);expect(run('bump-version.mjs','--check').status).not.toBe(0);
    }finally{rmSync(dir,{recursive:true,force:true});}
});
