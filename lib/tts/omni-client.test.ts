import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {omniConfiguration,omniReady,runOmni} from './omni-client';
beforeEach(()=>{vi.stubEnv('OMNIVOICE_ENABLED','1');vi.stubEnv('OMNIVOICE_URL','http://127.0.0.1:8091');vi.stubEnv('OMNIVOICE_API_KEY','synthetic-test-key-0000000000000000');});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it('el destino solo procede de configuración privada y permanece en loopback',()=>{
 expect(omniConfiguration()?.url).toBe('http://127.0.0.1:8091');
 for(const url of ['https://remote.invalid','http://localhost:8091','http://user:secret@127.0.0.1:8091','http://127.0.0.1:8091/path','file:///model']){vi.stubEnv('OMNIVOICE_URL',url);expect(omniConfiguration()).toBeNull();}
});
it('deshabilitado o sin clave no realiza peticiones',async()=>{
 const request=vi.fn();vi.stubGlobal('fetch',request);vi.stubEnv('OMNIVOICE_ENABLED','0');expect(await omniReady()).toBe(false);expect(request).not.toHaveBeenCalled();
});
it('disponibilidad no sigue redirecciones ni implica síntesis',async()=>{
 const request=vi.fn().mockResolvedValue(Response.json({engine:'omnivoice',ready:true}));vi.stubGlobal('fetch',request);
 expect(await omniReady()).toBe(true);expect(request.mock.calls[0][1].redirect).toBe('error');expect(request.mock.calls[0][0]).toContain('/health');
});
it('envía solo el perfil autorizado y acepta WAV acotado',async()=>{
 const wav=Buffer.alloc(48);wav.write('RIFF');wav.write('WAVE',8);
 const request=vi.fn().mockResolvedValue(new Response(wav,{headers:{'Content-Type':'audio/wav'}}));vi.stubGlobal('fetch',request);
 expect(await runOmni('Prueba',1,new AbortController().signal,'omni-es-female')).toEqual(wav);
 expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({text:'Prueba',rate:1,voiceId:'omni-es-female'});
});
it('fallos de voz, respuestas inválidas y exceso de audio no cambian a otro proveedor',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('busy',{status:429})));
 await expect(runOmni('Prueba',1,new AbortController().signal,'omni-es-male')).rejects.toThrow('VOICE_QUEUE_FULL');
 vi.mocked(fetch).mockResolvedValueOnce(new Response(null,{status:504}));
 await expect(runOmni('Prueba',1,new AbortController().signal,'omni-es-male')).rejects.toMatchObject({name:'TimeoutError'});
 vi.mocked(fetch).mockResolvedValueOnce(new Response('invalid',{headers:{'Content-Type':'audio/wav'}}));
 await expect(runOmni('Prueba',1,new AbortController().signal,'omni-es-male')).rejects.toThrow('VOICE_FAILED');
 vi.mocked(fetch).mockResolvedValueOnce(new Response(new Uint8Array(8*1024*1024+1),{headers:{'Content-Type':'audio/wav'}}));
 await expect(runOmni('Prueba',1,new AbortController().signal,'omni-es-male')).rejects.toThrow('VOICE_AUDIO_LIMIT');
});
it('solo el servidor puede proporcionar una referencia para un identificador personal',async()=>{
 const wav=Buffer.alloc(48);wav.write('RIFF');wav.write('WAVE',8);const request=vi.fn().mockResolvedValue(new Response(wav,{headers:{'Content-Type':'audio/wav'}}));vi.stubGlobal('fetch',request);
 const reference={audio:'private',sha256:'a'.repeat(64),transcript:'Referencia privada.',language:'es'};
 await expect(runOmni('Prueba',1,new AbortController().signal,'personal:00000000-0000-4000-8000-000000000001')).rejects.toThrow('VOICE_UNAVAILABLE');
 await expect(runOmni('Prueba',1,new AbortController().signal,'omni-es-female',reference)).rejects.toThrow('VOICE_UNAVAILABLE');expect(request).not.toHaveBeenCalled();
 await runOmni('Prueba',1,new AbortController().signal,'personal:00000000-0000-4000-8000-000000000001',reference);expect(JSON.parse(request.mock.calls[0][1].body).reference).toEqual(reference);
});
