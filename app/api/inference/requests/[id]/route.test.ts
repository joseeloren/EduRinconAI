import { beforeEach, expect, it, vi } from 'vitest';
import { AdmissionError } from '@/lib/inference/policy';
import { DELETE, GET } from './route';

const state = vi.hoisted(() => ({ ownRequest: vi.fn() }));
vi.mock('@/auth', () => ({ auth: async () => ({ user: { id: 'student' } }) }));
vi.mock('@/lib/inference/admission', () => ({ ownRequest: state.ownRequest }));

const url = 'https://school.invalid/api/inference/requests/9d57fd5b-afab-471b-b4d0-d60f986691f4';
const params = { params: Promise.resolve({ id: url.split('/').at(-1)! }) };

beforeEach(() => { state.ownRequest.mockReset(); });

it('lets a poll wait for a reservation without changing direct lookups or cancellation', async () => {
    state.ownRequest.mockRejectedValue(new AdmissionError('NOT_FOUND', 404));
    const pending = await GET(new Request(url + '?poll=1'), params);
    expect(pending.status).toBe(204);
    expect(await pending.text()).toBe('');
    expect(pending.headers.get('cache-control')).toBe('private, no-store');
    expect((await GET(new Request(url), params)).status).toBe(404);
    expect((await DELETE(new Request(url + '?poll=1', { method: 'DELETE' }), params)).status).toBe(404);
});

it('returns the registered state and preserves revoked access during polling', async () => {
    const job = { id: (await params.params).id, state: 'WAITING', position: 1 };
    state.ownRequest.mockResolvedValueOnce(job).mockRejectedValueOnce(new AdmissionError('AUTH_REVOKED', 403));
    expect(await (await GET(new Request(url + '?poll=1'), params)).json()).toEqual(job);
    expect((await GET(new Request(url + '?poll=1'), params)).status).toBe(403);
});
