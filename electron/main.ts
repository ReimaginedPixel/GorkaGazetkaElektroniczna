// ─────────────────────────────────────────────────────────────────────────
// electron/main.ts: proces główny Electrona. Trzy zadania:
//  1. okno kiosku (pełny ekran, bez ramki) z rendererem React (src/),
//  2. serwer panelu admina (electron/server.ts) w tym samym procesie,
//  3. config.json w userData: wczytanie, obserwacja pliku (fs.watch) i
//     wysyłanie zmian do renderera przez IPC (hot-reload bez restartu).
// Renderer rozmawia z tym plikiem tylko przez electron/preload.ts.
// ─────────────────────────────────────────────────────────────────────────

import { app, BrowserWindow, globalShortcut, ipcMain, Menu, session } from 'electron';
import { config as loadDotenv } from 'dotenv';
import {
  copyFileSync,
  existsSync,
  type FSWatcher,
  mkdirSync,
  readFileSync,
  watch,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_CONFIG, loadConfigFile } from '../lib/config';
import type { AppConfig, ScreenCommand, ScreenReport } from '../lib/types';
import { buildAllowList, createAdminServer, DEFAULT_ALLOWED_CIDRS, getLanUrls } from './server';
import { createNewsSync, type NewsSync } from './newsSync';
import { SCHOOL_WP_BASE } from '../lib/schoolNews';

// ── Ścieżki i .env ──────────────────────────────────────────────────────────
// Ustawiane w initPaths() (app.whenReady()), bo app.getPath() wcześniej nie działa.
let configPath = '';
let uploadsDir = '';
let envPath = '';

// Odczytywane w initPaths(), PO wczytaniu .env (wcześniej wartości z .env
// były ignorowane, więc np. ADMIN_HOST=127.0.0.1 w .env nie działało).
let ADMIN_PORT = 8137;
let ADMIN_HOST = '0.0.0.0';
let ADMIN_PROTOCOL: 'http' | 'https' = 'http';
let allowedCidrs: string[] = DEFAULT_ALLOWED_CIDRS;
let extraHostnames: string[] = [];
let tls: { cert: string; key: string } | undefined;
/** Certyfikat panelu: kiosk ufa mu tylko dla localhost (patrz certificate-error). */
let tlsCertDer: Buffer | null = null;
/** Konfiguracja TLS jest zepsuta: nie startujemy panelu po cichu na HTTP. */
let tlsBroken = false;

const LOOPBACK_CIDRS = ['127.0.0.0/8', '::1/128'];

