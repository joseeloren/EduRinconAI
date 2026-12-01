import { beforeEach, describe, expect, it, vi } from 'vitest';
const state=vi.hoisted(()=>({session:null as any,insert:vi.fn(),update:vi.fn(),select:vi.fn(),values:vi.fn(),returning:vi.fn(),set:vi.fn(),where:vi.fn()}));
vi.mock('@/auth',()=>({auth:async()=>state.session}));
vi.mock('@/db',()=>({db:{insert:state.insert,update:state.update,select:state.select}}));
import { POST, PATCH } from './route';
const request=(data:unknown)=>new Request('http://localhost/api/admin/incidents',{method:'POST',body:JSON.stringify(data)});
beforeEach(()=>{vi.clearAllMocks();state.session={user:{id:'admin',role:'ADMIN'}};state.insert.mockReturnValue({values:state.values});state.values.mockReturnValue({returning:state.returning});state.returning.mockResolvedValue([{id:'incident'}]);state.update.mockReturnValue({set:state.set});state.set.mockReturnValue({where:state.where});state.where.mockReturnValue({returning:state.returning});});
describe('incidencias operativas',()=>{
    it('deniega escrituras sin administrador',async()=>{for(const role of ['TEACHER','STUDENT',null]){state.session=role?{user:{id:'actor',role}}:null;expect((await POST(request({title:'Fallo',description:'Descripción'}))).status).toBe(403);}expect(state.insert).not.toHaveBeenCalled();});
    it('rechaza suplantación de autor y campos fuera de contrato',async()=>{expect((await POST(request({title:'Fallo',description:'Descripción',createdById:'victim'}))).status).toBe(400);expect(state.insert).not.toHaveBeenCalled();});
    it('toma el autor de sesión y no permite tamaños excesivos',async()=>{expect((await POST(request({title:'Fallo',description:'Descripción'}))).status).toBe(201);expect(state.values).toHaveBeenCalledWith({title:'Fallo',description:'Descripción',createdById:'admin'});expect((await POST(request({title:'a'.repeat(161),description:'Descripción'}))).status).toBe(400);});
    it('solo resuelve una incidencia abierta y exige una resolución',async()=>{expect((await PATCH(request({id:'invalid',resolution:''}))).status).toBe(400);expect((await PATCH(request({id:'00000000-0000-4000-8000-000000000001',resolution:'Servicio reiniciado y comprobado'}))).status).toBe(200);expect(state.set).toHaveBeenCalledWith(expect.objectContaining({status:'RESOLVED',resolution:'Servicio reiniciado y comprobado'}));state.returning.mockResolvedValue([]);expect((await PATCH(request({id:'00000000-0000-4000-8000-000000000001',resolution:'Segunda resolución'}))).status).toBe(409);});
    it('no revela errores internos',async()=>{state.returning.mockRejectedValue(Error('postgresql://private:secret@host'));const r=await POST(request({title:'Fallo',description:'Descripción'}));expect(r.status).toBe(503);expect(await r.text()).not.toContain('secret');});
});
