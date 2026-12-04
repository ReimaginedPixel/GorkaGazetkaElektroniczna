// window.gazetka: API wystawione przez electron/preload.ts (w Electronie) albo
// atrapa z src/web/kiosk.tsx (podgląd w przeglądarce). Komponenty nie wołają
// go bezpośrednio, tylko przez hooki useConfig() i useAdminBase().
import type { GazetkaApi } from '../electron/preload';

declare global {
  interface Window {
    gazetka: GazetkaApi;
  }
}

export {};
