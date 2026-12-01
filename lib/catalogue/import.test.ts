import { describe,expect,it } from 'vitest';
import source from '@/data/mentoria-catalogue.json';
import { catalogueKey,catalogueRows,uniqueCatalogueMatch } from './import';

describe('catálogo confirmado de MentorIA-FP',()=>{
    it('prepara cuatro centros y doce opciones sin inventar cursos desconocidos',()=>{
        const rows=catalogueRows(source);
        expect(rows).toHaveLength(4);
        expect(rows.flatMap(c=>c.courses)).toHaveLength(12);
        expect(rows.find(c=>c.name==='IES El Rincón')?.courses).toEqual(['CFGM Sistemas Microinformáticos y Redes (SMR)']);
        expect(rows.find(c=>c.name==='CIFP San Cristóbal')?.courses).toEqual(['CFGS Dirección en Cocina']);
    });
    it('conserva primero/segundo y modalidades donde están documentados',()=>{
        const mesa=catalogueRows(source).find(c=>c.name==='IES Mesa y López')!;
        expect(mesa.courses).toHaveLength(8);
        expect(mesa.courses).toContain('1º CFGS Administración y Finanzas — Presencial');
        expect(mesa.courses).toContain('2º CFGS Administración y Finanzas — Semipresencial');
    });
    it('reutiliza nombres equivalentes por tildes, mayúsculas y puntuación',()=>{
        const existing={id:'existing',name:'I.E.S. EL RINCON'};
        expect(uniqueCatalogueMatch([existing],'IES El Rincón')).toBe(existing);
        expect(catalogueKey(' CIFP SAN CRISTÓBAL ')).toBe(catalogueKey('CIFP San Cristobal'));
    });
    it('rechaza equivalencias ambiguas y entradas duplicadas',()=>{
        expect(()=>uniqueCatalogueMatch([{name:'El Rincón'},{name:'el rincon'}],'El Rincón')).toThrow();
        expect(()=>catalogueRows({centres:[source.centres[0],source.centres[0]]})).toThrow();
    });
    it('rechaza nombres excesivos y años no documentables en el contrato',()=>{
        const input=structuredClone(source);input.centres[0].name='x'.repeat(121);
        expect(()=>catalogueRows(input)).toThrow();
        expect(()=>catalogueRows({centres:[{name:'Centro',cycles:[{name:'Ciclo',level:'CFGS',modality:null,years:[3]}]}]})).toThrow();
    });
});
