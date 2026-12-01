import { beforeEach, describe, expect, it, vi } from 'vitest';
const state=vi.hoisted(()=>({session:null as any,status:vi.fn()}));
vi.mock('@/auth',()=>({auth:async()=>state.session}));
vi.mock('@/lib/operations/status',()=>({getOperations:state.status}));
import { GET } from './route';
beforeEach(()=>{vi.clearAllMocks();state.session=null;state.status.mockResolvedValue({checks:[],version:'test'});});
describe('estado operativo',()=>{
    it('no consulta servicios ni expone métricas a otros perfiles',async()=>{for(const role of [null,'TEACHER','STUDENT']){state.session=role?{user:{role}}:null;expect((await GET()).status).toBe(403);}expect(state.status).not.toHaveBeenCalled();});
    it('entrega información privada al administrador sin caché compartida',async()=>{state.session={user:{role:'ADMIN'}};const r=await GET();expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toBe('private, no-store');});
});
