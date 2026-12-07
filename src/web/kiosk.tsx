// Wejście podglądu w przeglądarce: ten sam ekran co w kiosku, ale bez Electrona.
// Zamiast IPC config pochodzi z przykładowych danych, a strona-rama (index.html)
// steruje zegarem, alarmem i motywem przez postMessage.
//
// Jak to się łączy:
// - web/kiosk.html ładuje ten plik; web/index.html (src/web/shell.ts) osadza
//   kiosk.html w <iframe> i skaluje go do okna.
// - window.gazetka niżej to atrapa API z electron/preload.ts (ten sam typ
//   GazetkaApi), więc <App /> działa bez zmian.
// - Protokół postMessage (tylko ten sam origin):
//     rama -> kiosk: { type: 'gazetka-demo', mode?, alarm?, theme? }
//     kiosk -> rama: { type: 'gazetka-demo-state', mode, alarm, theme }
//   po każdej zmianie, żeby rama podświetliła aktywne przyciski.
// - Parametry URL kiosk.html (np. do zrzutów ekranu bez ramy):
//     ?mode=lesson|break|longBreak|beforeSchool|afterSchool|weekend|ferie|live
//     &theme=dark|light|auto   &alarm=1   &panel=instagram (tylko ten panel)
// - Tryb przesuwa zegar przez setClockTarget() (src/util/clock.ts).

import '@fontsource-variable/schibsted-grotesk';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { fetchSchoolNews, SCHOOL_WP_BASE, type NewsSyncState } from '@lib/schoolNews';
import type { AppConfig } from '@lib/types';
import App from '../App';
import { demo, offlineNews } from '../demo/demo';
import '../index.css';
import '../styles/motion.css';
import { setClockTarget } from '../util/clock';
import { buildDemoConfig } from './demoConfig';
import { DEMO_MODES, demoTarget, initialMode, type DemoMode } from './demoStates';

type ThemeChoice = 'auto' | 'dark' | 'light';

interface DemoState {
  mode: DemoMode;
  alarm: boolean;
  theme: ThemeChoice;
}

const base = buildDemoConfig();
const params = new URLSearchParams(location.search);
const paramMode = params.get('mode') as DemoMode | null;
const paramTheme = params.get('theme') as ThemeChoice | null;

// jeden panel w pętli (zrzuty do README i propozycji)
demo.panel = params.get('panel');

const state: DemoState = {
  mode: paramMode && DEMO_MODES.includes(paramMode) ? paramMode : initialMode(base),
  alarm: params.get('alarm') === '1',
  theme: paramTheme === 'auto' || paramTheme === 'light' ? paramTheme : 'dark',
};

const listeners = new Set<(cfg: AppConfig) => void>();
const newsListeners = new Set<(state: NewsSyncState) => void>();
let news: NewsSyncState = {
  items: offlineNews(),
  lastSyncAt: null,
  lastError: null,
  nextSyncAt: null,
  newCount: 0,
  syncing: false,
};

if (!params.has('offline')) {
  fetchSchoolNews(SCHOOL_WP_BASE, 8)
    .then((items) => {
      if (!items.length) return;
      news = { ...news, items, lastSyncAt: Date.now() };
      newsListeners.forEach((fn) => fn(news));
    })
    .catch(() => {});
}

function currentConfig(): AppConfig {
  return {
    ...base,
    announcements: state.alarm
      ? [
          ...base.announcements,
          {
            id: 'demo-alarm',
            text: 'Próbny alarm: tak wygląda pilne ogłoszenie na cały ekran.',
            urgent: true,
          },
        ]
      : base.announcements,
    theme:
      state.theme === 'auto'
        ? base.theme
        : { ...base.theme, auto: false, mode: state.theme },
  };
}

function apply(): void {
  setClockTarget(demoTarget(state.mode, base));
  const cfg = currentConfig();
  listeners.forEach((fn) => fn(cfg));
  if (window.parent !== window) {
    window.parent.postMessage({ type: 'gazetka-demo-state', ...state }, location.origin);
  }
}

window.gazetka = {
  getConfig: async () => currentConfig(),
  onConfigUpdate: (cb) => {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  getNews: async () => news,
  onNewsUpdate: (cb) => {
    newsListeners.add(cb);
    return () => newsListeners.delete(cb);
  },
  getAdminInfo: async () => ({ port: 8137, protocol: 'http' as const, urls: [] }),
  // w podglądzie nie ma panelu admina, więc nikt nie wysyła poleceń
  onScreenCommand: () => () => {},
  reportScreen: () => {},
};

window.addEventListener('message', (e: MessageEvent) => {
  if (e.origin !== location.origin) return;
  const msg = e.data as Partial<DemoState> & { type?: string };
  if (msg?.type !== 'gazetka-demo') return;
  if (msg.mode && DEMO_MODES.includes(msg.mode)) state.mode = msg.mode;
  if (typeof msg.alarm === 'boolean') state.alarm = msg.alarm;
  if (msg.theme === 'auto' || msg.theme === 'dark' || msg.theme === 'light') state.theme = msg.theme;
  apply();
});

apply();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
