import { timingSafeEqual } from 'node:crypto';
export function proxyAuthorized(header: string | undefined, token: string | undefined): boolean {
    if (!token || token.length < 32 || !header?.startsWith('Bearer ')) return false;
    const supplied = Buffer.from(header.slice(7));
    const expected = Buffer.from(token);
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
export function allowedProxyOrigin(origin: string | undefined, allowed: string | undefined): boolean {
    return !origin || Boolean(allowed && origin === allowed);
}
