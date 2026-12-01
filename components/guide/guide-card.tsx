import { Link } from '@/i18n/navigation';
import { BookOpen } from 'lucide-react';

export function GuideCard({ role }: { role: 'ADMIN' | 'TEACHER' }) {
    return <aside className="mb-8 rounded-xl border border-blue-200 bg-white p-5">
        <Link href={role === 'ADMIN' ? '/admin/guide' : '/teacher/guide'} className="flex items-center gap-3 font-semibold text-blue-700 hover:underline">
            <BookOpen className="h-5 w-5" aria-hidden="true" />Guía de uso de la aplicación
        </Link>
        <p className="mt-2 text-sm text-gray-600">Consulta los pasos de cada función, descarga la guía o guarda una copia en PDF.</p>
    </aside>;
}
