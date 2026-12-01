import {expect,it} from 'vitest';
import {defaultPresentation} from '@/lib/avatars/config';
import {resolveAssistantPresentation,voiceSelectionChanged} from './assistant-voice';
it('editar permite cambiar fuente, perfil y velocidad sin modificar la configuración anterior',()=>{
 const previous={...defaultPresentation,voiceSource:'piper' as const,voiceId:'en_GB-cori-medium',voiceRate:.75};
 const next={...previous,voiceSource:'omnivoice' as const,voiceId:'omni-es-female',voiceRate:1.25};
 expect(resolveAssistantPresentation(next,previous)).toEqual(next);
 expect(previous).toMatchObject({voiceSource:'piper',voiceId:'en_GB-cori-medium',voiceRate:.75});
 expect(voiceSelectionChanged(next,previous)).toBe(true);
});
it('una actualización que omite presentación conserva la voz; retirar el avatar no la borra',()=>{
 const previous={...defaultPresentation,voiceSource:'piper' as const,voiceId:'en_GB-cori-medium'};
 expect(resolveAssistantPresentation(undefined,previous)).toBe(previous);
 expect(resolveAssistantPresentation(null,previous)).toMatchObject({model:'none',voiceSource:'piper',voiceId:'en_GB-cori-medium'});
 expect(resolveAssistantPresentation(null,null)).toBeNull();
});
it('editar un legado permite elegir otra voz explícitamente y guardar sin cambios no requiere motor disponible',()=>{
 const next={...defaultPresentation,voiceSource:'piper' as const};
 expect(resolveAssistantPresentation(next,null)).toEqual(next);
 expect(voiceSelectionChanged(next,null)).toBe(true);
 expect(voiceSelectionChanged({...next,voiceRate:1.5},next)).toBe(false);
});
