import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fetchTiktokVideo, isTiktokUrl } from './tiktok';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

function fakeFetch(routes: Record<string, { status?: number; json?: unknown; body?: Buffer; type?: string }>) {
  return async (url: string) => {
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    if (!key) throw new Error(`brak sieci: ${url}`);
    const r = routes[key];
    return {
      ok: (r.status ?? 200) < 400,
      status: r.status ?? 200,
      headers: { get: (n: string) => (n === 'content-length' && r.body ? String(r.body.length) : null) },
      json: async () => r.json,
      arrayBuffer: async () => new Uint8Array(r.body ?? Buffer.alloc(0)).buffer,
    };
  };
}

describe('TikTok', () => {
  it('rozpoznaje linki do filmików', () => {
    expect(isTiktokUrl('https://www.tiktok.com/@gorka/video/7311')).toBe(true);
    expect(isTiktokUrl('https://vm.tiktok.com/ZMabc/')).toBe(true);
    expect(isTiktokUrl('http://www.tiktok.com/@gorka/video/7311')).toBe(false);
    expect(isTiktokUrl('https://tiktok.com.evil.example/x')).toBe(false);
  });

  it('zapisuje tytuł, autora i miniaturę lokalnie', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'tt-'));
    const url = 'https://www.tiktok.com/@gorka/video/1';
    const { video, warning } = await fetchTiktokVideo(
      url,
      dir,
      fakeFetch({
        'https://www.tiktok.com/oembed': { json: { title: 'Trzy dni w Pradze', author_unique_id: 'gorka', thumbnail_url: 'https://p16.tiktokcdn.com/t.jpg' } },
        'https://p16.tiktokcdn.com/': { body: JPEG },
      }),
    );
    expect(warning).toBe('');
    expect(video).toMatchObject({ url, title: 'Trzy dni w Pradze', author: 'gorka' });
    expect(video.thumbnail).toMatch(/^\/uploads\/tiktok\/[0-9a-f]{16}\.jpg$/);
    expect(readFileSync(path.join(dir, video.thumbnail!.replace('/uploads/', '')))).toEqual(JPEG);
  });

  it('bez sieci albo z obcą treścią dodaje sam link', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'tt-'));
    const offline = await fetchTiktokVideo('https://www.tiktok.com/@a/video/2', dir, fakeFetch({}));
    expect(offline.video.title).toBe('Filmik na TikToku');
    expect(offline.warning).toMatch(/QR/);
    const html = await fetchTiktokVideo(
      'https://www.tiktok.com/@a/video/3',
      dir,
      fakeFetch({
        'https://www.tiktok.com/oembed': { json: { title: 'X', thumbnail_url: 'https://p16.tiktokcdn.com/t.jpg' } },
        'https://p16.tiktokcdn.com/': { body: Buffer.from('<html>') },
      }),
    );
    expect(html.video.thumbnail).toBeUndefined();
    expect(existsSync(path.join(dir, 'tiktok'))).toBe(false);
  });
});
