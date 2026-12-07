// ─────────────────────────────────────────────────────────────────────────
// electron/server.ts - serwer panelu administratora (Express), dostęp po LAN.
//
// Bezpieczeństwo:
//  - Logowanie hasłem: porównanie z hashem bcrypt (ADMIN_PASSWORD_HASH z .env).
//  - Sesja: podpisany token (HMAC z SESSION_SECRET i hashem hasła) w cookie
//    httpOnly + SameSite=Strict, z wygasaniem; wylogowanie i zmiana hasła
//    unieważniają tokeny po stronie serwera.
//  - Rate-limit na /api/login i /api/password (IPv6 liczone per /64).
//  - Filtr sieci (ADMIN_ALLOWED_CIDRS), kontrola nagłówka Host (DNS rebinding),
//    nagłówek CSRF na POST, CSP i inne nagłówki bezpieczeństwa.
//  - Opcjonalnie HTTPS (ADMIN_TLS_CERT / ADMIN_TLS_KEY), wtedy cookie Secure.
//  - Upload: tylko JPG/PNG/WebP/GIF sprawdzane po zawartości pliku.
//  - Hasło NIGDY nie jest przechowywane w plaintext; zmiana hasła wymaga
//    obecnego hasła i zapisuje nowy hash bcrypt do .env (ADMIN_PASSWORD_HASH).
// ─────────────────────────────────────────────────────────────────────────

import crypto from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { open, rename, unlink } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { hostname as osHostname, networkInterfaces } from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { createRequire } from 'node:module';
import { saveConfigFile } from '../lib/config';
import { PANEL_IDS, type AppConfig, type ScreenCommand } from '../lib/types';
import { adminHtml } from './adminPage';
import { fetchTiktokVideo, isTiktokUrl } from './tiktok';

const COOKIE = 'gg_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 godzin
export const MIN_PASSWORD_LENGTH = 12;

/**
 * Nagłówek wymagany przy każdym żądaniu zmieniającym stan (POST /api/*).
 * Przeglądarka nie pozwoli obcej stronie dodać własnego nagłówka bez zapytania
 * CORS preflight, na które serwer nie odpowiada, więc to blokuje CSRF
 * (formularze z innych stron / innych portów tego samego hosta).
 */
export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'gazetka';

/**
 * Domyślnie panel odpowiada tylko adresom z sieci prywatnych i loopback.
 * Nadpisz zmienną ADMIN_ALLOWED_CIDRS (np. tylko VLAN nauczycieli).
 */
export const DEFAULT_ALLOWED_CIDRS = [
  '127.0.0.0/8',
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',
  '169.254.0.0/16',
  '100.64.0.0/10',
  '::1/128',
  'fc00::/7',
  'fe80::/10',
];

/** Dozwolone typy zdjęć -> rozszerzenie nadawane przez serwer (nigdy z nazwy od klienta). */
const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export interface AdminServerOptions {
  port: number;
  host: string;
  configPath: string;
  envPath: string;
  uploadsDir: string;
  sessionSecret: string;
  getPasswordHash: () => string;
  setPasswordHash: (hash: string) => void;
  getConfig: () => AppConfig;
  onConfigSaved: (config: AppConfig) => void;
  /** Aktualności ze strony szkoły (opcjonalnie, testy serwera działają bez). */
  news?: { getState: () => unknown; syncNow: () => Promise<unknown> } | null;
  /**
   * Ekran na korytarzu (opcjonalnie, testy działają bez): co pokazuje,
   * zrzut do podglądu w panelu i polecenia (poprzedni/następny, pauza, pokaż).
   */
  screen?: {
    getState: () => unknown;
    capture: () => Promise<Buffer | null>;
    command: (cmd: ScreenCommand) => boolean;
  } | null;
  /** Pobieranie danych filmiku z TikToka (testy podstawiają atrapę). */
  fetchTiktok?: typeof fetchTiktokVideo;
  /** Sieci, z których wolno łączyć się z panelem (CIDR). Domyślnie DEFAULT_ALLOWED_CIDRS. */
  allowedCidrs?: string[];
  /** Dodatkowe nazwy hosta (np. nazwa DNS kiosku), pod którymi panel ma odpowiadać. */
  extraHostnames?: string[];
  /** Certyfikat i klucz (PEM). Gdy podane, panel działa po HTTPS, a cookie ma flagę Secure. */
  tls?: { cert: string | Buffer; key: string | Buffer };
}

