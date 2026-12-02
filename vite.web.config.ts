// Podgląd ekranu w przeglądarce (GitHub Pages): sam renderer, bez Electrona.
// Dane podstawia src/demo/demo.ts. base './' = działa w podkatalogu Pages.
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@lib': resolve(__dirname, 'lib'),
    },
  },
  build: {
    outDir: 'dist-web',
    emptyOutDir: true,
  },
});
