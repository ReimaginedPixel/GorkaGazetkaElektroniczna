/** @type {import('tailwindcss').Config} */
module.exports = {
  // web/*.html (podgląd na GitHub Pages) celowo nie jest skanowany: strona
  // podglądu ma własny CSS (src/web/shell.css). Klasa Tailwinda użyta tylko
  // w web/kiosk.html (np. bg-ink na <body>) musi więc wystąpić też w src/
  // albo w index.html, inaczej nie trafi do CSS.
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Tło kiosku: bardzo ciemne, wysoki kontrast (digital signage).
        ink: '#0A0A0A',
        // Kolor = STATUS, nie dekoracja. Kolory pozostałych statusów (lekcja,
        // przerwa, długa przerwa, dzień wolny) są w src/statusTheme.ts.
        status: {
          alarm: '#EF4444', // czerwony: alarm / pilne
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'SF Pro Display',
          'SF Pro Text',
          '-apple-system',
          'system-ui',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      fontSize: {
        // Skala "z 5–10 m": jedna informacja = największy element ekranu.
        timer: ['28vh', { lineHeight: '0.9', letterSpacing: '-0.03em' }],
        'timer-sm': ['18vh', { lineHeight: '0.92', letterSpacing: '-0.02em' }],
        mega: ['12vh', { lineHeight: '1', letterSpacing: '-0.02em' }],
        hero: ['8vh', { lineHeight: '1.02' }],
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        // Ken Burns: powolny zoom/pan zdjęć w feedzie.
        kenburns: {
          '0%': { transform: 'scale(1.02) translate(0, 0)' },
          '100%': { transform: 'scale(1.15) translate(-1.5%, -1%)' },
        },
        // Wolno dryfująca poświata tła w kolorze statusu.
        aurora: {
          '0%, 100%': { transform: 'translate(-4%, -2%) scale(1)' },
          '50%': { transform: 'translate(5%, 4%) scale(1.15)' },
        },
      },
      animation: {
        marquee: 'marquee var(--marquee-duration, 40s) linear infinite',
        kenburns: 'kenburns 24s ease-in-out both',
        aurora: 'aurora 18s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
