import { auth } from '@/auth';
import { Navbar } from '@/components/ui/navbar';
import { redirect } from '@/i18n/navigation';
import { assessmentGroups, assessmentResults, classroomAssessments } from '@/lib/classroom-assessments/store';
import { assessmentSets, comparison, instrument, topics } from '@/lib/classroom-assessments/instruments';
import type { Participant, Phase } from '@/lib/classroom-assessments/instruments';

export default async function ClassroomAssessmentsPage({ params, searchParams }: {
    params: Promise<{ locale: string }>;
    searchParams: Promise<{ status?: string }>;
}) {
    const [{ locale }, session, { status }] = await Promise.all([params, auth(), searchParams]);
    if (!session?.user) {
        redirect({ href: '/login', locale });
        return null;
    }
    if (session.user.mustChangePassword) {
        redirect({ href: '/account/password', locale });
        return null;
    }
    const actor = session.user;
    const [assessments, groups, results] = await Promise.all([
        classroomAssessments(actor), assessmentGroups(actor), assessmentResults(actor),
    ]);
    const byId = new Map(results.map(r => [r.id, r]));

    return <>
        <Navbar user={actor} />
        <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
            <h1 className="text-3xl font-bold">Pruebas de aula</h1>
            <p>Las pruebas previas se responden antes de la actividad. Las posteriores se abren cuando el docente indica que ha terminado.</p>
            {status === 'saved' && <p role="status">Cambios guardados.</p>}
            {status === 'invalid' && <p role="alert">No se pudo guardar. Comprueba las respuestas, la fase abierta y tus permisos.</p>}
            {actor.role === 'ADMIN' && <form action="/api/classroom-assessments" method="post" className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
                        <input type="hidden" name="locale" value={locale} />
                <label className="grid gap-1">Grupo para las pruebas de aula
                    <select required name="group" defaultValue="" className="rounded border p-2">
                        <option value="" disabled>Selecciona un grupo</option>
                        {groups.map(group => <option key={group.id} value={group.id}>
                            {group.name} · {group.course_name} · {group.centre_name} · {group.period_name}
                        </option>)}
                    </select>
                </label>
                <label className="grid gap-1">Conjunto de pruebas
                    <select required name="set" defaultValue="" className="rounded border p-2">
                        <option value="" disabled>Selecciona un conjunto</option>
                        {Object.entries(assessmentSets).map(([key, set]) => <option key={key} value={key}>{set.label}</option>)}
                    </select>
                </label>
                <button name="action" value="activate" className="rounded border px-3 py-2">Activar pruebas</button>
            </form>}
            {!assessments.length && <p>No hay pruebas activas en tu ámbito.</p>}
            {assessments.map(a => {
                const phase: Phase = a.post_open ? 'post' : 'pre';
                const canAnswer = actor.role !== 'ADMIN' && !a.post_closed && (phase === 'pre' ? !a.pre_done : a.pre_done && !a.post_done);
                const result = byId.get(a.id);
                return <section key={a.id} className="space-y-4 rounded-lg border p-4">
                    <h2 className="text-xl font-semibold">{topics.find(t => t.id === a.topic)?.title}</h2>
                    <p>{a.group_name} · {a.post_closed ? 'Pruebas cerradas' : a.post_open ? 'Fase posterior abierta' : 'Fase previa abierta'}</p>
                    {actor.role !== 'STUDENT' && <p>Respuestas del alumnado: {a.student_pre_count} previas y {a.student_post_count} posteriores.</p>}
                    {actor.role !== 'STUDENT' && <p>{a.student_pre_average === null
                        ? 'La puntuación media de la prueba previa se muestra a partir de cinco respuestas del alumnado.'
                        : `Puntuación media de la prueba previa: ${a.student_pre_average.toFixed(2)} puntos sobre 3.`}</p>}
                    {actor.role !== 'STUDENT' && !a.post_open && <form action="/api/classroom-assessments" method="post" className="space-y-2">
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="id" value={a.id} />
                        <label className="block"><input type="checkbox" required /> La actividad ha terminado y puedo cerrar la fase previa.</label>
                        <button name="action" value="open" className="rounded border px-3 py-2">Abrir prueba posterior</button>
                    </form>}
                    {actor.role !== 'STUDENT' && a.post_open && !a.post_closed && <form action="/api/classroom-assessments" method="post" className="space-y-2">
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="id" value={a.id} />
                        <label className="block"><input type="checkbox" required /> El grupo ha terminado y puedo cerrar la recogida.</label>
                        <button name="action" value="close" className="rounded border px-3 py-2">Cerrar y ver resultados</button>
                    </form>}
                    {actor.role !== 'ADMIN' && <p>Previa {a.pre_done ? 'enviada' : a.post_open ? 'cerrada' : 'pendiente'} · Posterior {a.post_done ? 'enviada' : a.post_closed ? 'cerrada' : a.post_open && !a.pre_done ? 'requiere prueba previa' : 'pendiente'}</p>}
                    {canAnswer && <form action="/api/classroom-assessments" method="post" className="space-y-4">
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="phase" value={phase} />
                        {actor.role === 'STUDENT' && <p>Responde con tus conocimientos, sin consultar un asistente durante la prueba.</p>}
                        {instrument(a.topic, a.revision, phase, actor.role as Participant).map(({ prompt, options }) =>
                            <fieldset key={prompt}>
                                <legend className="font-medium">{prompt}</legend>
                                <select name="answer" aria-label={prompt} required defaultValue="" className="mt-1 w-full rounded border p-2">
                                    <option value="" disabled>Selecciona una respuesta</option>
                                    {options.map((option, index) => <option value={index} key={index}>{option}</option>)}
                                </select>
                            </fieldset>
                        )}
                        {phase === 'post' && <label className="grid gap-1">
                            {actor.role === 'STUDENT'
                                ? 'Para entender esta actividad, ¿cómo te ayudó MentorIA-FP frente a una IA convencional como ChatGPT?'
                                : 'Según lo que observaste, ¿cómo ayudó MentorIA-FP al grupo frente a una IA convencional como ChatGPT?'}
                            <select name="comparison" required defaultValue="" className="rounded border p-2">
                                <option value="" disabled>Selecciona una opción</option>
                                {comparison.map(([value, label]) => <option value={value} key={value}>
                                    {actor.role === 'TEACHER' ? label.replace('me ayudó', 'ayudó al grupo').replace('Me ayudaron', 'Ayudaron al grupo') : label}
                                </option>)}
                            </select>
                        </label>}
                        <label className="grid gap-1">Comentario libre opcional. Evita nombres u otros datos personales.
                            <textarea name="comment" maxLength={2000} rows={3} className="rounded border p-2" />
                        </label>
                        <button name="action" value="submit" className="rounded bg-blue-700 px-3 py-2 text-white">Enviar respuesta</button>
                    </form>}
                    {result && <div className="space-y-2">
                        <h3 className="font-medium">Resultados del alumnado</h3>
                        <p>{result.gain === null ? 'La diferencia media se muestra desde cinco pares completos.'
                            : `Cambio medio de ${result.gain.toFixed(2)} puntos sobre 3 en ${result.pairs} pares completos.`}</p>
                        {comparison.map(([key, label]) => result.comparison[key] === undefined ? null :
                            <p key={key}>{label} · {result.comparison[key]}</p>)}
                        <p className="text-sm text-gray-600">La comparación muestra las opciones que reúnen al menos cinco respuestas.</p>
                        {actor.role === 'ADMIN' && result.teacher_responses.length > 0 && <details>
                            <summary>Observaciones del profesorado</summary>
                            <ul>{result.teacher_responses.map((r, i) => <li key={i}>
                                {r.phase === 'pre' ? 'Previa' : 'Posterior'} · {['Bajo','Intermedio','Alto','Sin observación suficiente'][r.observation]}
                                {r.comparison && ' · ' + comparison.find(([key]) => key === r.comparison)?.[1]
                                    .replace('me ayudó','ayudó al grupo').replace('Me ayudaron','Ayudaron al grupo')}
                            </li>)}</ul>
                        </details>}
                        {actor.role === 'ADMIN' && result.comments.length > 0 && <details>
                            <summary>Comentarios recibidos</summary>
                            <ul className="space-y-2">{result.comments.map((comment, i) =>
                                <li className="whitespace-pre-wrap break-words" key={i}>{comment}</li>)}</ul>
                        </details>}
                    </div>}
                </section>;
            })}
        </main>
    </>;
}
