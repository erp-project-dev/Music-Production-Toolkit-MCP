import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{core,mcps}/**/__tests__/**/*.test.ts'],
    exclude: ['**/node_modules/**'],
  },
});
