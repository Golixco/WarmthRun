import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'backend/tests/**/*.test.ts'],
    exclude: ['e2e/**', 'node_modules/**', 'dist/**', 'backend/dist/**'],
  },
});
