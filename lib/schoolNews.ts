// ─────────────────────────────────────────────────────────────────────────
// lib/schoolNews.ts: aktualności ze strony szkoły (lo2rabka.nowotarski.edu.pl).
//
// Strona stoi na WordPressie, więc NIE scrapujemy HTML-a: korzystamy z jego
// publicznego REST API (/wp-json/wp/v2/posts). To ten sam JSON, z którego
// korzysta sama strona: stabilny, bez klucza, odporny na zmiany motywu.
// Tu są tylko czyste funkcje (łatwe do testów); harmonogram i cache są
// w electron/newsSync.ts.
// ─────────────────────────────────────────────────────────────────────────

export const SCHOOL_WP_BASE = 'https://lo2rabka.nowotarski.edu.pl';

export interface SchoolNewsItem {
  id: number;
  /** Data publikacji (ISO, czas lokalny strony). */
  date: string;
  title: string;
  /** Krótki lead: 1–2 zdania, max ~180 znaków. Pusty, gdy wpis to sam obrazek. */
  excerpt: string;
  /** Link do pełnego wpisu (do kodu QR na ekranie). */
  link: string;
  /** Zdjęcie wyróżniające z WordPressa (zdalny URL). */
  imageUrl?: string;
  /** Lokalna kopia zdjęcia, np. "/uploads/news/22074.jpg" (ustawia newsSync). */
  localImage?: string;
  /** Wpis bez tekstu (np. sam plakat), domyślnie nie pokazujemy go na ekranie. */
  imageOnly: boolean;
  /** Podpis autora zdjęcia, gdy licencja go wymaga (np. przykładowe wpisy w demo). */
  credit?: string;
}

/** Stan pobierania aktualności (wspólny dla main, preload i renderera). */
export interface NewsSyncState {
  items: SchoolNewsItem[];
  lastSyncAt: number | null;
  lastError: string | null;
  nextSyncAt: number | null;
  /** Ile wpisów doszło przy ostatnim udanym pobraniu. */
  newCount: number;
  syncing: boolean;
}

/** URL do listy najnowszych wpisów razem z danymi zdjęcia wyróżniającego. */
export function buildPostsUrl(base: string = SCHOOL_WP_BASE, perPage = 8): string {
  const params = new URLSearchParams({
    per_page: String(Math.max(1, Math.min(20, perPage))),
    _embed: 'wp:featuredmedia',
    _fields: 'id,date,link,title,excerpt,_links,_embedded',
  });
  return `${base.replace(/\/+$/, '')}/wp-json/wp/v2/posts?${params.toString()}`;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  hellip: '…', ndash: '–', mdash: '—', laquo: '«', raquo: '»',
  bdquo: '„', rdquo: '”', ldquo: '“', rsquo: '’', lsquo: '‘', times: '×',
};

/** Dekoduje encje HTML (&#215;, &#8211;, &hellip;, &amp; …). */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** HTML -> zwykły tekst w jednej linii. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, ' ')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

// Skróty, po których kropka nie kończy zdania, nawet gdy dalej jest wielka litera.
const ABBREVIATIONS = new Set(['ks', 'prof', 'dr', 'hab', 'mgr', 'inż', 'im', 'św', 'ul', 'al', 'pl', 'os', 'np', 'tzw', 'godz', 'gen', 'płk', 'kl', 'nr', 'p', 'pt', 'm.in', 'ok', 'tel', 'wg']);

