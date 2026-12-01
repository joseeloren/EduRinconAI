import {describe,it,expect} from 'vitest';
import {boundedBody} from './body';
describe('Límite de cuerpo antes de JSON y multipart',()=>{
 it('rechaza tamaño declarado sin consumir el cuerpo',async()=>{const request=new Request('http://localhost',{method:'POST',headers:{'content-length':'1000'},body:'x'});await expect(boundedBody(request,8)).rejects.toThrow('REQUEST_TOO_LARGE');expect(request.bodyUsed).toBe(false);});
 it('acota transferencias por fragmentos sin Content-Length',async()=>{let cancelled=false;const stream=new ReadableStream<Uint8Array>({pull(c){c.enqueue(Buffer.from('12345678'));},cancel(){cancelled=true;}});const request=new Request('http://localhost',{method:'POST',body:stream,duplex:'half'} as any);await expect(boundedBody(request,10)).rejects.toThrow('REQUEST_TOO_LARGE');expect(cancelled).toBe(true);});
 it('acepta exactamente el límite y cuerpos vacíos',async()=>{expect((await boundedBody(new Request('http://localhost',{method:'POST',body:'12345678'}),8)).toString()).toBe('12345678');expect((await boundedBody(new Request('http://localhost'),8)).length).toBe(0);});
});
