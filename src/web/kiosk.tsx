// Wejście podglądu w przeglądarce: ten sam ekran co w kiosku, ale bez Electrona.
// Zamiast IPC config pochodzi z przykładowych danych, a strona-rama (index.html)
// steruje zegarem, alarmem i motywem przez postMessage.

import React from 'react';
import { createRoot } from 'react-dom/client';
import type { AppConfig } from '@lib/types';
import App from '../App';
import '../index.css';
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

const state: DemoState = {
  mode: paramMode && DEMO_MODES.includes(paramMode) ? paramMode : initialMode(base),
  alarm: params.get('alarm') === '1',
  theme: paramTheme === 'auto' || paramTheme === 'light' ? paramTheme : 'dark',
};

const listeners = new Set<(cfg: AppConfig) => void>();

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
  getAdminInfo: async () => ({ port: 8137, protocol: 'http' as const }),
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
