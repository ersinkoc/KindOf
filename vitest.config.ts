import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/__tests__/**/*.ts', 'src/**/*.{spec,test}.ts', 'tests/**/*.{spec,test}.ts'],
    exclude: ['**/node_modules/**', 'dist/**', 'tests/package/**'],
    setupFiles: ['tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.d.ts', 'src/**/index.ts'],
      reporter: ['text', 'lcov', 'html'],
      // Not below the jest baseline (branches 91 / functions 99 / lines 97 / statements 96)
      thresholds: {
        branches: 91,
        functions: 99,
        lines: 97,
        statements: 96,
      },
    },
  },
});