function listFromEnv(name: string): string[] {
  return (process.env[name] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

let passwordHash = process.env.ADMIN_PASSWORD_HASH || '';
let sessionSecret = process.env.SESSION_SECRET || '';

/**
 * Ustala ścieżki w userData i wczytuje .env. Musi być wywołane w
 * app.whenReady(), bo app.getPath() działa dopiero wtedy.
 *
 * Kolejność .env: najpierw `.env` z katalogu roboczego (repo przy `npm run dev`),
 * potem `<userData>/.env` (zainstalowana aplikacja). dotenv nie nadpisuje już
 * ustawionych zmiennych, więc wygrywa pierwszy plik (a przed nim prawdziwe
 * zmienne środowiska). envPath, czyli plik, do którego panel zapisze nowy hash
 * hasła, to plik z katalogu roboczego, jeśli istnieje, inaczej ten z userData.
 *
 * Wszystkie ustawienia serwera (ADMIN_*) czytamy dopiero tutaj, po dotenv.
 * Bez SESSION_SECRET generujemy losowy: panel działa, ale po restarcie
 * aplikacji wszyscy są wylogowani.
 */
function initPaths(): void {
  const userData = app.getPath('userData');
  configPath = path.join(userData, 'config.json');
  uploadsDir = path.join(userData, 'uploads');
  const userEnvPath = path.join(userData, '.env');

  loadDotenv();
  loadDotenv({ path: userEnvPath });
  envPath = existsSync(path.join(process.cwd(), '.env')) ? path.join(process.cwd(), '.env') : userEnvPath;

  if (!sessionSecret) {
    sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(48).toString('hex');
    if (!process.env.SESSION_SECRET) {
      console.warn('[main] Brak SESSION_SECRET w .env, używam tymczasowego (sesje wygasną po restarcie).');
    }
  }
  passwordHash = process.env.ADMIN_PASSWORD_HASH || passwordHash;
  if (sessionSecret.length < 32) {
    console.warn('[main] SESSION_SECRET jest krótki. Użyj co najmniej 32 losowych znaków (patrz .env.example).');
  }

  ADMIN_PORT = Number(process.env.ADMIN_PORT) || 8137;
  ADMIN_HOST = process.env.ADMIN_HOST || '0.0.0.0';
  extraHostnames = listFromEnv('ADMIN_HOSTNAMES');

  const cidrs = listFromEnv('ADMIN_ALLOWED_CIDRS');
  try {
    if (cidrs.length) buildAllowList(cidrs);
    // Loopback jest zawsze dozwolony: okno kiosku samo ładuje wgrane zdjęcia
    // z localhost:<port>, więc lista bez 127.0.0.1 zepsułaby kafel ze zdjęciami.
    allowedCidrs = cidrs.length ? [...cidrs, ...LOOPBACK_CIDRS] : DEFAULT_ALLOWED_CIDRS;
  } catch (err) {
    // Fail closed: przy literówce w liście panel jest dostępny tylko z tego komputera.
    console.error('[main]', (err as Error).message, '- panel dostępny tylko lokalnie.');
    allowedCidrs = LOOPBACK_CIDRS;
  }

  const certPath = process.env.ADMIN_TLS_CERT;
  const keyPath = process.env.ADMIN_TLS_KEY;
  if (certPath || keyPath) {
    try {
      if (!certPath || !keyPath) throw new Error('ustaw oba: ADMIN_TLS_CERT i ADMIN_TLS_KEY');
      tls = { cert: readFileSync(certPath, 'utf-8'), key: readFileSync(keyPath, 'utf-8') };
      tlsCertDer = new crypto.X509Certificate(tls.cert).raw;
      ADMIN_PROTOCOL = 'https';
    } catch (err) {
      console.error('[main] Nie udało się wczytać certyfikatu HTTPS panelu:', (err as Error).message);
      tlsBroken = true;
    }
  }
}

let currentConfig: AppConfig = DEFAULT_CONFIG;
let mainWindow: BrowserWindow | null = null;
let watcher: FSWatcher | null = null;
let newsSync: NewsSync | null = null;
/** Ostatni sygnał z ekranu (co pokazuje) i kiedy przyszedł. */
let screenState: (ScreenReport & { at: number }) | null = null;

/** Sygnał z renderera: tylko znane pola i krótkie teksty. */
function readScreenReport(v: unknown): ScreenReport | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const s = (x: unknown) => (typeof x === 'string' ? x.slice(0, 120) : '');
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
  return { kind: s(o.kind), key: s(o.key), page: s(o.page), paused: o.paused === true, slides: n(o.slides), perSeconds: n(o.perSeconds) };
}

// ── Pojedyncza instancja ────────────────────────────────────────────────────
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

// Nie wywalaj kiosku na błędach (np. brak sieci).
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));
process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));

/**
 * Przy pierwszym uruchomieniu tworzy config.json w userData. Szuka
 * config.example.json kolejno: w resources spakowanej aplikacji
 * (extraResources w package.json), w katalogu roboczym, obok out/ (dev).
 * Gdy żadnego nie ma, zapisuje DEFAULT_CONFIG z lib/config.ts.
 * Istniejącego config.json nigdy nie nadpisuje.
 */
function ensureConfigExists(): void {
  if (existsSync(configPath)) return;
  const candidates = [
    process.resourcesPath ? path.join(process.resourcesPath, 'config.example.json') : '',
    path.join(process.cwd(), 'config.example.json'),
    path.join(__dirname, '../../config.example.json'),
  ].filter(Boolean);
  const source = candidates.find((c) => existsSync(c));
  try {
    if (source) {
      copyFileSync(source, configPath);
      console.log('[main] Utworzono config.json z przykładu:', source);
    } else {
      writeFileSync(configPath, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf-8');
      console.log('[main] Utworzono domyślny config.json');
    }
  } catch (err) {
    console.error('[main] Nie udało się utworzyć config.json:', err);
  }
}

function broadcastConfig(): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('config:update', currentConfig);
  }
}

function reloadConfig(): void {
  currentConfig = loadConfigFile(configPath);
  broadcastConfig();
}

function watchConfig(): void {
  let timer: NodeJS.Timeout | null = null;
  const debounced = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(reloadConfig, 150);
  };
  try {
    watcher = watch(configPath, { persistent: false }, debounced);
  } catch (err) {
    console.error('[main] fs.watch nie wystartował:', err);
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    backgroundColor: '#0A0A0A',
    kiosk: true,
    frame: false,
    fullscreen: true,
    alwaysOnTop: true,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // Preload używa tylko contextBridge/ipcRenderer, więc działa w sandboksie.
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());

  // Fallback loader: ponów ładowanie, jeśli np. dev-server jeszcze nie wstał.
  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error('[main] did-fail-load', code, desc, url);
    setTimeout(() => {
      if (process.env.ELECTRON_RENDERER_URL) mainWindow?.loadURL(process.env.ELECTRON_RENDERER_URL);
      else mainWindow?.loadFile(path.join(__dirname, '../renderer/index.html'));
    }, 1500);
  });

  // Blokada nawigacji i nowych okien (kiosk).
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (e) => e.preventDefault());

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
}

