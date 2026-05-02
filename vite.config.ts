/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: {
    alias: {
      // Shims navigateur pour les dépendances Node de JSCPP/printf.
      util: fileURLToPath(new URL('./src/runners/node-shims/util.ts', import.meta.url)),
      stream: fileURLToPath(new URL('./src/runners/node-shims/stream.ts', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
