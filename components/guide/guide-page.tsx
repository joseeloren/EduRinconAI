import { BRAND } from '@/lib/brand';
import { auth } from '@/auth';
import { redirect } from '@/i18n/navigation';
import { Navbar } from '@/components/ui/navbar';
import { GuideActions } from './guide-actions';
import { canReadGuide, getGuide } from '@/lib/guide/content';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export async function GuidePage({ locale, adminOnly = false }: { locale: string; adminOnly?: boolean }) {
    const session = await auth();
    if (!session?.user || !canReadGuide(session.user.role) || (adminOnly && session.user.role !== 'ADMIN')) {
        redirect({ href: '/login', locale });
        return null;
    }
    const guide = getGuide(session.user.role);
    return <div className="min-h-screen bg-gray-50 print:bg-white">
        <div className="print:hidden"><Navbar user={session.user} /></div>
        <main className="container mx-auto max-w-5xl px-4 py-8 print:max-w-none print:p-0">
            <header className="mb-8 space-y-4">
                <h1 className="text-3xl font-bold">{guide.title}</h1>
                <p className="text-sm text-gray-600">{BRAND.name} · Versión {guide.version} · Revisada el {guide.reviewedAt} · Español</p>
                <GuideActions />
            </header>
            <nav aria-label="Índice de la guía" className="mb-8 rounded-xl border bg-white p-6 print:hidden">
                <h2 className="mb-3 text-lg font-semibold">Contenido</h2>
                <ol className="grid list-inside list-decimal gap-2 sm:grid-cols-2">
                    {guide.sections.map(section => <li key={section.id}><a className="text-blue-700 hover:underline" href={`#${section.id}`}>{section.title}</a></li>)}
                </ol>
            </nav>
            <article className="space-y-6">
                {guide.sections.map(section => <section key={section.id} id={section.id} className="scroll-mt-20 rounded-xl border bg-white p-6 print:rounded-none print:border-0 print:px-0">
                    <h2 className="mb-4 text-xl font-semibold">{section.title}</h2>
                    <div className="space-y-3 leading-relaxed [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mb-2 [&_p]:mb-3">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{section.body}</ReactMarkdown>
                    </div>
                    {(section.images??[]).map(image=><figure key={image.id} className="my-5 space-y-2 break-inside-avoid">
                        {/* Private endpoint: administrative captures are never served to teachers. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <a href={'/api/guide/images/'+image.id} target="_blank" rel="noreferrer" className="block print:pointer-events-none" aria-label={'Ampliar captura: '+image.alt}>
                            <img src={'/api/guide/images/'+image.id} alt={image.alt} width={image.width} height={image.height} loading="eager" className="h-auto w-full rounded border bg-white print:max-h-[22cm] print:object-contain"/>
                        </a>
                        <figcaption className="text-sm text-gray-600">{image.caption} · Captura de la versión {image.capturedVersion}.</figcaption>
                    </figure>)}
                </section>)}
            </article>
        </main>
    </div>;
}
