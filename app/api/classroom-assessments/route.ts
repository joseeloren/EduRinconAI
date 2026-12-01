import { auth } from '@/auth';
import { activateAssessments, closePost, openPost, submitAssessment } from '@/lib/classroom-assessments/store';

export async function POST(request: Request) {
    const origin = request.headers.get('origin');
    if (!origin || URL.parse(origin)?.host !== request.headers.get('host')) {
        return new Response('Origen no permitido.', { status: 403 });
    }

    const form = await request.formData().catch(() => null);
    if (!form) return new Response('Formulario inválido.', { status: 400 });

    const locale = form.get('locale') === 'en' ? 'en' : 'es';
    const redirect = (path: string) => new Response(null, {
        status: 303, headers: { Location: `/${locale}${path}`, 'Cache-Control': 'no-store' },
    });
    const session = await auth();
    if (!session?.user) return redirect('/login');
    if (session.user.mustChangePassword) return redirect('/account/password');

    let status = 'saved';
    try {
        switch (form.get('action')) {
            case 'activate': await activateAssessments(session.user, form.get('group'), form.get('set')); break;
            case 'open': await openPost(session.user, form.get('id')); break;
            case 'close': await closePost(session.user, form.get('id')); break;
            case 'submit': {
                const answers = form.getAll('answer').map(value =>
                    typeof value === 'string' && /^[0-3]$/.test(value) ? Number(value) : null);
                await submitAssessment(session.user, form.get('id'), form.get('phase'), answers,
                    form.get('comparison'), form.get('comment'));
                break;
            }
            default: status = 'invalid';
        }
    } catch {
        status = 'invalid';
    }
    return redirect(`/classroom-assessments?status=${status}`);
}
