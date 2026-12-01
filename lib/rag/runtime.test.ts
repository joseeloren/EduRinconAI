import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
beforeEach(()=>vi.stubEnv('RAG_SELECTION_TIMEOUT_MS',''));
afterEach(()=>vi.unstubAllEnvs());
import {selectionTimeoutMs} from './runtime';
describe('Plazo de selección documental',()=>{
 it('conserva el valor por defecto y permite cinco minutos',()=>{expect(selectionTimeoutMs(undefined)).toBe(60000);expect(selectionTimeoutMs('300000')).toBe(300000);});
 it('lee el plazo configurado en servidor',()=>{vi.stubEnv('RAG_SELECTION_TIMEOUT_MS','300000');expect(selectionTimeoutMs()).toBe(300000);});
 it('acota valores inválidos o excesivos',()=>{for(const v of ['NaN','0','-1','Infinity'])expect(selectionTimeoutMs(v)).toBe(60000);expect(selectionTimeoutMs('1')).toBe(1000);expect(selectionTimeoutMs('99999999')).toBe(1800000);});
});
