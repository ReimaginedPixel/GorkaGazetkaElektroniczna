// electron/tiktok.ts: filmik z TikToka z samego linku.
//
// Admin wkleja link do filmiku, a serwer pyta publiczne oEmbed TikToka
// (https://www.tiktok.com/oembed?url=..., bez klucza i bez logowania) o tytuł,
// autora i miniaturę. Miniatura zapisuje się lokalnie w uploads/tiktok, więc
// ekran pokazuje ją bez internetu i bez ładowania obcych adresów w kiosku.
// Gdy oEmbed nie odpowie, filmik i tak trafia na ekran: z kodem QR, bez obrazka.

import crypto from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { TiktokVideo } from '../lib/types';

/** Link do filmiku (także skrócony vm.tiktok.com). */
export const TIKTOK_URL = /^https:\/\/(www\.|vm\.|vt\.|m\.)?tiktok\.com\/[^\s]+$/i;

export function isTiktokUrl(url: string): boolean {
  return TIKTOK_URL.test(url.trim()) && url.length <= 500;
}

const MAX_THUMB = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

type FetchLike = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
  arrayBuffer(): Promise<ArrayBuffer>;
}>;

function withTimeout(): { signal: AbortSignal; done: () => void } {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  return { signal: ctrl.signal, done: () => clearTimeout(id) };
}

/** Pierwsze bajty obrazka -> rozszerzenie (tylko JPEG, PNG, WebP). */
function imageExt(buf: Buffer): string | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return '.webp';
  return null;
}

export interface TiktokFetchResult {
  video: TiktokVideo;
  /** Ostrzeżenie dla admina (np. brak miniatury), puste gdy wszystko się udało. */
  warning: string;
}

/**
 * Pobiera tytuł i miniaturę filmiku. Nigdy nie rzuca: przy błędach sieci
 * zwraca filmik z samym linkiem i ostrzeżeniem.
 */
export async function fetchTiktokVideo(
  url: string,
  uploadsDir: string,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<TiktokFetchResult> {
  const clean = url.trim();
  const base: TiktokVideo = { url: clean, title: 'Filmik na TikToku', addedAt: new Date().toISOString() };
  let meta: Record<string, unknown>;
  {
    const t = withTimeout();
    try {
      const r = await fetchImpl(`https://www.tiktok.com/oembed?url=${encodeURIComponent(clean)}`, {
        signal: t.signal,
        headers: { Accept: 'application/json' },
      });
      if (!r.ok) return { video: base, warning: `TikTok nie zwrócił danych filmiku (HTTP ${r.status}). Na ekranie będzie sam kod QR.` };
      const j = await r.json();
      meta = j && typeof j === 'object' ? (j as Record<string, unknown>) : {};
    } catch {
      return { video: base, warning: 'Brak połączenia z TikTokiem. Na ekranie będzie sam kod QR.' };
    } finally {
      t.done();
    }
  }

  const title = typeof meta.title === 'string' && meta.title.trim() ? meta.title.trim().slice(0, 150) : base.title;
  const author =
    typeof meta.author_unique_id === 'string' && meta.author_unique_id
      ? meta.author_unique_id
      : typeof meta.author_name === 'string'
        ? meta.author_name
        : undefined;
  const video: TiktokVideo = { ...base, title, author };

  const thumbUrl = typeof meta.thumbnail_url === 'string' ? meta.thumbnail_url : '';
  if (!/^https:\/\//.test(thumbUrl)) return { video, warning: 'Filmik dodany bez miniatury.' };

  const t = withTimeout();
  try {
    const r = await fetchImpl(thumbUrl, { signal: t.signal });
    const len = Number(r.headers.get('content-length') ?? 0);
    if (!r.ok || len > MAX_THUMB) return { video, warning: 'Nie udało się pobrać miniatury filmiku.' };
    const buf = Buffer.from(await r.arrayBuffer());
    const ext = imageExt(buf);
    if (!ext || buf.length > MAX_THUMB) return { video, warning: 'Miniatura filmiku nie jest obrazkiem.' };
    const dir = path.join(uploadsDir, 'tiktok');
    await mkdir(dir, { recursive: true });
    const name = `${crypto.createHash('sha256').update(clean).digest('hex').slice(0, 16)}${ext}`;
    await writeFile(path.join(dir, name), buf);
    return { video: { ...video, thumbnail: `/uploads/tiktok/${name}` }, warning: '' };
  } catch {
    return { video, warning: 'Nie udało się pobrać miniatury filmiku.' };
  } finally {
    t.done();
  }
}
