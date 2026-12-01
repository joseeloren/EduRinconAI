import { describe, expect, it, vi, beforeEach } from 'vitest';
const state = vi.hoisted(() => ({ user: null as any, validPassword: true, options: null as any,session:null as any }));
vi.mock('next-auth', () => ({
    default: (options: any) => { state.options = options; return { handlers: {}, auth: vi.fn(async()=>state.session), signIn: vi.fn(), signOut: vi.fn() }; },
    CredentialsSignin: class extends Error {},
}));
vi.mock('next-auth/providers/credentials', () => ({ default: (options: any) => options }));
vi.mock('@/db', () => ({ db: { query: { users: { findFirst: vi.fn(async () => state.user) } } } }));
vi.mock('bcryptjs', () => ({ default: { compare: vi.fn(async () => state.validPassword) } }));
import '@/auth';
import {auth,passwordChangeSession} from '@/auth';
import { ADMIN_USERNAME, registrationSchema, isApproved } from './registration';
const registration = { username: 'Alumno_1', password: 'contraseña-segura', name: 'Ana', role: 'STUDENT', centreId: '00000000-0000-4000-8000-000000000001', courseId: '00000000-0000-4000-8000-000000000002' };
beforeEach(() => { state.user = { id: 'user-id', name: 'Ana', email: 'ana@users.invalid', username: 'ana', role: 'STUDENT', approvalStatus: 'APPROVED', passwordHash: 'hash' }; state.validPassword = true; });
describe('registration policy', () => {
    it('normalizes usernames and accepts no email field', () => expect(registrationSchema.parse(registration).username).toBe('alumno_1'));
    it('reserves the administrator name, including case variants', () => expect(registrationSchema.safeParse({ ...registration, username: ' JOSEFRANCISCOLORENZO ' }).success).toBe(false));
    it('rejects self-registration as administrator', () => expect(registrationSchema.safeParse({ ...registration, role: 'ADMIN' }).success).toBe(false));
    it('rejects short passwords and invalid academic identifiers', () => {
        expect(registrationSchema.safeParse({ ...registration, password: '123' }).success).toBe(false);
        expect(registrationSchema.safeParse({ ...registration, courseId: 'inventado' }).success).toBe(false);
    });
    it('only authorizes the reserved approved administrator', () => {
        expect(isApproved({ username: ADMIN_USERNAME, role: 'ADMIN', approvalStatus: 'APPROVED' })).toBe(true);
        expect(isApproved({ username: 'otro', role: 'ADMIN', approvalStatus: 'APPROVED' })).toBe(false);
    });
});
describe('credentials and session approval', () => {
    const authorize = (username = 'ana', password = 'valid-password') => state.options.providers[0].authorize({ username, password });
    it('allows an approved account with a correct password', async () => expect(await authorize()).toMatchObject({ id: 'user-id', role: 'STUDENT' }));
    it.each(['PENDING', 'REJECTED'])('denies %s accounts even with a correct password', async approvalStatus => {
        state.user.approvalStatus = approvalStatus;
        await expect(authorize()).rejects.toMatchObject({ code: 'approval_required' });
    });
    it('rejects wrong passwords before disclosing approval state', async () => {
        state.validPassword = false; state.user.approvalStatus = 'PENDING'; expect(await authorize()).toBeNull();
    });
    it('rejects unknown users', async () => { state.user = null; expect(await authorize()).toBeNull(); });
    it('revokes an existing JWT when approval is withdrawn', async () => {
        state.user.approvalStatus = 'REJECTED';
        expect(await state.options.callbacks.jwt({ token: { id: 'user-id', role: 'STUDENT' } })).toBeNull();
    });
    it('rejects a deleted account session', async () => {
        state.user = null;
        expect(await state.options.callbacks.jwt({ token: { id: 'user-id' } })).toBeNull();
    });
    it('refreshes role changes from the database', async () => {
        state.user.role = 'TEACHER';
        expect(await state.options.callbacks.jwt({ token: { id: 'user-id', role: 'STUDENT' } })).toMatchObject({ role: 'TEACHER' });
    });
    it('revokes old sessions after a password change while accepting a fresh login',async()=>{
        state.user.sessionVersion=1;
        expect(await state.options.callbacks.jwt({token:{id:'user-id'}})).toBeNull();
        const user=await authorize();
        expect(await state.options.callbacks.jwt({token:{},user})).toMatchObject({id:'user-id',sessionVersion:1});
    });
    it('rejects a password change racing with login',async()=>{
        state.user.sessionVersion=0;const user=await authorize();state.user.sessionVersion=1;
        expect(await state.options.callbacks.jwt({token:{},user})).toBeNull();
    });
    it('refreshes the mandatory flag from the database, even for an old JWT',async()=>{
        state.user.mustChangePassword=true;
        expect(await state.options.callbacks.jwt({token:{id:'user-id',mustChangePassword:false}})).toMatchObject({mustChangePassword:true});
        state.user.role='TEACHER';
        expect(await state.options.callbacks.jwt({token:{id:'user-id'}})).toMatchObject({mustChangePassword:false});
    });
    it('restricts the session to password change until the requirement is cleared',async()=>{
        state.session={user:{id:'user-id',mustChangePassword:true}};
        expect(await auth()).toBeNull();expect(await passwordChangeSession()).toEqual(state.session);
        state.session.user.mustChangePassword=false;expect(await auth()).toEqual(state.session);
        state.session=null;expect(await auth()).toBeNull();
    });
});
