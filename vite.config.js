import { defineConfig } from 'vite';

// Cross-origin isolation lets the voice model use two WASM threads (SharedArrayBuffer).
// vercel.json sends the same headers in production, so dev and preview behave the same.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    headers: isolation,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    headers: isolation,
  },
  // The voice worker is a module worker (src/voice/worker.js).
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
