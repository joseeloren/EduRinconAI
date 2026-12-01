import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
    oxc:{jsx:{runtime:'automatic'}},
    test: {
        globals: true,
        include: ['lib/**/*.test.{ts,tsx}', 'app/**/*.test.{ts,tsx}'],
        environment: 'node',
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html'],
            include: ['lib/**/*.ts', 'app/api/**/*.ts'],
            exclude: ['**/*.test.{ts,tsx}', 'node_modules/'],
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './'),
        },
    },
});
