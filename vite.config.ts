import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: {
    alias: {
      util: fileURLToPath(new URL('./src/runners/node-shims/util.ts', import.meta.url)),
      stream: fileURLToPath(new URL('./src/runners/node-shims/stream.ts', import.meta.url)),
    },
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
  define: {
    global: 'globalThis'
    // ✅ SUPPRIMÉ crypto.randomUUID !
  }
});
