import { describe, it, expect, vi, beforeEach } from 'vitest';
import { verifyCaptcha } from './captcha';

// Mock fetch globally
global.fetch = vi.fn();

describe('Captcha Utility', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.RECAPTCHA_SECRET_KEY = 'test_secret_key';
    });

    it('should return false if RECAPTCHA_SECRET_KEY is not defined', async () => {
        delete process.env.RECAPTCHA_SECRET_KEY;
        const result = await verifyCaptcha('some_token');
        expect(result).toBe(false);
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('should return true when validation succeeds', async () => {
        (global.fetch as any).mockResolvedValueOnce({
            json: async () => ({ success: true })
        });
        
        const result = await verifyCaptcha('valid_token');
        expect(result).toBe(true);
        expect(global.fetch).toHaveBeenCalledWith('https://www.google.com/recaptcha/api/siteverify', expect.objectContaining({
            method: 'POST',
            body: 'secret=test_secret_key&response=valid_token'
        }));
    });

    it('should return false when validation fails (invalid token)', async () => {
        (global.fetch as any).mockResolvedValueOnce({
            json: async () => ({ success: false, 'error-codes': ['invalid-input-response'] })
        });
        
        const result = await verifyCaptcha('invalid_token');
        expect(result).toBe(false);
    });

    it('should return false when fetch throws an exception', async () => {
        (global.fetch as any).mockRejectedValueOnce(new Error('Network error'));
        
        const result = await verifyCaptcha('some_token');
        expect(result).toBe(false);
    });
});
