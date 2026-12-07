import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import https from 'node:https';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import bcrypt from 'bcryptjs';
import {
  buildAllowList,
  createAdminServer,
  CSRF_HEADER,
  CSRF_VALUE,
  rateLimitKey,
  sniffImageType,
  type AdminServerOptions,
} from './server';
import { DEFAULT_CONFIG } from '../lib/config';
import type { AppConfig } from '../lib/types';

// Wartości tylko do testów (nie są to prawdziwe sekrety).
const PASSWORD = 'tajne-haslo-123';
const NEW_PASSWORD = 'nowe-dlugie-haslo-456';
const SESSION_SECRET = 'sekret-testowy';

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);

interface TestServer {
  base: string;
  port: number;
  dir: string;
  server: Server;
  state: { hash: string; saved: AppConfig | null };
}

const servers: Server[] = [];

async function startServer(extra: Partial<AdminServerOptions> = {}): Promise<TestServer> {
  const dir = mkdtempSync(path.join(tmpdir(), 'gazetka-'));
  const state = { hash: bcrypt.hashSync(PASSWORD, 4), saved: null as AppConfig | null };
  const admin = createAdminServer({
    port: 0,
    host: '127.0.0.1',
    configPath: path.join(dir, 'config.json'),
    envPath: path.join(dir, '.env'),
    uploadsDir: path.join(dir, 'uploads'),
    sessionSecret: SESSION_SECRET,
    getPasswordHash: () => state.hash,
    setPasswordHash: (h) => {
      state.hash = h;
    },
    getConfig: () => DEFAULT_CONFIG,
    onConfigSaved: (c) => {
      state.saved = c;
    },
    ...extra,
  });
  const server = await admin.start();
  servers.push(server);
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return { base: `http://127.0.0.1:${port}`, port, dir, server, state };
}

afterAll(() => {
  for (const s of servers) s.close();
});

function cookieFrom(res: Response): string {
  const all = res.headers.getSetCookie?.() ?? [];
  const sess = all.find((c) => c.startsWith('gg_session='));
  return sess ? sess.split(';')[0] : '';
}

/** POST JSON tak, jak robi to panel (z nagłówkiem CSRF). */
function postJson(base: string, p: string, body: unknown, cookie = ''): Promise<Response> {
  return fetch(`${base}${p}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [CSRF_HEADER]: CSRF_VALUE,
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

async function login(base: string, password = PASSWORD): Promise<string> {
  const res = await postJson(base, '/api/login', { password });
  expect(res.status).toBe(200);
  return cookieFrom(res);
}

/** Surowe żądanie z dowolnym nagłówkiem Host (fetch nie pozwala go podmienić). */
function rawGet(port: number, p: string, host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method: 'GET', headers: { Host: host } }, (res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    });
    req.on('error', reject);
    req.end();
  });
}

describe('serwer admina: autoryzacja', () => {
  let t: TestServer;
  beforeAll(async () => {
    t = await startServer();
  });

  it('odrzuca błędne hasło (401)', async () => {
    const res = await postJson(t.base, '/api/login', { password: 'zle' });
    expect(res.status).toBe(401);
  });

  it('chroni /api/config bez sesji (401)', async () => {
    const res = await fetch(`${t.base}/api/config`);
    expect(res.status).toBe(401);
  });

  it('loguje poprawnym hasłem i ustawia cookie sesji (httpOnly, SameSite=Strict)', async () => {
    const res = await postJson(t.base, '/api/login', { password: PASSWORD });
    expect(res.status).toBe(200);
    expect(cookieFrom(res)).toMatch(/^gg_session=/);
    const raw = res.headers.getSetCookie().find((c) => c.startsWith('gg_session='))!;
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=Strict/i);
  });

  it('z ważną sesją zwraca config i pozwala zapisać', async () => {
    const cookie = await login(t.base);
    const get = await fetch(`${t.base}/api/config`, { headers: { Cookie: cookie } });
    expect(get.status).toBe(200);
    const body = await get.json();
    expect(body.config.school).toBeDefined();

    const post = await postJson(t.base, '/api/config', { ...DEFAULT_CONFIG, luckyNumber: 17 }, cookie);
    expect(post.status).toBe(200);
    expect(t.state.saved?.luckyNumber).toBe(17);
    const onDisk = JSON.parse(readFileSync(path.join(t.dir, 'config.json'), 'utf-8'));
    expect(onDisk.luckyNumber).toBe(17);
  });

  it('odrzuca fałszywy token sesji', async () => {
    const res = await fetch(`${t.base}/api/config`, {
      headers: { Cookie: 'gg_session=podrobiony.token' },
    });
    expect(res.status).toBe(401);
  });

  it('wylogowanie unieważnia token na serwerze (skopiowane cookie przestaje działać)', async () => {
    const cookie = await login(t.base);
    const out = await postJson(t.base, '/api/logout', {}, cookie);
    expect(out.status).toBe(200);
    const res = await fetch(`${t.base}/api/config`, { headers: { Cookie: cookie } });
    expect(res.status).toBe(401);
  });

  it('/api/me bez sesji nie zdradza nazwy szkoły ani adresów IP', async () => {
    const res = await fetch(`${t.base}/api/me`);
    expect(await res.json()).toEqual({ authenticated: false });
  });
});

describe('serwer admina: CSRF i walidacja', () => {
  let t: TestServer;
  let cookie: string;
  beforeAll(async () => {
    t = await startServer();
    cookie = await login(t.base);
  });

  it('odrzuca POST bez nagłówka panelu (403)', async () => {
    const res = await fetch(`${t.base}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(DEFAULT_CONFIG),
    });
    expect(res.status).toBe(403);
  });

  it('odrzuca POST z treścią inną niż JSON (formularz text/plain)', async () => {
    const res = await fetch(`${t.base}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', Cookie: cookie, [CSRF_HEADER]: CSRF_VALUE },
      body: '{"a":1}',
    });
    expect(res.status).toBe(415);
  });

  it('nie resetuje configu do domyślnego przy pustym body', async () => {
    t.state.saved = null;
    const res = await postJson(t.base, '/api/config', {}, cookie);
    expect(res.status).toBe(400);
    expect(t.state.saved).toBeNull();
  });

  it('nie zwraca stack trace przy zepsutym JSON', async () => {
    const res = await fetch(`${t.base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: CSRF_VALUE },
      body: '{zly json',
    });
    expect(res.status).toBe(400);
    const text = await res.text();
    expect(text).not.toMatch(/at |node_modules|\//);
  });
});

