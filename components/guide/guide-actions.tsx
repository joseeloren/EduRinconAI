'use client';

import { Button } from '@/components/ui/button';

export function GuideActions() {
    return <div className="flex flex-wrap gap-3 print:hidden">
        <Button variant="outline" asChild><a href="/api/guide?format=html">Descargar guía ilustrada (.html)</a></Button>
        <Button variant="outline" asChild><a href="/api/guide">Descargar guía con capturas (.md)</a></Button>
        <Button onClick={() => window.print()}>Imprimir / Guardar PDF</Button>
    </div>;
}
