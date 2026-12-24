import { builtinModules } from 'node:module';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const inBrowser = (file: string): string =>
  `${import.meta.dirname}/src/browser-analysis/${file}`.replaceAll('\\', '/');

export default defineConfig(() => ({
  plugins: [react(), tailwindcss()],
  server: { proxy: { '/v1': 'http://127.0.0.1:3000' } },
  // The analyzer can also run in the browser, without Node.js (ADR 0016). Tests do run in Node.js.
  ...(process.env['VITEST'] === undefined && {
    define: { NODE_BUILTINS: JSON.stringify(builtinModules) },
    resolve: {
      alias: {
        'node:module': inBrowser('node-module.ts'),
        'node:path': inBrowser('node-path.ts'),
      },
    },
    worker: { format: 'es' as const },
  }),
  test: { environment: 'jsdom' },
}));
