import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ course: null as any, values: vi.fn(), rows: [{ id: 'new-user' }] as any[], hash: vi.fn(async () => 'secure-hash') }));
vi.mock('@/db', () => ({ db: {
    query: { courses: { findFirst: vi.fn(async () => mocks.course) } },
    insert: vi.fn(() => ({ values: mocks.values })),
} }));
vi.mock('bcryptjs', () => ({ default: { hash: mocks.hash } }));
import { POST } from './route';
const body = { username: 'Alumno', password: 'password123', name: 'Ana', role: 'STUDENT', centreId: '00000000-0000-4000-8000-000000000001', courseId: '00000000-0000-4000-8000-000000000002' };
const post = (data: unknown) => POST(new Request('http://localhost/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }));
beforeEach(() => { vi.clearAllMocks(); mocks.course = { id: body.courseId, centreId: body.centreId }; mocks.rows = [{ id: 'new-user' }]; mocks.values.mockImplementation(() => ({ onConflictDoNothing: () => ({ returning: async () => mocks.rows }) })); });
describe('public registration', () => {
    it.each(['STUDENT', 'TEACHER'])('creates %s accounts pending approval with hashed passwords', async role => {
        const response = await post({ ...body, role, approvalStatus: 'APPROVED' });
        expect(response.status).toBe(201);
        expect(mocks.values).toHaveBeenCalledWith(expect.objectContaining({ username: 'alumno', role, approvalStatus: 'PENDING', passwordHash: 'secure-hash' }));
        expect(mocks.values.mock.calls[0][0]).not.toHaveProperty('password');
        expect(await response.json()).not.toHaveProperty('passwordHash');
    });
    it('rejects a course outside the selected centre', async () => { mocks.course = null; expect((await post(body)).status).toBe(400); expect(mocks.values).not.toHaveBeenCalled(); });
    it('handles username collisions without overwriting a password', async () => { mocks.rows = []; expect((await post(body)).status).toBe(409); });
    it('blocks administrator impersonation', async () => { expect((await post({ ...body, username: 'josefranciscolorenzo' })).status).toBe(400); expect(mocks.values).not.toHaveBeenCalled(); });
    it('blocks privilege escalation', async () => { expect((await post({ ...body, role: 'ADMIN' })).status).toBe(400); expect(mocks.values).not.toHaveBeenCalled(); });
    it('handles malformed JSON', async () => { expect((await POST(new Request('http://localhost/api/register', { method: 'POST', body: '{bad' }))).status).toBe(400); });
});
