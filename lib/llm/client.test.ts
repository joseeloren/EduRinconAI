import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createChatCompletion, generateEmbedding, generateEmbeddings, llmClient } from './client';

// We mock the OpenAI client instance methods
vi.mock('openai', () => {
    const chatMock = { completions: { create: vi.fn() } };
    const embeddingsMock = { create: vi.fn() };
    
    return {
        default: class MockOpenAI {
            chat = chatMock;
            embeddings = embeddingsMock;
        }
    };
});

describe('LLM Client Utils', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('createChatCompletion', () => {
        it('should call openai chat completions', async () => {
            (llmClient.chat.completions.create as any).mockResolvedValueOnce({
                choices: [{ message: { content: 'test response' } }]
            });

            const result = await createChatCompletion([{ role: 'user', content: 'hello' }]);
            expect(result).toHaveProperty('choices');
            expect(llmClient.chat.completions.create).toHaveBeenCalled();
        });

        it('should throw an error if API fails', async () => {
            (llmClient.chat.completions.create as any).mockRejectedValueOnce(new Error('API error'));
            
            await expect(createChatCompletion([{ role: 'user', content: 'hello' }])).rejects.toThrow('Failed to generate response from LLM');
        });
    });

    describe('generateEmbedding', () => {
        it('should return embedding array', async () => {
            (llmClient.embeddings.create as any).mockResolvedValueOnce({
                data: [{ embedding: [0.1, 0.2, 0.3] }]
            });

            const result = await generateEmbedding('test');
            expect(result).toEqual([0.1, 0.2, 0.3]);
        });

        it('should throw an error on failure', async () => {
            (llmClient.embeddings.create as any).mockRejectedValueOnce(new Error('error'));
            await expect(generateEmbedding('test')).rejects.toThrow('Failed to generate embedding');
        });
    });

    describe('generateEmbeddings', () => {
        it('should generate in batches', async () => {
            (llmClient.embeddings.create as any).mockResolvedValue({
                data: [{ embedding: [0.5] }]
            });

            const texts = Array.from({ length: 12 }, (_, i) => `text ${i}`);
            const results = await generateEmbeddings(texts);
            
            expect(results).toHaveLength(12);
            // It processes in batches of 10, so generateEmbedding is called 12 times in total
            expect(llmClient.embeddings.create).toHaveBeenCalledTimes(12);
        });
    });
});
