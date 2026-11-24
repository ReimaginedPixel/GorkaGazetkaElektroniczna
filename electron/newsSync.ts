// ─────────────────────────────────────────────────────────────────────────
// electron/newsSync.ts — codzienne pobieranie aktualności ze strony szkoły.
//
//  - przy starcie: od razu pokazuje ostatni cache (działa bez internetu),
//    potem próbuje pobrać świeże wpisy,
//  - codziennie o `syncHour` (domyślnie 6:00) pobiera ponownie,
//  - przy błędzie sieci: zostaje przy cache i ponawia za 30 min,
//  - zdjęcia zapisuje lokalnie (uploads/news), żeby ekran nie zależał od sieci,
//  - cache zapisywany atomowo (plik tymczasowy + rename).
// ─────────────────────────────────────────────────────────────────────────

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fetchSchoolNews, msUntilNextHour, type NewsSyncState, type SchoolNewsItem } from '../lib/schoolNews';

export type { NewsSyncState };

const RETRY_MS = 30 * 60 * 1000;
const TIMEOUT_MS = 20 * 1000;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export interface NewsSyncOptions {
  base: string;
  perPage?: number;
  /** np. userData/news.json */
  cacheFile: string;
  /** np. userData/uploads/news (serwowane przez serwer admina jako /uploads/news) */
  imagesDir: string;
  /** Prefiks URL, pod którym renderer widzi imagesDir, np. "/uploads/news". */
  publicPrefix: string;
  syncHour?: number;
  onUpdate: (state: NewsSyncState) => void;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

export interface NewsSync {
  start: () => void;
  stop: () => void;
  syncNow: () => Promise<NewsSyncState>;
  getState: () => NewsSyncState;
}

function extOf(url: string): string {
  const m = /\.(jpe?g|png|webp|gif)(?:$|\?)/i.exec(new URL(url).pathname);
  return m ? `.${m[1].toLowerCase().replace('jpeg', 'jpg')}` : '.jpg';
}

export function createNewsSync(opts: NewsSyncOptions): NewsSync {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const now = opts.now ?? (() => new Date());
  const syncHour = opts.syncHour ?? 6;
  let timer: NodeJS.Timeout | null = null;
  let running: Promise<NewsSyncState> | null = null;

  const state: NewsSyncState = { items: [], lastSyncAt: null, lastError: null, nextSyncAt: null, newCount: 0, syncing: false };

  const emit = () => opts.onUpdate({ ...state, items: state.items.slice() });

  function loadCache(): void {
    try {
      if (!existsSync(opts.cacheFile)) return;
      const cached = JSON.parse(readFileSync(opts.cacheFile, 'utf-8')) as { items?: SchoolNewsItem[]; lastSyncAt?: number };
      if (Array.isArray(cached.items)) state.items = cached.items;
      if (typeof cached.lastSyncAt === 'number') state.lastSyncAt = cached.lastSyncAt;
    } catch (err) {
      console.error('[news] Uszkodzony cache, pomijam:', err);
    }
  }

  function saveCache(): void {
    const tmp = `${opts.cacheFile}.tmp`;
    writeFileSync(tmp, JSON.stringify({ items: state.items, lastSyncAt: state.lastSyncAt }, null, 2), 'utf-8');
    renameSync(tmp, opts.cacheFile);
  }

  async function downloadImage(item: SchoolNewsItem, signal: AbortSignal): Promise<void> {
    if (!item.imageUrl) return;
    const file = `${item.id}${extOf(item.imageUrl)}`;
    const target = path.join(opts.imagesDir, file);
    if (!existsSync(target)) {
      const res = await fetchImpl(item.imageUrl, { signal });
      if (!res.ok) throw new Error(`Zdjęcie HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > MAX_IMAGE_BYTES) throw new Error('Zdjęcie za duże');
      writeFileSync(`${target}.tmp`, buf);
      renameSync(`${target}.tmp`, target);
    }
    item.localImage = `${opts.publicPrefix}/${file}`;
  }

  function pruneImages(keep: SchoolNewsItem[]): void {
    const wanted = new Set(keep.map((i) => i.localImage?.split('/').pop()).filter(Boolean));
    for (const f of readdirSync(opts.imagesDir)) {
      if (!wanted.has(f)) {
        try { unlinkSync(path.join(opts.imagesDir, f)); } catch { /* plik w użyciu — spróbujemy jutro */ }
      }
    }
  }

  function schedule(ms: number): void {
    if (timer) clearTimeout(timer);
    state.nextSyncAt = now().getTime() + ms;
    timer = setTimeout(() => { void syncNow(); }, ms);
  }

  async function doSync(): Promise<NewsSyncState> {
    state.syncing = true;
    emit();
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const items = await fetchSchoolNews(opts.base, opts.perPage ?? 8, ctrl.signal, fetchImpl);
      if (items.length === 0) throw new Error('Strona zwróciła pustą listę wpisów');
      if (!existsSync(opts.imagesDir)) mkdirSync(opts.imagesDir, { recursive: true });
      for (const item of items) {
        try {
          await downloadImage(item, ctrl.signal);
        } catch (err) {
          console.warn(`[news] Brak zdjęcia dla wpisu ${item.id}:`, (err as Error).message);
        }
      }
      const known = new Set(state.items.map((i) => i.id));
      state.newCount = state.lastSyncAt === null ? 0 : items.filter((i) => !known.has(i.id)).length;
      state.items = items;
      state.lastSyncAt = now().getTime();
      state.lastError = null;
      saveCache();
      pruneImages(items);
      schedule(msUntilNextHour(now(), syncHour));
    } catch (err) {
      state.lastError = (err as Error).name === 'AbortError' ? 'Przekroczono czas połączenia' : (err as Error).message;
      console.error('[news] Pobieranie nieudane, zostaję przy cache:', state.lastError);
      schedule(RETRY_MS);
    } finally {
      clearTimeout(t);
      state.syncing = false;
      emit();
    }
    return { ...state, items: state.items.slice() };
  }

  function syncNow(): Promise<NewsSyncState> {
    // Jedno pobieranie naraz (przycisk w panelu + timer nie zdublują się).
    if (!running) running = doSync().finally(() => { running = null; });
    return running;
  }

  return {
    start() {
      loadCache();
      emit();
      void syncNow();
    },
    stop() {
      if (timer) clearTimeout(timer);
      timer = null;
    },
    syncNow,
    getState: () => ({ ...state, items: state.items.slice() }),
  };
}