describe('serwer admina: zmiana hasła', () => {
  let t: TestServer;
  beforeAll(async () => {
    t = await startServer();
  });

  it('wymaga obecnego hasła', async () => {
    const cookie = await login(t.base);
    const noCurrent = await postJson(t.base, '/api/password', { newPassword: NEW_PASSWORD }, cookie);
    expect(noCurrent.status).toBe(403);
    const wrong = await postJson(t.base, '/api/password', { currentPassword: 'zle', newPassword: NEW_PASSWORD }, cookie);
    expect(wrong.status).toBe(403);
    expect(bcrypt.compareSync(PASSWORD, t.state.hash)).toBe(true);
  });

  it('wymaga co najmniej 12 znaków', async () => {
    const cookie = await login(t.base);
    const res = await postJson(t.base, '/api/password', { currentPassword: PASSWORD, newPassword: 'krotkie123' }, cookie);
    expect(res.status).toBe(400);
  });

  it('zmiana hasła unieważnia inne sesje i wydaje nową sesję zmieniającemu', async () => {
    const other = await login(t.base);
    const mine = await login(t.base);
    const res = await postJson(t.base, '/api/password', { currentPassword: PASSWORD, newPassword: NEW_PASSWORD }, mine);
    expect(res.status).toBe(200);
    const fresh = cookieFrom(res);
    expect(fresh).toMatch(/^gg_session=/);

    const oldOther = await fetch(`${t.base}/api/config`, { headers: { Cookie: other } });
    expect(oldOther.status).toBe(401);
    const oldMine = await fetch(`${t.base}/api/config`, { headers: { Cookie: mine } });
    expect(oldMine.status).toBe(401);
    const withFresh = await fetch(`${t.base}/api/config`, { headers: { Cookie: fresh } });
    expect(withFresh.status).toBe(200);

    expect(readFileSync(path.join(t.dir, '.env'), 'utf-8')).toMatch(/^ADMIN_PASSWORD_HASH=\$2/m);
  });
});