function setupSecurity(): void {
  // Odmawiaj wszystkich uprawnień (kamera, mikrofon itp.): to tylko wyświetlacz.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
}

app.whenReady().then(() => {
  initPaths();
  Menu.setApplicationMenu(null);
  setupSecurity();

  ensureConfigExists();
  currentConfig = loadConfigFile(configPath);
  if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });
  watchConfig();

  // Aktualności ze strony szkoły: cache od razu, świeże wpisy przy starcie i codziennie o 6:00.
  newsSync = createNewsSync({
    base: SCHOOL_WP_BASE,
    perPage: 8,
    cacheFile: path.join(app.getPath('userData'), 'news.json'),
    imagesDir: path.join(uploadsDir, 'news'),
    publicPrefix: '/uploads/news',
    syncHour: 6,
    onUpdate: (state) => {
      for (const win of BrowserWindow.getAllWindows()) win.webContents.send('news:update', state);
    },
  });
  newsSync.start();

  // IPC dla renderera.
  ipcMain.handle('config:get', () => currentConfig);
  ipcMain.handle('admin:info', () => ({
    port: ADMIN_PORT,
    protocol: ADMIN_PROTOCOL,
    urls: getLanUrls(ADMIN_PORT, ADMIN_PROTOCOL),
  }));
  ipcMain.handle('news:get', () => newsSync?.getState() ?? null);
  ipcMain.on('screen:state', (e, raw) => {
    if (!mainWindow || e.sender !== mainWindow.webContents) return;
    const report = readScreenReport(raw);
    if (report) screenState = { ...report, at: Date.now() };
  });

  // Kiosk ładuje wgrane zdjęcia z https://localhost:<port>. Przy własnym
  // (self-signed) certyfikacie akceptujemy WYŁĄCZNIE ten jeden certyfikat i
  // tylko dla localhost; każdy inny błąd certyfikatu zostaje odrzucony.
  app.on('certificate-error', (event, _wc, url, _error, certificate, callback) => {
    let ok = false;
    try {
      const u = new URL(url);
      ok =
        tlsCertDer !== null &&
        (u.hostname === 'localhost' || u.hostname === '127.0.0.1') &&
        Number(u.port) === ADMIN_PORT &&
        new crypto.X509Certificate(certificate.data).raw.equals(tlsCertDer);
    } catch {
      ok = false;
    }
    if (ok) event.preventDefault();
    callback(ok);
  });

  // Serwer panelu admina (LAN).
  const admin = createAdminServer({
    allowedCidrs,
    extraHostnames,
    tls,
    port: ADMIN_PORT,
    host: ADMIN_HOST,
    configPath,
    envPath,
    uploadsDir,
    sessionSecret,
    getPasswordHash: () => passwordHash,
    setPasswordHash: (h) => {
      passwordHash = h;
      process.env.ADMIN_PASSWORD_HASH = h;
    },
    getConfig: () => currentConfig,
    onConfigSaved: (cfg) => {
      currentConfig = cfg;
      broadcastConfig();
    },
    news: newsSync,
    screen: {
      getState: () => (screenState ? { ...screenState, ageSeconds: Math.round((Date.now() - screenState.at) / 1000) } : null),
      capture: async () => {
        if (!mainWindow || mainWindow.isDestroyed()) return null;
        const img = await mainWindow.webContents.capturePage();
        if (img.isEmpty()) return null;
        return img.resize({ width: 960, quality: 'good' }).toJPEG(72);
      },
      command: (cmd: ScreenCommand) => {
        if (!mainWindow || mainWindow.isDestroyed()) return false;
        mainWindow.webContents.send('screen:command', cmd);
        return true;
      },
    },
  });
  if (tlsBroken) {
    console.error('[main] Panel admina NIE wystartował: popraw ADMIN_TLS_CERT / ADMIN_TLS_KEY w .env.');
  } else {
    admin
      .start()
      .then(() => console.log(`[main] Panel admina: ${getLanUrls(ADMIN_PORT, ADMIN_PROTOCOL).join('  ')}`))
      .catch((err) => console.error('[main] Serwer admina nie wystartował:', err));
  }

  // Autostart z systemem (tylko w wersji spakowanej). setLoginItemSettings
  // działa tylko na Windows i macOS; na Linuksie trzeba dodać wpis .desktop
  // w ~/.config/autostart ręcznie.
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: true, openAsHidden: false });
  }

  // Wyjście z kiosku.
  globalShortcut.register('CommandOrControl+Shift+Q', () => app.quit());

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  watcher?.close();
  newsSync?.stop();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