/** Dzieli tekst na zdania, z wyjątkiem "56. Olimpiada", "ks. prof. Józefa", "J. Tischnera". */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  const re = /[.!?]+["”]?\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ„"])/gu;
  let start = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0][0] === '.') {
      const before = text.slice(start, m.index);
      const token = (before.split(/\s+/).pop() ?? '').replace(/^[(„"]+/, '');
      const isOrdinal = /^\d{1,3}$/.test(token);
      const isInitial = /^[A-ZĄĆĘŁŃÓŚŹŻ]$/u.test(token);
      if (isOrdinal || isInitial || ABBREVIATIONS.has(token.toLowerCase())) continue;
    }
    const end = m.index + m[0].trimEnd().length;
    out.push(text.slice(start, end).trim());
    start = m.index + m[0].length;
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

/**
 * Skraca tekst do pełnych zdań mieszczących się w `max` znakach.
 * Zajawki z WordPressa kończą się urwanym zdaniem i "[…]", a ten urwany
 * kawałek odrzucamy, żeby na ekranie nie wisiało pół zdania.
 */
export function shortExcerpt(text: string, max = 180): string {
  const trimmed = text.trim();
  const truncated = /(\[(…|\.\.\.)\]|…|\.\.\.)$/u.test(trimmed);
  const clean = trimmed
    .replace(/\s*\[(…|\.\.\.)\]\s*$/u, '')
    .replace(/\s*(Czytaj dalej|Read more)\.?\s*$/iu, '')
    .replace(/\s*(…|\.\.\.)\s*$/u, '')
    .trim();
  if (!clean) return '';
  const sentences = splitSentences(clean);
  if (truncated && sentences.length > 1 && !/[.!?]["”]?$/.test(sentences[sentences.length - 1])) sentences.pop();
  let out = '';
  for (const s of sentences) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  // Pierwsze zdanie za długie: utnij na granicy słowa.
  const cut = clean.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[,;:–-]\s*$/, '')}…`;
}

interface WpSize {
  source_url?: unknown;
  width?: unknown;
}

/**
 * Wybiera rozmiar zdjęcia: najmniejszy o szerokości >= minWidth
 * (ekran 1920 px, zdjęcie zajmuje ~1040 px), a jeśli takiego nie ma, największy.
 */
export function pickImage(media: unknown, minWidth = 1280): string | undefined {
  if (!media || typeof media !== 'object') return undefined;
  const m = media as { source_url?: unknown; media_details?: { width?: unknown; sizes?: Record<string, WpSize> } };
  const candidates: { url: string; width: number }[] = [];
  const sizes = m.media_details?.sizes ?? {};
  for (const s of Object.values(sizes)) {
    if (typeof s?.source_url === 'string' && typeof s.width === 'number') {
      candidates.push({ url: s.source_url, width: s.width });
    }
  }
  if (typeof m.source_url === 'string') {
    const w = typeof m.media_details?.width === 'number' ? m.media_details.width : 0;
    candidates.push({ url: m.source_url, width: w });
  }
  if (candidates.length === 0) return undefined;
  candidates.sort((a, b) => a.width - b.width);
  return (candidates.find((c) => c.width >= minWidth) ?? candidates[candidates.length - 1]).url;
}

/** Parsuje odpowiedź /wp-json/wp/v2/posts. Złe rekordy pomija, nie rzuca. */
export function parsePosts(json: unknown): SchoolNewsItem[] {
  if (!Array.isArray(json)) return [];
  const items: SchoolNewsItem[] = [];
  for (const raw of json) {
    if (!raw || typeof raw !== 'object') continue;
    const p = raw as {
      id?: unknown; date?: unknown; link?: unknown;
      title?: { rendered?: unknown }; excerpt?: { rendered?: unknown };
      _embedded?: { 'wp:featuredmedia'?: unknown[] };
    };
    if (typeof p.id !== 'number' || typeof p.link !== 'string' || typeof p.date !== 'string') continue;
    const title = htmlToText(typeof p.title?.rendered === 'string' ? p.title.rendered : '');
    if (!title) continue;
    const excerpt = shortExcerpt(htmlToText(typeof p.excerpt?.rendered === 'string' ? p.excerpt.rendered : ''));
    const media = p._embedded?.['wp:featuredmedia']?.[0];
    items.push({
      id: p.id,
      date: p.date,
      title,
      excerpt,
      link: p.link,
      imageUrl: pickImage(media),
      imageOnly: excerpt.length === 0,
    });
  }
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

/** Pobiera najnowsze wpisy. Rzuca przy błędzie, wołający trzyma się cache. */
export async function fetchSchoolNews(
  base: string = SCHOOL_WP_BASE,
  perPage = 8,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<SchoolNewsItem[]> {
  const res = await fetchImpl(buildPostsUrl(base, perPage), {
    signal,
    headers: { Accept: 'application/json', 'User-Agent': 'GazetkaGorka/1.0 (szkolny ekran informacyjny)' },
  });
  if (!res.ok) throw new Error(`WordPress HTTP ${res.status}`);
  return parsePosts(await res.json());
}

/** Ile ms do najbliższej pełnej godziny `hour` (czas lokalny). */
export function msUntilNextHour(now: Date, hour: number): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, 0, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}
