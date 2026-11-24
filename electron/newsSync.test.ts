import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createNewsSync, type NewsSyncState } from './newsSync';

const fixture = JSON.parse(readFileSync(path.join(__dirname, '../lib/__fixtures__/wp-posts.json'), 'utf-8'));

function fakeFetch(opts: { offline?: boolean } = {}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    if (opts.offline) throw new TypeError('fetch failed');
    const url = String(input);
    if (url.includes('/wp-json/')) {
      return new Response(JSON.stringify(fixture), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { status: 200 });
  }) as typeof fetch;
}

const dirs: string[] = [];
function tempDir(): string {
  const d = mkdtempSync(path.join(tmpdir(), 'gg-news-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('createNewsSync', () => {
  it('pobiera wpisy, zapisuje cache i zdjęcia lokalnie', async () => {
    const dir = tempDir();
    const updates: NewsSyncState[] = [];
    const sync = createNewsSync({
      base: 'https://example.edu.pl',
      cacheFile: path.join(dir, 'news.json'),
      imagesDir: path.join(dir, 'news'),
      publicPrefix: '/uploads/news',
      onUpdate: (s) => updates.push(s),
      fetchImpl: fakeFetch(),
    });
    const st = await sync.syncNow();
    sync.stop();
    expect(st.lastError).toBeNull();
    expect(st.items).toHaveLength(4);
    expect(st.items[0].localImage).toBe('/uploads/news/22074.jpg');
    expect(readdirSync(path.join(dir, 'news')).sort()).toEqual(['22037.jpg', '22048.jpg', '22074.jpg']);
    expect(JSON.parse(readFileSync(path.join(dir, 'news.json'), 'utf-8')).items).toHaveLength(4);
    expect(updates.at(-1)?.syncing).toBe(false);
  });

  it('bez internetu zostaje przy ostatnim cache i zapisuje błąd', async () => {
    const dir = tempDir();
    const base = {
      base: 'https://example.edu.pl',
      cacheFile: path.join(dir, 'news.json'),
      imagesDir: path.join(dir, 'news'),
      publicPrefix: '/uploads/news',
      onUpdate: () => {},
    };
    const online = createNewsSync({ ...base, fetchImpl: fakeFetch() });
    await online.syncNow();
    online.stop();

    const offline = createNewsSync({ ...base, fetchImpl: fakeFetch({ offline: true }) });
    offline.start();
    const st = await offline.syncNow();
    offline.stop();
    expect(st.items).toHaveLength(4);
    expect(st.lastError).toBe('fetch failed');
    expect(st.nextSyncAt).not.toBeNull();
    expect(existsSync(path.join(dir, 'news', '22074.jpg'))).toBe(true);
  });

  it('dwa kliknięcia "Pobierz teraz" = jedno pobieranie', async () => {
    const dir = tempDir();
    let calls = 0;
    const counting = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/wp-json/')) calls++;
      return fakeFetch()(input, init);
    }) as typeof fetch;
    const sync = createNewsSync({
      base: 'https://example.edu.pl',
      cacheFile: path.join(dir, 'news.json'),
      imagesDir: path.join(dir, 'news'),
      publicPrefix: '/uploads/news',
      onUpdate: () => {},
      fetchImpl: counting,
    });
    await Promise.all([sync.syncNow(), sync.syncNow()]);
    sync.stop();
    expect(calls).toBe(1);
  });
});
