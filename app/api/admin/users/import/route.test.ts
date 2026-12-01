import { beforeEach,describe,it,expect,vi } from 'vitest';
const state=vi.hoisted(()=>({session:null as any,preview:vi.fn(),import:vi.fn()}));
vi.mock('@/auth',()=>({auth:async()=>state.session}));
vi.mock('@/lib/users/bulk-import',async(importOriginal)=>{const actual=await importOriginal<typeof import('./../../../../../lib/users/bulk-import')>();return {...actual,previewUsers:state.preview,importUsers:state.import};});
// The service is mocked without invoking PostgreSQL.
vi.mock('@/db',()=>({db:{}}));
import { GET,POST } from './route';
const input={mode:'preview',centreId:'00000000-0000-4000-8000-000000000001',importId:'00000000-0000-4000-8000-000000000002',csv:'usuario,contrasena,nombre,perfil\nusuario,private-secret,Ana,alumno'};
const request=(data:unknown)=>new Request('http://localhost/api/admin/users/import',{method:'POST',body:JSON.stringify(data)});
beforeEach(()=>{vi.clearAllMocks();state.session={user:{id:'admin',role:'ADMIN'}};state.preview.mockResolvedValue({valid:true,total:1,rows:[]});state.import.mockResolvedValue({created:1,replayed:false});});
describe('API de importación CSV',()=>{
    it('exige administrador para plantilla, vista previa y creación',async()=>{for(const role of [null,'TEACHER','STUDENT']){state.session=role?{user:{id:'actor',role}}:null;expect((await GET()).status).toBe(role?403:401);expect((await POST(request(input))).status).toBe(role?403:401);expect((await POST(request({...input,mode:'import'}))).status).toBe(role?403:401);}expect(state.preview).not.toHaveBeenCalled();expect(state.import).not.toHaveBeenCalled();});
    it('ofrece una plantilla sin contraseñas predefinidas y sin caché compartida',async()=>{const r=await GET();const text=await r.text();expect(text).toContain('usuario;contrasena;nombre;perfil;curso');expect(text).toContain('alumno_ejemplo;;');expect(r.headers.get('cache-control')).toBe('private, no-store');});
    it('rechaza campos falsificados y peticiones inválidas',async()=>{expect((await POST(request({...input,actorId:'victim'}))).status).toBe(400);expect((await POST(request({...input,centreId:'invalid'}))).status).toBe(400);expect(state.import).not.toHaveBeenCalled();});
    it('revisa sin crear y transmite al servicio el autor autenticado',async()=>{expect((await POST(request(input))).status).toBe(200);expect(state.import).not.toHaveBeenCalled();expect((await POST(request({...input,mode:'import'}))).status).toBe(201);expect(state.import).toHaveBeenCalledWith('admin',expect.objectContaining({approve:false}));});
    it('devuelve errores de filas y permite reconocer un reintento ya aplicado',async()=>{state.preview.mockResolvedValue({valid:false,total:1,rows:[]});expect((await POST(request(input))).status).toBe(422);state.import.mockResolvedValue({created:1,replayed:true});expect((await POST(request({...input,mode:'import'}))).status).toBe(200);});
    it('no filtra errores internos ni contraseñas',async()=>{state.import.mockRejectedValue(Error('private-secret SQL error'));const r=await POST(request({...input,mode:'import'}));expect(r.status).toBe(503);expect(await r.text()).not.toContain('private-secret');});
    it('limita el cuerpo incluso sin Content-Length fiable',async()=>{const r=await POST(new Request('http://localhost/api/admin/users/import',{method:'POST',body:'x'.repeat(800000)}));expect(r.status).toBe(413);});
});
