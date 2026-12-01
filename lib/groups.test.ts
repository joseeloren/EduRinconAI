import { describe, it, expect } from 'vitest';
import { curriculumInput } from './curriculum/input';
const id='10000000-0000-4000-8000-000000000001';
describe('contratos curriculares y de grupos',()=>{
    it('rechaza fechas imposibles y campos de autorización inyectados',()=>{
        expect(curriculumInput.safeParse({kind:'period',name:'Curso',centreId:id,startsOn:'2026-02-30',endsOn:'2026-06-30'}).success).toBe(false);
        expect(curriculumInput.safeParse({kind:'group',name:'Grupo',courseId:id,periodId:id,centreId:id,createdById:id}).success).toBe(false);
    });
    it('no permite mover un grupo ni utilizar identificadores inválidos',()=>{
        expect(curriculumInput.safeParse({kind:'groupState',id,courseId:id,isActive:true}).success).toBe(false);
        expect(curriculumInput.safeParse({kind:'member',id:'invalid',userId:id}).success).toBe(false);
    });
    it('exige una decisión explícita y booleana para activar un grupo',()=>{
        expect(curriculumInput.safeParse({kind:'groupState',id,isActive:'true'}).success).toBe(false);
        expect(curriculumInput.safeParse({kind:'groupState',id,isActive:false}).success).toBe(true);
    });
    it('acepta fechas reales, nombres acotados y operaciones de retirada',()=>{
        expect(curriculumInput.safeParse({kind:'period',name:'2026',centreId:id,startsOn:'2026-09-01',endsOn:'2027-06-30'}).success).toBe(true);
        expect(curriculumInput.safeParse({kind:'module',name:'a'.repeat(121),courseId:id}).success).toBe(false);
        expect(curriculumInput.parse({kind:'member',id,userId:id,remove:true})).toMatchObject({remove:true});
    });
});
