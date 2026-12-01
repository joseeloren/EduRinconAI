import { auth } from '@/auth';
import { db } from '@/db';
import { systemSettings } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
    try {
        const session = await auth();
        if (!session?.user || session.user.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const url = new URL(req.url);
        const key = url.searchParams.get('key');

        if (key) {
            const [setting] = await db
                .select()
                .from(systemSettings)
                .where(eq(systemSettings.key, key))
                .limit(1);
            return NextResponse.json({ setting: setting || null });
        } else {
            const allSettings = await db.select().from(systemSettings);
            return NextResponse.json({ settings: allSettings });
        }
    } catch (error) {
        console.error('Error fetching settings:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const session = await auth();
        if (!session?.user || session.user.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { key, value } = body;

        if (!key || value === undefined) {
            return NextResponse.json({ error: 'Key and value are required' }, { status: 400 });
        }

        // Upsert setting
        const [existing] = await db
            .select()
            .from(systemSettings)
            .where(eq(systemSettings.key, key))
            .limit(1);

        if (existing) {
            await db
                .update(systemSettings)
                .set({ value: String(value), updatedAt: new Date() })
                .where(eq(systemSettings.key, key));
        } else {
            await db
                .insert(systemSettings)
                .values({ key, value: String(value) });
        }

        return NextResponse.json({ success: true, key, value });
    } catch (error) {
        console.error('Error updating setting:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
