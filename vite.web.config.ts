// Build podglądu w przeglądarce (GitHub Pages): `npm run build:web` -> dist-web/
//
// Dlaczego tak:
// - root = web/, żeby web/index.html i web/kiosk.html trafiły do korzenia
//   dist-web/ (adresy /index.html i /kiosk.html na Pages, bez prefiksu web/).
// - publicDir = ../public: zdjęcia i favicon są wspólne z kioskiem Electrona.
// - css.postcss wskazuje korzeń repo, bo tam są postcss.config.js i
//   tailwind.config.js (inaczej Vite szukałby ich w web/).
// - server.fs.allow = korzeń repo: strony z web/ importują kod z ../src i ../lib.
// - Dwa wejścia HTML: index.html (rama z przyciskami, src/web/shell.ts) i
//   kiosk.html (sam ekran 1920x1080, src/web/kiosk.tsx).
//
// Uwaga: `npm run dev:web` obecnie pokazuje pustą stronę. Skrypty w web/*.html
// mają ścieżki ../src/..., które serwer deweloperski rozwiązuje względem root
// (web/src/...), a CSP w <meta> (script-src 'self') blokuje wstrzykiwany
// skrypt React Refresh. Do podglądu lokalnie użyj:
//   npm run build:web && npx vite preview --config vite.web.config.ts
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
