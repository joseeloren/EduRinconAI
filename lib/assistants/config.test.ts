import { describe,it,expect,afterEach,vi } from 'vitest';
import { assistantConfigSchema,configurationPrompt } from './config';
import { modelOptions,allowedModel } from '@/lib/llm/providers';
afterEach(()=>vi.unstubAllEnvs());
describe('configuración y catálogo permitido',()=>{
 it('rechaza un catálogo con destinos inválidos sin publicarlos',()=>{vi.stubEnv('ASSISTANT_PROVIDERS_JSON',JSON.stringify([{id:'bad',label:'bad',baseURL:'file:///secret',models:[{id:'x',label:'x'}]}]));expect(()=>modelOptions()).toThrow();});
 it('solo publica nombres y revisiones, sin secretos ni destinos',()=>{vi.stubEnv('ASSISTANT_PROVIDERS_JSON',JSON.stringify([{id:'local',label:'Local',baseURL:'http://private.test/v1',apiKeyEnv:'PRIVATE_TEST_KEY',models:[{id:'model',label:'Modelo',revision:'digest-validado'}]}]));const options=modelOptions();expect(JSON.stringify(options)).not.toContain('private.test');expect(JSON.stringify(options)).not.toContain('PRIVATE_TEST_KEY');expect(allowedModel('local','model','digest-validado')).toBe(true);expect(allowedModel('local','model','otra')).toBe(false);expect(allowedModel('local','arbitrario')).toBe(false);});
 it('no admite claves, URLs ni un modo de recuperación arbitrario dentro de una ficha',()=>{expect(assistantConfigSchema.safeParse({providerURL:'http://forged',apiKey:'secret',retrievalMode:'enabled'}).success).toBe(false);});
 it('incluye finalidad y límites docentes como instrucciones de la versión',()=>{const prompt=configurationPrompt({systemPrompt:'BASE',purpose:'Objetivo',level:'Nivel',helpStyle:'Pistas',limitations:'Derivar',sourceNotes:'No fuentes'} as any);expect(prompt).toContain('BASE');expect(prompt).toContain('Finalidad: Objetivo');expect(prompt).toContain('Límites: Derivar');expect(prompt).toContain('no son documentos recuperados');});
});
