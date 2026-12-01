import history from '@/data/changelog.json';
import manifest from '@/package.json';
import { Link } from '@/i18n/navigation';

export function VersionHistory({ preview = false }: { preview?: boolean }) {
    const entries = preview ? history.slice(0, 3) : history;
    return (
        <section className="bg-white rounded-xl shadow-md border border-gray-100 p-6 space-y-5" aria-labelledby="version-history-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="version-history-title" className="text-2xl font-bold text-gray-900">Historial de cambios</h2>
                <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-800">Versión actual: {manifest.version}</span>
            </div>
            {entries.map(entry => (
                <article key={entry.version} className="border-t border-gray-100 pt-4">
                    <div className="flex flex-wrap items-baseline gap-3">
                        <h3 className="font-semibold text-gray-900">Versión {entry.version}</h3>
                        <time dateTime={entry.date} className="text-sm text-gray-600">{entry.date.split('-').reverse().join('/')}</time>
                    </div>
                    <ul className="mt-2 list-disc pl-5 space-y-1 text-gray-700">
                        {entry.changes.map((change, index) => <li key={index}>{change}</li>)}
                    </ul>
                </article>
            ))}
            {preview && <Link href="/admin/changelog" className="inline-block text-blue-700 underline">Ver todo el historial de versiones</Link>}
        </section>
    );
}
