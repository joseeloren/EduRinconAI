import {beforeEach,describe,it,expect,vi} from 'vitest';
const state=vi.hoisted(()=>({role:'TEACHER' as string|null}));
vi.mock('@/auth',()=>({auth:async()=>state.role?{user:{role:state.role}}:null}));
import {GET} from './route';
const request=(id:string)=>GET(new Request('http://localhost/api/guide/images/'+id),{params:Promise.resolve({id})});
beforeEach(()=>{state.role='TEACHER';});
describe('capturas privadas de la guía',()=>{
 it('exige sesión y excluye alumnado',async()=>{state.role=null;expect((await request('asistente')).status).toBe(401);state.role='STUDENT';expect((await request('asistente')).status).toBe(403);});
 it('sirve la imagen docente con caché privada y tipo explícito',async()=>{const r=await request('asistente');expect(r.status).toBe(200);expect(r.headers.get('content-type')).toBe('image/jpeg');expect(r.headers.get('cache-control')).toBe('private, no-store');expect(r.headers.get('vary')).toBe('Cookie');expect(Buffer.from(await r.arrayBuffer()).subarray(0,3).toString('hex')).toBe('ffd8ff');});
 it('impide el acceso directo docente a capturas administrativas',async()=>{expect((await request('administracion')).status).toBe(404);state.role='ADMIN';expect((await request('administracion')).status).toBe(200);});
 it('no permite rutas arbitrarias ni identificadores desconocidos',async()=>{state.role='ADMIN';for(const id of ['../user-guide','asistente.jpg','unknown'])expect((await request(id)).status).toBe(404);});
});
