import {privateAssetUrl} from '@/lib/http/private-asset-url';
import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse, type NextFetchEvent, type NextMiddleware } from 'next/server';
import NextAuth, {type NextAuthRequest} from 'next-auth';

// Middleware only verifies the signed session cookie. Pages and APIs use auth.ts
// to recheck approval and roles against PostgreSQL on the Node.js runtime.
const { auth: middlewareAuth } = NextAuth({ providers: [], session: { strategy: 'jwt' },callbacks:{session({session,token}){session.user.mustChangePassword=token.mustChangePassword===true;return session;}} });

const intlMiddleware = createMiddleware({
    locales: ['en', 'es'],
    defaultLocale: 'es'
});

const publicRoutes = ['/signout', '/es/signout', '/en/signout', '/', '/login', '/register', '/es/register', '/en/register', '/es/login', '/en/login', '/es', '/en'];

const localizedMiddleware = middlewareAuth(async (req:NextAuthRequest) => {
    const { nextUrl } = req;
    const isPublicRoute = publicRoutes.some(route => nextUrl.pathname === route || nextUrl.pathname.startsWith('/es/login') || nextUrl.pathname.startsWith('/en/login'));
    const isLoggedIn = !!req.auth;

    // Execute internationalization middleware first
    const response = intlMiddleware(req as unknown as NextRequest);
    if(req.auth?.user?.mustChangePassword && !/^\/(?:es\/|en\/)?(?:account\/password|signout|login)\/?$/.test(nextUrl.pathname)){
        const locale=nextUrl.pathname.startsWith('/en')?'en':'es';
        return NextResponse.redirect(new URL(`/${locale}/account/password`,nextUrl));
    }

    // If it's a public route, allow access
    if (isPublicRoute || nextUrl.pathname === '/es' || nextUrl.pathname === '/en') {
        return response;
    }

    // Protection for private routes
    if (!isLoggedIn) {
        const locale = nextUrl.pathname.split('/')[1] || 'es';
        // If already on login page (regardless of locale), allow
        if (nextUrl.pathname.includes('/login')) {
            return response;
        }
        return NextResponse.redirect(new URL(`/${locale}/login`, nextUrl));
    }

    return response;
}) as unknown as NextMiddleware; // Auth.js beta declares only its route-handler overload.

// Asset APIs perform authoritative approval/role/ownership checks on Node.js.
// Rewriting before Auth.js preserves Next's internal origin behind published Docker ports.
export default function middleware(request:NextRequest,event:NextFetchEvent){
    try{const destination=privateAssetUrl(request.url);if(destination)return NextResponse.rewrite(destination);}catch{return new NextResponse('Bad request',{status:400});}
    const pathname=request.nextUrl.pathname;
    if(pathname.toLowerCase().startsWith('/models/')||/\.[a-z0-9]+$/i.test(pathname))return NextResponse.next();
    return localizedMiddleware(request,event);
}

export const config = {
    matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)']
};
