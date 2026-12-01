import {createHash} from 'node:crypto';
import {beforeEach,expect,it,vi} from 'vitest';
const state=vi.hoisted(()=>({source:'omnivoice',voice:'omni-es-female',owned:true,ready:true,approved:true,actor:{id:'00000000-0000-4000-8000-000000000001',role:'TEACHER',centreId:'00000000-0000-4000-8000-000000000002'},synthesize:vi.fn()}));
const text='Una pregunta sintética de hardware.';
vi.mock('@/auth',()=>({auth:async()=>({user:state.actor})}));
vi.mock('@/lib/auth/access',()=>({validId:()=>true,ownedChat:async()=>state.owned?{assistantVersionId:'version-own',assistantId:'assistant-own'}:null}));
vi.mock('@/lib/auth/registration',()=>({isApproved:()=>state.approved}));
vi.mock('@/db',()=>({db:{query:{users:{findFirst:async()=>state.actor},assistantVersions:{findFirst:async()=>({config:{avatarPresentation:{voiceSource:state.source,voiceId:state.voice}}})}},select:()=>({from:()=>({where:()=>({orderBy:()=>({limit:async()=>[{content:'Una pregunta sintética de hardware.'}]})})})})}}));
vi.mock('@/lib/tts/omni-client',()=>({omniReady:async()=>state.ready,runOmni:(...args:any[])=>state.synthesize(...args)}));
vi.mock('@/lib/inference/media-queue',()=>({MediaQueueError:class extends Error{},closeMediaPool:async()=>{},withMediaSlot:async(_kind:any,signal:any,run:any,options:any)=>{await options.guard();return run(signal);}}));
import {POST} from '@/app/api/voice/route';
const request=(extra={})=>new Request('http://local.test/api/voice',{method:'POST',headers:{Origin:'http://local.test','Content-Type':'application/json'},body:JSON.stringify({chatId:'00000000-0000-4000-8000-000000000003',hash:createHash('sha256').update(text).digest('hex'),chunk:0,rate:1,...extra})});
beforeEach(()=>{state.source='omnivoice';state.voice='omni-es-female';state.owned=true;state.ready=true;state.approved=true;state.synthesize.mockReset();state.synthesize.mockResolvedValue(Buffer.from('synthetic-wave'));});
it('la API resuelve la voz desde la ficha del chat y conserva WAV privado',async()=>{
 const response=await POST(request());expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toBe('private, no-store');expect(state.synthesize.mock.calls[0][3]).toBe('omni-es-female');
});
it('el cliente no puede elegir otro motor, voz, prompt o grabación',async()=>{
 for(const extra of [{voiceId:'omni-en-male'},{source:'omnivoice'},{text:'Texto no guardado'},{ref_audio:'file.wav'},{instruct:'arbitrary'}])expect((await POST(request(extra))).status).toBe(400);
 expect(state.synthesize).not.toHaveBeenCalled();
});
it('sin propiedad o aprobación no envía texto al servicio',async()=>{
 state.owned=false;expect((await POST(request())).status).toBe(404);state.owned=true;state.approved=false;expect((await POST(request())).status).toBe(404);expect(state.synthesize).not.toHaveBeenCalled();
});
it('ficha de navegador y perfil ajeno al catálogo no pueden pedir OmniVoice',async()=>{
 state.source='browser';expect((await POST(request())).status).toBe(422);state.source='omnivoice';state.voice='../../unknown';expect((await POST(request())).status).toBe(503);expect(state.synthesize).not.toHaveBeenCalled();
});
it('servicio caído no sustituye voces ni sintetiza mensajes no guardados',async()=>{
 state.ready=false;expect((await POST(request())).status).toBe(503);state.ready=true;
 expect((await POST(request({hash:'0'.repeat(64)}))).status).toBe(404);expect(state.synthesize).not.toHaveBeenCalled();
});
