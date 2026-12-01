import { GuidePage } from '@/components/guide/guide-page';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return <GuidePage locale={locale} adminOnly />;
}
