import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite-plus';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './apps/web/src'),
    },
  },
  fmt: {
    semi: true,
    singleQuote: true,
    tabWidth: 2,
    trailingComma: 'all',
    ignorePatterns: ['**/dist/**', '**/generated/**', '**/routeTree.gen.ts', 'experiments/**'],
  },
  lint: {
    ignorePatterns: [
      '**/dist/**',
      '**/generated/**',
      '**/routeTree.gen.ts',
      'experiments/**',
      '.local/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  test: {
    include: [
      'packages/*/src/**/*.test.ts',
      'apps/web/src/**/*.test.{ts,tsx}',
      'apps/guest/src/**/*.test.{ts,tsx}',
    ],
    passWithNoTests: true,
  },
  run: {
    tasks: {
      'db:migrate': {
        command: './scripts/db-migrate.sh',
      },
      'api:check': {
        command: 'cd apps/api && blood check && blood lint',
      },
      'api:test': {
        command: 'cd apps/api && blood test',
      },
      'api:build': {
        command: 'cd apps/api && blood build -o castline-api',
      },
      'api:gen': {
        command: 'vp run --filter @castline/api-client generate',
      },
    },
  },
});
