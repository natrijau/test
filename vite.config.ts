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
	host : true,
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
	define: {
		global: 'globalThis',
		// Injection du polyfill pour crypto.randomUUID
		'crypto.randomUUID': '(() => { \
		if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID; \
		return () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { \
			const r = Math.random() * 16 | 0; \
			const v = c === "x" ? r : (r & 0x3 | 0x8); \
			return v.toString(16); \
		}); \
		})()'
	}
});
