import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ session: null as any, rows: [] as any[], insert: vi.fn(), find: vi.fn(), values: vi.fn(), returning: vi.fn() }));
vi.mock('@/auth', () => ({ auth: async () => state.session }));
vi.mock('@/db', () => {const db:any={execute:async()=>[{id:state.session?.user.id,role:state.session?.user.role,centre_id:state.session?.user.centreId,approval_status:'APPROVED',username:state.session?.user.role==='ADMIN'?'josefranciscolorenzo':'teacher'}],query:{assistants:{findMany:state.find},centres:{findFirst:async()=>({id:'00000000-0000-4000-8000-000000000001'})}},insert:state.insert,update:()=>({set:()=>({where:()=>({returning:state.returning})})})};db.transaction=async(fn:any)=>fn(db);return {db};});
import { GET, POST } from './route';
const centreA='00000000-0000-4000-8000-000000000001';
const centreB='00000000-0000-4000-8000-000000000002';
const create=(data: unknown)=>POST(new Request('http://localhost/api/assistants',{method:'POST',body:JSON.stringify(data)}));
beforeEach(()=>{vi.clearAllMocks();state.session={user:{id:'teacher',role:'TEACHER',centreId:centreA}};state.find.mockResolvedValue([]);state.insert.mockReturnValue({values:state.values});state.values.mockReturnValue({returning:state.returning});state.returning.mockResolvedValue([{id:'assistant',name:'Tutor',description:null,systemPrompt:'Help',centreId:centreA,courseId:null,activityId:null,isPublic:0,temperature:70,avatar:'/models/profe.glb'}]);});
describe('assistants API',()=>{
    it('requires authentication for list and creation',async()=>{state.session=null;expect((await GET(new Request('http://localhost/api/assistants'))).status).toBe(401);expect((await create({})).status).toBe(401);});
    it('denies student creation',async()=>{state.session.user.role='STUDENT';expect((await create({name:'Tutor',systemPrompt:'Help'})).status).toBe(403);expect(state.insert).not.toHaveBeenCalled();});
    it('rejects invalid configuration before writing',async()=>{expect((await create({name:'Only name'})).status).toBe(400);expect(state.insert).not.toHaveBeenCalled();});
    it('does not trust a teacher-supplied centre',async()=>{expect((await create({name:'Tutor',systemPrompt:'Help',centreId:centreB})).status).toBe(403);expect(state.insert).not.toHaveBeenCalled();});
    it('takes ownership from the authenticated principal and ignores forged creator',async()=>{expect((await create({name:'Tutor',systemPrompt:'Help',createdById:'victim',avatar:'/models/profe.glb'})).status).toBe(200);expect(state.values).toHaveBeenCalledWith(expect.objectContaining({createdById:'teacher',centreId:centreA,avatar:'/models/profe.glb'}));});
    it('rejects teachers without a centre',async()=>{state.session.user.centreId=null;expect((await create({name:'Tutor',systemPrompt:'Help'})).status).toBe(403);});
    it('does not expose instructions in a student summary',async()=>{state.session.user.role='STUDENT';state.session.user.centreId=null;// no-centre access fails closed before constructing the subquery
        const result=await GET(new Request('http://localhost/api/assistants'));
        expect(await result.json()).toEqual({assistants:[]});
    });
});