describe('serwer admina: upload zdjęć', () => {
  let t: TestServer;
  let cookie: string;
  beforeAll(async () => {
    t = await startServer();
    cookie = await login(t.base);
  });

  function upload(name: string, type: string, data: Buffer | string): Promise<Response> {
    const fd = new FormData();
    fd.append('photo', new Blob([data], { type }), name);
    return fetch(`${t.base}/api/upload`, {
      method: 'POST',
      headers: { Cookie: cookie, [CSRF_HEADER]: CSRF_VALUE },
      body: fd,
    });
  }

  it('odrzuca HTML udający PNG i usuwa plik', async () => {
    const res = await upload('x.html', 'image/png', '<script>alert(1)</script>');
    expect(res.status).toBe(400);
    expect(readdirSync(path.join(t.dir, 'uploads'))).toEqual([]);
  });

  it('odrzuca SVG', async () => {
    const res = await upload('x.svg', 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>');
    expect(res.status).toBe(400);
  });

  it('prawdziwy PNG dostaje rozszerzenie od serwera, nie z nazwy pliku', async () => {
    const res = await upload('x.html', 'image/png', PNG_BYTES);
    expect(res.status).toBe(200);
    const { url } = await res.json();
    expect(url).toMatch(/^\/uploads\/[\w-]+\.png$/);
    expect(existsSync(path.join(t.dir, url))).toBe(true);

    const img = await fetch(`${t.base}${url}`);
    expect(img.status).toBe(200);
    expect(img.headers.get('content-type')).toBe('image/png');
    expect(img.headers.get('x-content-type-options')).toBe('nosniff');
    expect(img.headers.get('content-security-policy')).toMatch(/sandbox/);
  });

  it('serwuje /uploads z nagłówkami blokującymi skrypty nawet dla pliku .html', async () => {
    writeFileSync(path.join(t.dir, 'uploads', 'stary.html'), '<script>alert(1)</script>');
    const res = await fetch(`${t.base}/uploads/stary.html`);
    expect(res.headers.get('content-security-policy')).toMatch(/default-src 'none'.*sandbox/);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });
});

describe('serwer admina: sieć i nagłówki', () => {
  let t: TestServer;
  beforeAll(async () => {
    t = await startServer();
  });

  it('strona panelu ma CSP z hashem swojego jedynego skryptu', async () => {
    const res = await fetch(`${t.base}/`);
    const html = await res.text();
    const script = /<script>([\s\S]*?)<\/script>/i.exec(html)![1];
    const hash = crypto.createHash('sha256').update(script, 'utf8').digest('base64');
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain(`script-src 'sha256-${hash}'`);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(res.headers.get('x-frame-options')).toBe('DENY');
  });

  it('odrzuca obcy nagłówek Host (DNS rebinding)', async () => {
    expect(await rawGet(t.port, '/api/me', 'evil.example.com')).toBe(421);
    expect(await rawGet(t.port, '/api/me', `127.0.0.1:${t.port}`)).toBe(200);
    expect(await rawGet(t.port, '/api/me', `localhost:${t.port}`)).toBe(200);
  });

  it('przyjmuje dodatkową nazwę z ADMIN_HOSTNAMES', async () => {
    const t2 = await startServer({ extraHostnames: ['gazetka.szkola.example'] });
    expect(await rawGet(t2.port, '/api/me', `gazetka.szkola.example:${t2.port}`)).toBe(200);
  });

  it('blokuje klientów spoza ADMIN_ALLOWED_CIDRS (403)', async () => {
    const t2 = await startServer({ allowedCidrs: ['10.0.0.0/8'] });
    const res = await fetch(`${t2.base}/api/me`);
    expect(res.status).toBe(403);
  });
});

function hasOpenssl(): boolean {
  try {
    execFileSync('openssl', ['version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

describe.skipIf(!hasOpenssl())('serwer admina: HTTPS', () => {
  it('z certyfikatem działa po HTTPS i ustawia cookie Secure', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gazetka-tls-'));
    const keyPath = path.join(dir, 'key.pem');
    const certPath = path.join(dir, 'cert.pem');
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
      '-keyout', keyPath, '-out', certPath, '-subj', '/CN=localhost',
    ], { stdio: 'ignore' });
    const cert = readFileSync(certPath, 'utf-8');
    const t = await startServer({ tls: { cert, key: readFileSync(keyPath, 'utf-8') } });

    const res = await new Promise<http.IncomingMessage>((resolve, reject) => {
      const req = https.request(
        {
          host: '127.0.0.1',
          port: t.port,
          path: '/api/login',
          method: 'POST',
          ca: cert,
          servername: 'localhost',
          checkServerIdentity: () => undefined,
          headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: CSRF_VALUE },
        },
        (r) => {
          r.resume();
          resolve(r);
        },
      );
      req.on('error', reject);
      req.end(JSON.stringify({ password: PASSWORD }));
    });
    expect(res.statusCode).toBe(200);
    const setCookie = (res.headers['set-cookie'] ?? []).find((c) => c.startsWith('gg_session='))!;
    expect(setCookie).toMatch(/; Secure/i);
  });
});

describe('helpery bezpieczeństwa', () => {
  it('buildAllowList odrzuca niepoprawne wpisy i rozpoznaje adresy', () => {
    expect(() => buildAllowList(['10.0.0.0/33'])).toThrow();
    expect(() => buildAllowList(['nie-ip'])).toThrow();
    const list = buildAllowList(['192.168.0.0/16', 'fc00::/7'])!;
    expect(list.check('192.168.5.5', 'ipv4')).toBe(true);
    expect(list.check('8.8.8.8', 'ipv4')).toBe(false);
    expect(list.check('fd12::1', 'ipv6')).toBe(true);
    expect(buildAllowList(['*'])).toBeNull();
  });

  it('rateLimitKey przycina IPv6 do /64 i zdejmuje prefiks IPv4-mapped', () => {
    expect(rateLimitKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:0db8:0001:0002::/64');
    expect(rateLimitKey('2001:db8:1:2::1')).toBe(rateLimitKey('2001:db8:1:2:ffff::9'));
    expect(rateLimitKey('fe80::1%eth0')).toBe('fe80:0000:0000:0000::/64');
    expect(rateLimitKey('::ffff:192.168.1.7')).toBe('192.168.1.7');
  });

  it('sniffImageType rozpoznaje obrazy po magicznych bajtach', () => {
    expect(sniffImageType(PNG_BYTES)).toBe('image/png');
    expect(sniffImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImageType(Buffer.from('GIF89a......'))).toBe('image/gif');
    expect(sniffImageType(Buffer.from('RIFF\0\0\0\0WEBP'))).toBe('image/webp');
    expect(sniffImageType(Buffer.from('<html><script>'))).toBeNull();
  });
});

describe('serwer admina: ekran na korytarzu', () => {
  let t: TestServer;
  let cookie: string;
  const sent: unknown[] = [];
  beforeAll(async () => {
    t = await startServer({
      screen: {
        getState: () => ({ kind: 'kalendarz', page: '02 / 09', paused: false, ageSeconds: 1 }),
        capture: async () => Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
        command: (cmd) => {
          sent.push(cmd);
          return true;
        },
      },
    });
    cookie = await login(t.base);
  });

  it('stan i zrzut tylko po zalogowaniu', async () => {
    expect((await fetch(`${t.base}/api/screen`)).status).toBe(401);
    expect((await fetch(`${t.base}/api/screen.jpg`)).status).toBe(401);
    const st = await fetch(`${t.base}/api/screen`, { headers: { Cookie: cookie } });
    expect((await st.json()).screen.kind).toBe('kalendarz');
    const img = await fetch(`${t.base}/api/screen.jpg`, { headers: { Cookie: cookie } });
    expect(img.headers.get('content-type')).toBe('image/jpeg');
    expect(img.headers.get('cache-control')).toBe('no-store');
  });

  it('przekazuje tylko znane polecenia', async () => {
    expect((await postJson(t.base, '/api/screen', { action: 'next' }, cookie)).status).toBe(200);
    expect((await postJson(t.base, '/api/screen', { action: 'pause' }, cookie)).status).toBe(200);
    expect((await postJson(t.base, '/api/screen', { action: 'show', panel: 'tiktok' }, cookie)).status).toBe(200);
    expect((await postJson(t.base, '/api/screen', { action: 'show', panel: '../etc' }, cookie)).status).toBe(400);
    expect((await postJson(t.base, '/api/screen', { action: 'reload' }, cookie)).status).toBe(400);
    expect(sent).toEqual([{ type: 'next' }, { type: 'pause', paused: true }, { type: 'show', panel: 'tiktok' }]);
  });

  it('bez ekranu (np. w testach) podgląd zwraca 404', async () => {
    const other = await startServer();
    const c = await login(other.base);
    expect((await fetch(`${other.base}/api/screen.jpg`, { headers: { Cookie: c } })).status).toBe(404);
  });
});

describe('serwer admina: TikTok i fonty', () => {
  it('dodaje filmik na początek listy i zapisuje config', async () => {
    let cfg: AppConfig = { ...DEFAULT_CONFIG, tiktok: { handle: '', videos: [{ url: 'https://www.tiktok.com/@a/video/1', title: 'Stary' }] } };
    const t = await startServer({
      getConfig: () => cfg,
      onConfigSaved: (c) => {
        cfg = c;
      },
      fetchTiktok: async (url) => ({ video: { url, title: 'Praga', thumbnail: '/uploads/tiktok/x.jpg' }, warning: '' }),
    });
    const cookie = await login(t.base);
    expect((await postJson(t.base, '/api/tiktok', { url: 'https://evil.example/@a' }, cookie)).status).toBe(400);
    const res = await postJson(t.base, '/api/tiktok', { url: 'https://www.tiktok.com/@a/video/2' }, cookie);
    expect(res.status).toBe(200);
    expect(cfg.tiktok.videos.map((v) => v.title)).toEqual(['Praga', 'Stary']);
    const saved = JSON.parse(readFileSync(path.join(t.dir, 'config.json'), 'utf-8'));
    expect(saved.tiktok.videos[0].thumbnail).toBe('/uploads/tiktok/x.jpg');
  });

  it('serwuje krój panelu, ale tylko znane pliki', async () => {
    const t = await startServer();
    const ok = await fetch(`${t.base}/fonts/latin-ext.woff2`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('font/woff2');
    expect((await fetch(`${t.base}/fonts/..%2F..%2Fpackage.json`)).status).toBe(404);
  });
});
