// Build podglądu w przeglądarce (GitHub Pages): `npm run build:web` -> dist-web/
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: resolve(__dirname, 'web'),
  base: './',
  publicDir: resolve(__dirname, 'public'),
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@lib': resolve(__dirname, 'lib'),
    },
  },
  css: { postcss: resolve(__dirname) },
  server: { fs: { allow: [__dirname] } },
  build: {
    outDir: resolve(__dirname, 'dist-web'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'web/index.html'),
        kiosk: resolve(__dirname, 'web/kiosk.html'),
      },
    },
  },
});