// ── Podpisany token sesji (HMAC) ────────────────────────────────────────────
// Format cookie: base64url(JSON {exp, sid}) + "." + HMAC-SHA256. Serwer nie
// trzyma listy sesji, tylko sprawdza podpis i termin. Klucz HMAC zawiera hash
// hasła (sessionKey() niżej), więc zmiana hasła unieważnia wszystkie tokeny,
// a wylogowanie dopisuje sid do listy revokedSids (w pamięci, do restartu).
interface SessionPayload {
  exp: number;
  sid: string;
}

function signToken(key: string, payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', key).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function verifyToken(key: string, token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const dot = token.indexOf('.');
  if (dot < 0) return null;
  const body = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', key).update(body).digest('base64url');
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as Partial<SessionPayload>;
    if (typeof payload.exp !== 'number' || typeof payload.sid !== 'string') return null;
    if (Date.now() >= payload.exp) return null;
    return { exp: payload.exp, sid: payload.sid };
  } catch {
    return null;
  }
}

// ── Adresy sieciowe ────────────────────────────────────────────────────────
/** Usuwa prefiks IPv4-mapped (::ffff:1.2.3.4 -> 1.2.3.4) i identyfikator strefy. */
function normalizeIp(ip: string): string {
  let out = ip.trim();
  const zone = out.indexOf('%');
  if (zone >= 0) out = out.slice(0, zone);
  if (/^::ffff:\d+\.\d+\.\d+\.\d+$/i.test(out)) out = out.slice(7);
  return out.toLowerCase();
}

/** Buduje listę dozwolonych sieci. Rzuca błąd przy niepoprawnym wpisie (fail closed). */
export function buildAllowList(cidrs: string[]): net.BlockList | null {
  if (cidrs.some((c) => c.trim() === '*')) return null; // świadomie: bez ograniczeń
  const list = new net.BlockList();
  for (const raw of cidrs) {
    const entry = raw.trim();
    if (!entry) continue;
    const [addr, bits] = entry.split('/');
    const ip = normalizeIp(addr);
    const family = net.isIP(ip);
    if (!family) throw new Error(`Niepoprawny adres w ADMIN_ALLOWED_CIDRS: "${entry}"`);
    const type = family === 4 ? 'ipv4' : 'ipv6';
    const max = family === 4 ? 32 : 128;
    const prefix = bits === undefined ? max : Number(bits);
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > max) {
      throw new Error(`Niepoprawna maska w ADMIN_ALLOWED_CIDRS: "${entry}"`);
    }
    list.addSubnet(ip, prefix, type);
  }
  return list;
}

function isAllowedAddress(list: net.BlockList | null, remote: string | undefined): boolean {
  if (list === null) return true;
  if (!remote) return false;
  const ip = normalizeIp(remote);
  const family = net.isIP(ip);
  if (!family) return false;
  return list.check(ip, family === 4 ? 'ipv4' : 'ipv6');
}

/**
 * Klucz limitu logowań: IPv4 jak jest, IPv6 przycięte do /64. Klient w sieci
 * z SLAAC może sam nadać sobie wiele adresów w swojej /64, więc liczenie prób
 * per pełny adres IPv6 dałoby się obejść.
 */
