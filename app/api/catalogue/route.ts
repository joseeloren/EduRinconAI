import { NextResponse } from 'next/server';
import { db } from '@/db';
import { centres, courses } from '@/db/schema';
export async function GET() {
    try {
        return NextResponse.json({ centres: await db.select().from(centres).orderBy(centres.name), courses: await db.select().from(courses).orderBy(courses.name) });
    } catch { return NextResponse.json({ error: 'No se han podido cargar los centros y cursos' }, { status: 503 }); }
}
