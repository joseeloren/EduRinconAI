import {afterEach,expect,it,vi} from 'vitest';
import fs from 'node:fs';
import {localVoices,localVoice,defaultLocalVoiceId} from './catalogue';
import {voiceFiles,voiceAvailable} from './config';
afterEach(()=>vi.restoreAllMocks());
it('conserva Davefx como valor histórico y separa los hablantes M/F de Sharvard',()=>{
 expect(localVoice()?.id).toBe(defaultLocalVoiceId);
 const female=voiceFiles('es_ES-sharvard-medium-female'),male=voiceFiles('es_ES-sharvard-medium-male');
 expect(female.model).toBe(male.model);expect(female.speakerId).toBe(1);expect(male.speakerId).toBe(0);
 expect(localVoices.filter(v=>v.gender==='female').map(v=>v.language)).toEqual(['es-ES','en-GB']);
});
it('no admite rutas, URLs ni voces no declaradas y exige archivos instalados',()=>{
 for(const id of ['../../secret','https://remote.invalid/model','unknown']){expect(localVoice(id)).toBeUndefined();expect(voiceAvailable(id)).toBe(false);expect(()=>voiceFiles(id)).toThrow();}
 vi.spyOn(fs,'existsSync').mockReturnValue(false);expect(voiceAvailable('en_GB-cori-medium')).toBe(false);
});
