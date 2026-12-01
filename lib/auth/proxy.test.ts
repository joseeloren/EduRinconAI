import { describe, expect, it } from 'vitest';
import { proxyAuthorized, allowedProxyOrigin } from './proxy';
describe('optional inference proxy', () => {
    const token = 'a'.repeat(40);
    it('fails closed without a private strong token', () => { expect(proxyAuthorized('Bearer '+token, undefined)).toBe(false); expect(proxyAuthorized('Bearer short', 'short')).toBe(false); });
    it('requires the exact bearer token', () => { expect(proxyAuthorized('Bearer '+token, token)).toBe(true); expect(proxyAuthorized('Bearer '+'b'.repeat(40), token)).toBe(false); expect(proxyAuthorized(undefined, token)).toBe(false); });
    it('denies browser origins unless explicitly configured', () => { expect(allowedProxyOrigin('https://other.invalid', undefined)).toBe(false); expect(allowedProxyOrigin(undefined, undefined)).toBe(true); expect(allowedProxyOrigin('https://centre.invalid','https://centre.invalid')).toBe(true); expect(allowedProxyOrigin('https://evil.invalid','https://centre.invalid')).toBe(false); });
});
