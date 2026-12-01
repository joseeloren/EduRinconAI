import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ session: null as any, user: { id: '00000000-0000-4000-8000-000000000001', username: 'ana', role: 'TEACHER' } as any, set: vi.fn() }));
vi.mock('@/auth', () => ({ auth: vi.fn(async () => mocks.session) }));
vi.mock('@/db', () => ({ db: {
    query: { users: { findFirst: vi.fn(async () => mocks.user) } },
    update: vi.fn(() => ({ set: mocks.set })),
} }));
import { PATCH } from './route';
const patch = (data: unknown) => PATCH(new Request('http://localhost/api/users', { method: 'PATCH', body: JSON.stringify(data) }));
const data = { id: '00000000-0000-4000-8000-000000000001', approvalStatus: 'APPROVED' };
beforeEach(() => { vi.clearAllMocks(); mocks.session = { user: { role: 'ADMIN' } }; mocks.user = { id: data.id, username: 'ana', role: 'TEACHER' }; mocks.set.mockReturnValue({ where: vi.fn(async () => []) }); });
it.each([null, 'STUDENT', 'TEACHER'])('blocks approval by %s', async role => { mocks.session = role ? { user: { role } } : null; expect((await patch(data)).status).toBe(403); expect(mocks.set).not.toHaveBeenCalled(); });
it('allows the administrator to approve a user', async () => { expect((await patch(data)).status).toBe(200); expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining({ approvalStatus: 'APPROVED' })); });
it('protects the administrator from rejection', async () => { mocks.user.role = 'ADMIN'; mocks.user.username = 'josefranciscolorenzo'; expect((await patch({ ...data, approvalStatus: 'REJECTED' })).status).toBe(400); expect(mocks.set).not.toHaveBeenCalled(); });
it('rejects invalid approval states', async () => { expect((await patch({ ...data, approvalStatus: 'anything' })).status).toBe(400); });
