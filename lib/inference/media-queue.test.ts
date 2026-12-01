import {afterEach,describe,expect,it,vi} from 'vitest';
import {mediaQueueConfig,reserveBefore} from './media-queue';
afterEach(()=>{vi.unstubAllEnvs();vi.useRealTimers();});
describe('admisión multimedia',()=>{
    it('permite el perfil RTX y limita configuraciones inválidas',()=>{
        vi.stubEnv('OCR_CONCURRENCY','4');vi.stubEnv('OCR_QUEUE_LIMIT','32');vi.stubEnv('OCR_QUEUE_WAIT_MS','120000');
        expect(mediaQueueConfig('OCR')).toEqual({workers:4,capacity:32,waitMs:120000});
        vi.stubEnv('TTS_CONCURRENCY','999');vi.stubEnv('TTS_QUEUE_LIMIT','-1');vi.stubEnv('TTS_QUEUE_WAIT_MS','Infinity');
        expect(mediaQueueConfig('VOICE')).toEqual({workers:1,capacity:32,waitMs:120000});
    });
    it('devuelve una conexión que llega después de cancelar la espera',async()=>{
        let deliver!:(value:{release:()=>void})=>void;const connection={release:vi.fn()},controller=new AbortController();
        const pending=reserveBefore(()=>new Promise<{release:()=>void}>(resolve=>{deliver=resolve;}),controller.signal,1000,'OCR');
        await Promise.resolve();controller.abort();await expect(pending).rejects.toMatchObject({code:'OCR_CANCELLED',status:499});
        deliver(connection);await vi.waitFor(()=>expect(connection.release).toHaveBeenCalledOnce());
    });
    it('acota también el tiempo anterior a disponer de conexión',async()=>{
        vi.useFakeTimers();let deliver!:(value:{release:()=>void})=>void;const connection={release:vi.fn()};
        const pending=reserveBefore(()=>new Promise<{release:()=>void}>(resolve=>{deliver=resolve;}),new AbortController().signal,1000,'VOICE');
        const result=expect(pending).rejects.toMatchObject({code:'VOICE_WAIT_TIMEOUT',status:504});
        await vi.advanceTimersByTimeAsync(1001);await result;deliver(connection);await vi.waitFor(()=>expect(connection.release).toHaveBeenCalledOnce());
    });
    it('no reserva si la petición ya estaba cancelada ni expone el error de conexión',async()=>{
        const reserve=vi.fn(),controller=new AbortController();controller.abort();
        await expect(reserveBefore(reserve,controller.signal,1000,'OCR')).rejects.toMatchObject({code:'OCR_CANCELLED'});expect(reserve).not.toHaveBeenCalled();
        await expect(reserveBefore(()=>{throw Error('private connection');},new AbortController().signal,1000,'OCR')).rejects.toMatchObject({code:'OCR_UNAVAILABLE'});
    });
});

