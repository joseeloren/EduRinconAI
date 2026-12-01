import { BRAND } from '@/lib/brand';
import { auth } from '@/auth';
import { canReadGuide, guideMarkdown,guideHtml } from '@/lib/guide/content';

export async function GET(request:Request) {
    const session = await auth();
    if (!session?.user) return new Response('No autenticado', { status: 401 });
    if (!canReadGuide(session.user.role)) return new Response('No autorizado', { status: 403 });
    const params=new URL(request.url).searchParams,format=params.get('format')??'md';
    if(!['md','html'].includes(format)||[...params.keys()].some(key=>key!=='format'||params.getAll(key).length!==1))return new Response('Formato no válido',{status:400,headers:{'Cache-Control':'private, no-store'}});
    return new Response(format==='html'?guideHtml(session.user.role):guideMarkdown(session.user.role), {
        headers: {
            'Content-Type': format==='html'?'text/html; charset=utf-8':'text/markdown; charset=utf-8',
            'Content-Disposition': `attachment; filename="${BRAND.guideFilename}-${session.user.role.toLowerCase()}.${format}"`,
            'Cache-Control': 'private, no-store',
            'Vary':'Cookie',
            'X-Content-Type-Options': 'nosniff',
        },
    });
}
