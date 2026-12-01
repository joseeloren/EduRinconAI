import { expect, it } from 'vitest';
import { instrument, scoreAnswers, topics } from './instruments';

it.each(topics)('tiene instrumentos distintos y puntuables para $title', ({id}) => {
    const pre = instrument(id, 1, 'pre', 'STUDENT');
    const post = instrument(id, 1, 'post', 'STUDENT');
    expect(pre).toHaveLength(3);
    expect(post).toHaveLength(3);
    expect(pre.every(q => !post.some(p => p.prompt === q.prompt))).toBe(true);
    for (const phase of ['pre', 'post'] as const) {
        const key = instrument(id, 1, phase, 'STUDENT').map(q => q.correct!);
        expect(new Set(key).size).toBe(3);
        expect(scoreAnswers(id, 1, phase, 'STUDENT', key)).toBe(3);
        expect(scoreAnswers(id, 1, phase, 'STUDENT', key.map(x => (x + 1) % 3))).toBe(0);
    }
});

it('valida las respuestas sin puntuar la observación docente', () => {
    expect(scoreAnswers('layers', 1, 'post', 'TEACHER', [3])).toBeNull();
    expect(() => scoreAnswers('layers', 1, 'post', 'TEACHER', [4])).toThrow();
    expect(() => scoreAnswers('layers', 1, 'pre', 'STUDENT', [0, null, 1])).toThrow();
    expect(() => scoreAnswers('layers', 1, 'pre', 'STUDENT', [0, 1])).toThrow();
    expect(() => instrument('__proto__', 1, 'pre', 'STUDENT')).toThrow();
});
