import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const BACKEND = 'http://127.0.0.1:8787';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    // Shipped inside the Python package, so users never need Node.js.
    outDir: '../src/fxwright/web/static',
    emptyOutDir: true,
    assetsInlineLimit: 0, // the content security policy allows no inline files
  },
  server: { proxy: { '/api': BACKEND, '/charts': BACKEND } },
});