export function rateLimitKey(remote: string | undefined): string {
  const ip = normalizeIp(remote ?? '');
  if (net.isIP(ip) !== 6) return ip || 'unknown';
  if (ip.includes('.')) return ip; // IPv6 z osadzonym IPv4, rzadkie; bez przycinania
  const [head, tail] = ip.includes('::') ? ip.split('::') : [ip, undefined];
  const headParts = head ? head.split(':') : [];
  const tailParts = tail ? tail.split(':') : [];
  const fill = tail === undefined ? [] : Array(8 - headParts.length - tailParts.length).fill('0');
  const parts = [...headParts, ...fill, ...tailParts];
  return `${parts.slice(0, 4).map((p) => p.padStart(4, '0')).join(':')}::/64`;
}

/** Nazwa hosta z nagłówka Host, bez portu i nawiasów IPv6. */
function hostnameFromHeader(host: string | undefined): string {
  if (!host) return '';
  const h = host.trim().toLowerCase();
  if (h.startsWith('[')) {
    const end = h.indexOf(']');
    return end > 0 ? normalizeIp(h.slice(1, end)) : '';
  }
  const colon = h.lastIndexOf(':');
  return colon >= 0 ? h.slice(0, colon) : h;
}

/** Nazwy, pod którymi ten komputer jest osiągalny (adresy interfejsów, localhost, nazwa hosta). */
function localHostnames(extra: string[]): Set<string> {
  const names = new Set<string>(['localhost', '127.0.0.1', '::1']);
  const hn = osHostname().toLowerCase();
  if (hn) {
    names.add(hn);
    names.add(`${hn}.local`);
  }
  const ifaces = networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const ni of ifaces[name] ?? []) names.add(normalizeIp(ni.address));
  }
  for (const e of extra) if (e.trim()) names.add(e.trim().toLowerCase());
  return names;
}

/** Rozpoznaje format obrazu po pierwszych bajtach pliku (nie ufamy typowi od klienta). */
export function sniffImageType(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.toString('latin1', 0, 6))) return 'image/gif';
  return null;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Adresy panelu w sieci LAN (IPv4, nie-wewnętrzne). */
export function getLanUrls(port: number, protocol: 'http' | 'https' = 'http'): string[] {
  const urls: string[] = [];
  const ifaces = networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const ni of ifaces[name] ?? []) {
      if (ni.family === 'IPv4' && !ni.internal) urls.push(`${protocol}://${ni.address}:${port}`);
    }
  }
  urls.push(`${protocol}://localhost:${port}`);
  return urls;
}

/**
 * Wstawia/aktualizuje klucz w pliku .env, zachowując pozostałe linie.
 * Używane przy zmianie hasła z panelu (envPath wybiera main.ts, patrz
 * .env.example). Prosty parser: szuka linii zaczynającej się od `KLUCZ=`,
 * więc wpisy w stylu `export KLUCZ=` albo z wcięciem nie zostaną znalezione.
 */
function upsertEnv(envPath: string, key: string, value: string): void {
  let lines: string[] = [];
  if (existsSync(envPath)) {
    lines = readFileSync(envPath, 'utf-8').split(/\r?\n/);
  }
  const prefix = `${key}=`;
  let found = false;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith(prefix)) {
      lines[i] = `${prefix}${value}`;
      found = true;
      break;
    }
  }
  if (!found) lines.push(`${prefix}${value}`);
  writeFileSync(envPath, lines.join('\n'), 'utf-8');
}

