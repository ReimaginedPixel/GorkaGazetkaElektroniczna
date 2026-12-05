// electron/preload.ts: bezpieczny most do renderera (contextIsolation + sandbox).
//
// To JEDYNE połączenie między procesem main a Reactem. Renderer nie ma
// dostępu do Node ani do ipcRenderer; widzi tylko obiekt window.gazetka
// z funkcjami poniżej (typ: GazetkaApi, deklaracja w src/global.d.ts).
// Kanały IPC obsługuje electron/main.ts (ipcMain.handle i broadcastConfig).
// Podgląd w przeglądarce (src/web/kiosk.tsx) podstawia własną atrapę
// window.gazetka o tym samym kształcie, więc zmiana tutaj wymaga zmiany tam.
// Preload działa w sandboksie: importuj tylko 'electron' (contextBridge,
// ipcRenderer) i typy, żadnych modułów Node.
import { contextBridge, ipcRenderer } from 'electron';
import type { AppConfig, ScreenCommand, ScreenReport } from '../lib/types';
import type { NewsSyncState } from '../lib/schoolNews';

const api = {
  /** Pobierz aktualny config (po starcie). */
  getConfig: (): Promise<AppConfig> => ipcRenderer.invoke('config:get'),

  /** Subskrybuj zmiany configu (hot-reload). Zwraca funkcję odpinającą. */
  onConfigUpdate: (cb: (cfg: AppConfig) => void): (() => void) => {
    const listener = (_e: unknown, cfg: AppConfig) => cb(cfg);
    ipcRenderer.on('config:update', listener);
    return () => ipcRenderer.removeListener('config:update', listener);
  },

  /** Aktualności ze strony szkoły (ostatni stan, także z cache offline). */
  getNews: (): Promise<NewsSyncState | null> => ipcRenderer.invoke('news:get'),

  /** Subskrybuj nowe aktualności (codzienne pobieranie / "Pobierz teraz"). */
  onNewsUpdate: (cb: (state: NewsSyncState) => void): (() => void) => {
    const listener = (_e: unknown, state: NewsSyncState) => cb(state);
    ipcRenderer.on('news:update', listener);
    return () => ipcRenderer.removeListener('news:update', listener);
  },

  /** Polecenia z panelu admina: poprzedni/następny slajd, pauza, pokaż panel. */
  onScreenCommand: (cb: (cmd: ScreenCommand) => void): (() => void) => {
    const listener = (_e: unknown, cmd: ScreenCommand) => cb(cmd);
    ipcRenderer.on('screen:command', listener);
    return () => ipcRenderer.removeListener('screen:command', listener);
  },

  /** Co jest teraz na ekranie (sygnał życia dla panelu admina). */
  reportScreen: (state: ScreenReport): void => ipcRenderer.send('screen:state', state),

  /** Port i protokół panelu admina: renderer ładuje z niego wgrane zdjęcia (/uploads). */
  getAdminInfo: (): Promise<{ port: number; protocol: 'http' | 'https'; urls: string[] }> =>
    ipcRenderer.invoke('admin:info'),
};

contextBridge.exposeInMainWorld('gazetka', api);

export type GazetkaApi = typeof api;
