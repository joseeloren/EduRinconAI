import { beforeEach, expect, it, vi } from 'vitest';
import { lifecycle } from './versions';

const state = vi.hoisted(() => ({
    access: vi.fn(),
    audit: vi.fn(),
    update: vi.fn(),
    versionId: '00000000-0000-4000-8000-000000000001',
    centreId: '00000000-0000-4000-8000-000000000002',
    courseId: '00000000-0000-4000-8000-000000000003',
    activityId: '00000000-0000-4000-8000-000000000004',
}));
vi.mock('@/lib/auth/access', () => ({ accessibleAssistant: state.access }));
vi.mock('./manage', () => ({
    AssistantError: class extends Error {
        constructor(message: string, readonly status: number) { super(message); }
    },
}));
vi.mock('@/lib/learning/service', () => ({ recordUsage: vi.fn() }));
vi.mock('@/lib/llm/providers', () => ({ allowedModel: () => true }));
vi.mock('@/db', () => ({
    db: {
        transaction: async (run: (tx: unknown) => Promise<unknown>) => run({
            execute: async () => [],
            query: {
                assistantVersions: { findFirst: async () => ({ id: state.versionId, config: {
                    name: 'Tutor', description: null, systemPrompt: 'Ayuda', avatar: null,
                    centreId: state.centreId, courseId: state.courseId, activityId: state.activityId,
                    isPublic: false, temperature: 0, purpose: 'Objetivo', level: 'Nivel',
                    helpStyle: 'Pistas', limitations: 'Límites', sourceNotes: 'Apuntes',
                    initialMessage: 'Hola', providerId: 'local', modelId: 'modelo', modelRevision: null,
                    retrievalMode: 'disabled',
                } }) },
                users: { findFirst: async () => ({ role: 'ADMIN', approvalStatus: 'APPROVED' }) },
                courses: { findFirst: async () => ({ centreId: state.centreId }) },
                academicActivities: { findFirst: async () => ({ moduleId: state.activityId, periodId: state.activityId }) },
                curricularModules: { findFirst: async () => ({ courseId: state.courseId }) },
                academicPeriods: { findFirst: async () => ({ centreId: state.centreId }) },
            },
            insert: () => ({ values: state.audit }),
            update: () => ({ set: (value: unknown) => {
                state.update(value);
                return { where: () => ({ returning: async () => [value] }) };
            } }),
        }),
    },
}));

const teacher = { id: 'reviewer', role: 'TEACHER' as const };
const publish = { action: 'publish', versionId: state.versionId, note: 'Revisado con un caso de prueba' };
const reviewed = { latestVersionId: state.versionId, workflowStatus: 'REVIEW', createdById: 'owner' };
beforeEach(() => vi.resetAllMocks());

it('permite publicar a un docente con edición, incluso si no es propietario', async () => {
    state.access.mockImplementation(async (_actor, _id, mode) => mode === 'edit' ? reviewed : null);
    await expect(lifecycle(teacher, 'assistant', publish)).resolves.toMatchObject({
        workflowStatus: 'PUBLISHED', publishedVersionId: state.versionId, isEnabled: true,
    });
    expect(state.audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'PUBLISH', actorId: teacher.id }));
});

it('rechaza publicar si se retira el permiso entre la solicitud y la escritura', async () => {
    state.access.mockResolvedValueOnce(reviewed).mockResolvedValueOnce(null);
    await expect(lifecycle(teacher, 'assistant', publish)).rejects.toMatchObject({ status: 409 });
    expect(state.update).not.toHaveBeenCalled();
});

it('no permite desactivar con el permiso de edición delegado', async () => {
    state.access.mockImplementation(async (_actor, _id, mode) => mode === 'edit' ? reviewed : null);
    await expect(lifecycle(teacher, 'assistant', { ...publish, action: 'disable' })).rejects.toMatchObject({ status: 404 });
    expect(state.update).not.toHaveBeenCalled();
});