export function createAdminServer(opts: AdminServerOptions): {
  app: express.Express;
  start: () => Promise<Server>;
} {
  const app = express();
  app.disable('x-powered-by');
  const secure = Boolean(opts.tls);
  const protocol = secure ? 'https' : 'http';
  const allowList = buildAllowList(opts.allowedCidrs ?? DEFAULT_ALLOWED_CIDRS);

  // Strona panelu jest stała, więc hash jej jedynego skryptu liczymy raz i
  // wpuszczamy w CSP tylko ten skrypt (żadnego innego JS na tym originie).
  const pageHtml = adminHtml();
  const inlineScript = /<script>([\s\S]*?)<\/script>/i.exec(pageHtml)?.[1] ?? '';
  const scriptHash = crypto.createHash('sha256').update(inlineScript, 'utf8').digest('base64');
  const PAGE_CSP = [
    "default-src 'none'",
    `script-src 'sha256-${scriptHash}'`,
    "style-src 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "form-action 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
  // Wszystko poza stroną panelu (JSON, wgrane zdjęcia) nie ma prawa uruchomić
  // skryptu ani być osadzone w ramce.
  const DEFAULT_CSP = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; sandbox";

  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'no-referrer');
    res.set('Content-Security-Policy', DEFAULT_CSP);
    next();
  });

  // Filtr sieci: panel ma być dostępny tylko z sieci szkolnej (domyślnie adresy
  // prywatne), nawet jeśli ktoś przekieruje port na routerze.
  app.use((req, res, next) => {
    if (isAllowedAddress(allowList, req.socket.remoteAddress)) return next();
    res.status(403).type('text').send('Dostęp do panelu z tego adresu jest zablokowany.');
  });

  // Ochrona przed DNS rebinding: obca strona może przepiąć swoją domenę na IP
  // kiosku, ale przeglądarka wyśle wtedy Host z obcą domeną. Odpowiadamy tylko
  // na nazwy, pod którymi ten komputer naprawdę jest osiągalny.
  const extraHostnames = opts.extraHostnames ?? [];
  app.use((req, res, next) => {
    const name = hostnameFromHeader(req.headers.host);
    if (name && localHostnames(extraHostnames).has(name)) return next();
    res
      .status(421)
      .type('text')
      .send('Nieznana nazwa hosta. Dodaj ją do ADMIN_HOSTNAMES w .env, jeśli to adres kiosku.');
  });

  app.use(express.json({ limit: '4mb' }));
  app.use(cookieParser());

  // CSRF: każde żądanie zmieniające stan musi mieć nasz nagłówek, a gdy ma
  // treść, musi to być JSON (z wyjątkiem uploadu multipart).
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    if (req.get(CSRF_HEADER) !== CSRF_VALUE) {
      res.status(403).json({ error: 'Brak nagłówka żądania panelu.' });
      return;
    }
    if (req.path !== '/upload' && req.is('application/json') === false) {
      res.status(415).json({ error: 'Oczekiwano JSON.' });
      return;
    }
    next();
  });

  // Upload zdjęć (multer) -> userData/uploads. Plik dostaje losową nazwę,
  // a odpowiedź zwraca URL /uploads/<nazwa>, który panel dopisuje do
  // cfg.photos. Usunięcie zdjęcia w panelu zmienia tylko config: plik zostaje
  // na dysku (brak sprzątania osieroconych plików).
  if (!existsSync(opts.uploadsDir)) mkdirSync(opts.uploadsDir, { recursive: true });
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, opts.uploadsDir),
    filename: (_req, file, cb) => {
      // Rozszerzenie wybiera serwer z listy dozwolonych. Nazwa od klienta
      // (np. x.html, x.svg) nigdy nie decyduje, jako co plik zostanie podany.
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${IMAGE_TYPES[file.mimetype] ?? '.bin'}`);
    },
  });
  const upload = multer({
    storage,
    limits: { fileSize: 8 * 1024 * 1024, files: 1 },
    // Wstępny filtr (typ deklarowany przez klienta); prawdziwy format sprawdzamy
    // po zapisie po magicznych bajtach. SVG celowo niedozwolone (może zawierać skrypt).
    fileFilter: (_req, file, cb) => cb(null, Object.hasOwn(IMAGE_TYPES, file.mimetype)),
  });

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 12,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => rateLimitKey(req.socket.remoteAddress),
    message: { error: 'Zbyt wiele prób logowania. Spróbuj ponownie później.' },
  });
  const statusLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => rateLimitKey(req.socket.remoteAddress),
  });
  // Podgląd ekranu odpytuje stan i zrzut co 2–3 s (kilka kart naraz też musi się zmieścić).
  const screenLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 240,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => rateLimitKey(req.socket.remoteAddress),
  });
  const uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => rateLimitKey(req.socket.remoteAddress),
  });

  // ── Sesje ────────────────────────────────────────────────────────────────
  // Klucz HMAC zawiera hash hasła, więc zmiana hasła unieważnia od razu
  // wszystkie wydane tokeny. Wylogowanie unieważnia konkretny token (sid).
  // Lista unieważnionych jest w pamięci; pełny reset: zmień SESSION_SECRET.
  const revokedSids = new Map<string, number>();
  function sessionKey(): string {
    return `${opts.sessionSecret}:${opts.getPasswordHash()}`;
  }
  function cookieOptions(): express.CookieOptions {
    return { httpOnly: true, sameSite: 'strict', secure, path: '/' };
  }
  function readSession(req: Request): SessionPayload | null {
    const payload = verifyToken(sessionKey(), req.cookies?.[COOKIE]);
    if (!payload || revokedSids.has(payload.sid)) return null;
    return payload;
  }
  function issueSession(res: Response): void {
    const payload = { exp: Date.now() + SESSION_TTL_MS, sid: crypto.randomBytes(16).toString('hex') };
    res.cookie(COOKIE, signToken(sessionKey(), payload), { ...cookieOptions(), maxAge: SESSION_TTL_MS });
  }
  function revoke(payload: SessionPayload): void {
    const now = Date.now();
    for (const [sid, exp] of revokedSids) if (exp <= now) revokedSids.delete(sid);
    revokedSids.set(payload.sid, payload.exp);
  }
  function isAuthed(req: Request): boolean {
    return readSession(req) !== null;
  }
  function requireAuth(req: Request, res: Response, next: NextFunction): void {
    if (isAuthed(req)) return next();
    res.status(401).json({ error: 'Wymagane logowanie' });
  }

  // Strona panelu (publiczny shell; dane chronione przez /api/*).
  app.get('/', (_req, res) => {
    res.set('Content-Security-Policy', PAGE_CSP);
    res.type('html').send(pageHtml);
  });

  // Krój panelu (Schibsted Grotesk z paczki fontsource), bez internetu i bez CDN.
  const fontFiles: Record<string, string> = {};
  try {
    const req = typeof require === 'function' ? require : createRequire(import.meta.url);
    for (const sub of ['latin', 'latin-ext']) {
      fontFiles[`${sub}.woff2`] = req.resolve(`@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-${sub}-wght-normal.woff2`);
    }
  } catch {
    // bez fontu panel używa kroju systemowego
  }
  app.get('/fonts/:name', (req, res) => {
    const file = Object.hasOwn(fontFiles, req.params.name) ? fontFiles[req.params.name] : null;
    if (!file) {
      res.status(404).end();
      return;
    }
    res.set('Cache-Control', 'public, max-age=604800');
    res.type('font/woff2').sendFile(file);
  });

  // Statyczne zdjęcia (czytelne dla kiosku po LAN, to nie są sekrety).
  // Nagłówki z middleware wyżej (nosniff + CSP sandbox) zostają, więc nawet
  // gdyby w katalogu znalazł się HTML, przeglądarka nie uruchomi z niego skryptu.
  app.use('/uploads', express.static(opts.uploadsDir, { dotfiles: 'deny', index: false }));

  app.get('/api/me', statusLimiter, (req, res) => {
    const authenticated = isAuthed(req);
    // Niezalogowanym nie zdradzamy nazwy szkoły ani adresów IP kiosku.
    if (!authenticated) {
      res.json({ authenticated });
      return;
    }
    res.json({
      authenticated,
      school: opts.getConfig().school,
      adminUrls: getLanUrls(opts.port, protocol),
    });
  });

  app.post('/api/login', loginLimiter, async (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const hash = opts.getPasswordHash();
    if (!hash) {
      res.status(503).json({
        error: 'Brak skonfigurowanego hasła. Ustaw ADMIN_PASSWORD_HASH w .env (npm run hash-password).',
      });
      return;
    }
    const ok = await bcrypt.compare(password, hash).catch(() => false);
    if (!ok) {
      res.status(401).json({ error: 'Błędne hasło' });
      return;
    }
    issueSession(res);
    res.json({ ok: true });
  });

  app.post('/api/logout', (req, res) => {
    // Unieważnij token po stronie serwera, nie tylko w przeglądarce: skopiowane
    // cookie przestaje działać od razu.
    const payload = readSession(req);
    if (payload) revoke(payload);
    res.clearCookie(COOKIE, cookieOptions());
    res.json({ ok: true });
  });

  app.get('/api/config', requireAuth, (_req, res) => {
    res.json({ config: opts.getConfig() });
  });

  // Aktualności ze strony szkoły: podgląd + przycisk "Pobierz teraz".
  app.get('/api/news', requireAuth, (_req, res) => {
    res.json({ news: opts.news?.getState() ?? null });
  });

  app.post('/api/news/sync', requireAuth, async (_req, res) => {
    if (!opts.news) {
      res.status(503).json({ error: 'Pobieranie aktualności jest wyłączone.' });
      return;
    }
    res.json({ news: await opts.news.syncNow() });
  });

  app.post('/api/config', requireAuth, (req, res) => {
    // Pusty lub obcy body (np. {} z innego Content-Type) zresetowałby cały
    // config do domyślnego, więc wymagamy przynajmniej podstawowych sekcji.
    if (!isPlainObject(req.body) || !isPlainObject(req.body.school) || !isPlainObject(req.body.schedule)) {
      res.status(400).json({ error: 'Niepoprawny config: brak sekcji school lub schedule.' });
      return;
    }
    try {
      const normalized = saveConfigFile(opts.configPath, req.body);
      opts.onConfigSaved(normalized);
      res.json({ ok: true, config: normalized });
    } catch (err) {
      console.error('[admin] zapis configu nieudany:', err);
      res.status(500).json({ error: 'Nie udało się zapisać konfiguracji.' });
    }
  });

  app.post('/api/password', loginLimiter, requireAuth, async (req, res) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    // Sama sesja nie wystarcza: ktoś z przejętym cookie nie może zmienić hasła
    // i zablokować prawdziwych administratorów.
    const currentOk = await bcrypt.compare(currentPassword, opts.getPasswordHash()).catch(() => false);
    if (!currentOk) {
      res.status(403).json({ error: 'Błędne obecne hasło.' });
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.` });
      return;
    }
    try {
      const hash = await bcrypt.hash(newPassword, 12);
      upsertEnv(opts.envPath, 'ADMIN_PASSWORD_HASH', hash);
      opts.setPasswordHash(hash);
      // Nowy hash = nowy klucz sesji: wszystkie stare tokeny przestają działać.
      // Osobie, która zmieniła hasło, wydajemy od razu nową sesję.
      issueSession(res);
      res.json({ ok: true });
    } catch (err) {
      console.error('[admin] zmiana hasła nieudana:', err);
      res.status(500).json({ error: 'Nie udało się zmienić hasła.' });
    }
  });

  // ── Ekran na korytarzu: stan, podgląd (zrzut JPEG) i sterowanie ──────────
  app.get('/api/screen', screenLimiter, requireAuth, (_req, res) => {
    res.json({ screen: opts.screen?.getState() ?? null });
  });

  // Zrzut jest drogi (GPU -> JPEG), więc najwyżej raz na 1,5 s, wspólny dla wszystkich.
  let shot: { at: number; buf: Buffer } | null = null;
  app.get('/api/screen.jpg', screenLimiter, requireAuth, async (_req, res) => {
    if (!opts.screen) {
      res.status(404).json({ error: 'Podgląd ekranu jest niedostępny.' });
      return;
    }
    if (!shot || Date.now() - shot.at > 1500) {
      const buf = await opts.screen.capture().catch(() => null);
      if (buf) shot = { at: Date.now(), buf };
    }
    if (!shot) {
      res.status(503).json({ error: 'Ekran jeszcze się nie załadował.' });
      return;
    }
    res.set('Cache-Control', 'no-store');
    res.type('image/jpeg').send(shot.buf);
  });

  app.post('/api/screen', requireAuth, (req, res) => {
    const action = req.body?.action;
    let cmd: ScreenCommand | null = null;
    if (action === 'prev' || action === 'next') cmd = { type: action };
    else if (action === 'pause' || action === 'resume') cmd = { type: 'pause', paused: action === 'pause' };
    else if (action === 'show' && (PANEL_IDS as readonly string[]).includes(req.body?.panel)) cmd = { type: 'show', panel: req.body.panel };
    if (!cmd) {
      res.status(400).json({ error: 'Nieznane polecenie dla ekranu.' });
      return;
    }
    if (!opts.screen?.command(cmd)) {
      res.status(503).json({ error: 'Ekran nie odpowiada.' });
      return;
    }
    res.json({ ok: true });
  });

  // ── TikTok: link -> tytuł i miniatura (oEmbed), filmik na początek listy ──
  app.post('/api/tiktok', uploadLimiter, requireAuth, async (req, res) => {
    const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!isTiktokUrl(url)) {
      res.status(400).json({ error: 'To nie wygląda na link do TikToka.' });
      return;
    }
    try {
      const { video, warning } = await (opts.fetchTiktok ?? fetchTiktokVideo)(url, opts.uploadsDir);
      const cfg = opts.getConfig();
      const next = {
        ...cfg,
        tiktok: { ...cfg.tiktok, videos: [video, ...cfg.tiktok.videos.filter((v) => v.url !== video.url)] },
      };
      const normalized = saveConfigFile(opts.configPath, next);
      opts.onConfigSaved(normalized);
      res.json({ ok: true, config: normalized, video, warning });
    } catch (err) {
      console.error('[admin] dodanie filmiku nieudane:', err);
      res.status(500).json({ error: 'Nie udało się dodać filmiku.' });
    }
  });

  app.post('/api/upload', uploadLimiter, requireAuth, upload.single('photo'), async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Brak pliku obrazu (dozwolone: JPG, PNG, WebP, GIF).' });
      return;
    }
    const file = req.file;
    const filePath = path.join(opts.uploadsDir, path.basename(file.filename));
    try {
      const head = Buffer.alloc(12);
      const fh = await open(filePath, 'r');
      try {
        await fh.read(head, 0, 12, 0);
      } finally {
        await fh.close();
      }
      const real = sniffImageType(head);
      if (!real) {
        await unlink(filePath).catch(() => {});
        res.status(400).json({ error: 'Plik nie jest obrazem JPG, PNG, WebP ani GIF.' });
        return;
      }
      // Rozszerzenie zawsze zgodne z prawdziwą zawartością.
      let filename = file.filename;
      const ext = IMAGE_TYPES[real];
      if (path.extname(filename) !== ext) {
        filename = `${path.basename(filename, path.extname(filename))}${ext}`;
        await rename(filePath, path.join(opts.uploadsDir, filename));
      }
      res.json({ url: `/uploads/${filename}` });
    } catch (err) {
      console.error('[admin] upload nieudany:', err);
      await unlink(filePath).catch(() => {});
      res.status(500).json({ error: 'Nie udało się zapisać zdjęcia.' });
    }
  });

  // Własny handler błędów: domyślny w Express poza trybem production wysyła
  // stack trace (ścieżki na dysku) do klienta.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const e = err as { type?: string; code?: string; status?: number };
    if (e?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Niepoprawny JSON.' });
      return;
    }
    if (e?.type === 'entity.too.large' || e?.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'Za duży plik lub żądanie.' });
      return;
    }
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: 'Niepoprawne żądanie uploadu.' });
      return;
    }
    console.error('[admin] błąd serwera:', err);
    res.status(500).json({ error: 'Błąd serwera.' });
  });

  function start(): Promise<Server> {
    return new Promise((resolve, reject) => {
      const server: Server = opts.tls
        ? https.createServer({ cert: opts.tls.cert, key: opts.tls.key }, app)
        : http.createServer(app);
      server.on('error', reject);
      server.listen(opts.port, opts.host, () => resolve(server));
    });
  }

  return { app, start };
}
