import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateEmbedding, generateEmbeddings } from './embeddings';
import * as undici from 'undici';

vi.mock('undici', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual as any,
        fetch: vi.fn(),
        Agent: vi.fn(),
    };
});

describe('RAG Embeddings Utils', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('generateEmbedding', () => {
        it('should fetch from LM Studio and return array', async () => {
            (undici.fetch as any).mockResolvedValueOnce({
                ok: true,
                json: async () => ({ data: [{ embedding: [0.9, 0.8] }] })
            });

            const result = await generateEmbedding('hello world');
            expect(result).toEqual([0.9, 0.8]);
            expect(undici.fetch).toHaveBeenCalled();
        });

        it('should throw if response is not ok', async () => {
            (undici.fetch as any).mockResolvedValueOnce({
                ok: false,
                text: async () => 'Internal Server Error'
            });

            await expect(generateEmbedding('test')).rejects.toThrow('LM Studio embedding error: Internal Server Error');
        });

        it('should throw if response format is invalid', async () => {
            (undici.fetch as any).mockResolvedValueOnce({
                ok: true,
                json: async () => ({ data: [] })
            });

            await expect(generateEmbedding('test')).rejects.toThrow('Invalid embedding response format from LM Studio');
        });
    });

    describe('generateEmbeddings', () => {
        it('should process array of texts', async () => {
            (undici.fetch as any).mockResolvedValue({
                ok: true,
                json: async () => ({ data: [{ embedding: [0.1] }] })
            });

            const result = await generateEmbeddings(['one', 'two']);
            expect(result).toHaveLength(2);
            expect(undici.fetch).toHaveBeenCalledTimes(2);
        });
    });
});
