// ─────────────────────────────────────────────────────────────────────────
// lib/panels.ts: co pokazuje ekran i w jakiej kolejności.
//
// Ekran to rotacja plakatów: jeden komunikat na slajd, czytany w 2–5 s
// przez kogoś, kto przechodzi korytarzem. Tu są tylko czyste funkcje
// (bez DOM), żeby dało się je przetestować: lista slajdów z configu
// i aktualności, najbliższe terminy, odliczanie, urodziny.
// ─────────────────────────────────────────────────────────────────────────

import { daysBetween, pluralPl } from './format';
import type { SchoolNewsItem } from './schoolNews';
import type { AppConfig } from './types';

export interface PhotoInput {
  src: string;
  caption?: string;
  credit?: string;
}

export type SlideSpec =
  | { key: string; kind: 'news'; item: SchoolNewsItem }
  | { key: string; kind: 'ogloszenie'; title: string; body: string }
  | { key: string; kind: 'kalendarz'; rows: CalendarRow[] }
  | { key: string; kind: 'odliczanie'; countdown: Countdown }
  | { key: string; kind: 'slowo'; word: string; definition: string }
  | { key: string; kind: 'ciekawostka'; fact: string; photo: PhotoInput | null }
  | { key: string; kind: 'okolica'; photo: PhotoInput }
  | { key: string; kind: 'anagram'; answer: string; hint: string }
  | { key: string; kind: 'urodziny'; people: BirthdayRow[] }
  | { key: string; kind: 'qr'; label: string; url: string };

export type PanelKind = SlideSpec['kind'];

export interface CalendarRow {
  /** "26.11" albo zakres "23.12–1.01". */
  date: string;
  title: string;
  /** Godzina albo pusty tekst. */
  meta: string;
  /** "dziś", "jutro", "za 12 dni". */
  when: string;
  /** Dni do terminu (0 = dziś). */
  inDays: number;
}

export interface Countdown {
  days: number;
  /** Dwie linie oddzielone \n, np. "dni do\nferii zimowych." */
  label: string;
  /** Kolejne terminy w jednej linii, np. "Matury za 153 dni · Koniec roku za 205 dni". */
  sub: string;
}

export interface BirthdayRow {
  name: string;
  when: string;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const ddmm = (d: Date) => `${d.getDate()}.${pad2(d.getMonth() + 1)}`;

/** "YYYY-MM-DD" -> lokalna data (bez przesunięć strefy). */
export function parseISO(iso: string | undefined): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3]);
}

export function plDaysWord(n: number): string {
  return pluralPl(n, 'dzień', 'dni', 'dni');
}

export function whenText(inDays: number): string {
  if (inDays === 0) return 'dziś';
  if (inDays === 1) return 'jutro';
  return `za ${inDays} ${plDaysWord(inDays)}`;
}

/** Najbliższe terminy: wydarzenia, święta i okresy wolne razem, po dacie. */
export function upcomingEvents(config: AppConfig, now: Date, limit = 5): CalendarRow[] {
  const rows: (CalendarRow & { sort: number })[] = [];
  const push = (from: Date, to: Date | null, title: string, meta: string) => {
    const inDays = daysBetween(now, from);
    const endDays = to ? daysBetween(now, to) : inDays;
    if (endDays < 0) return; // całkiem minione
    const date = to && to.getTime() !== from.getTime() ? `${ddmm(from)}–${ddmm(to)}` : ddmm(from);
    const running = inDays < 0;
    rows.push({ date, title, meta, inDays: Math.max(0, inDays), when: running ? 'trwa' : whenText(inDays), sort: from.getTime() });
  };
  for (const e of config.events ?? []) {
    const d = parseISO(e.date);
    if (d) push(d, null, e.name, e.time ?? '');
  }
  for (const h of [...(config.holidays ?? []), ...(config.daysOff ?? [])]) {
    const d = parseISO(h.date);
    if (d) push(d, null, `${h.name}, wolne`, '');
  }
  for (const p of config.freePeriods ?? []) {
    const a = parseISO(p.from);
    const b = parseISO(p.to);
    if (a) push(a, b, p.name, '');
  }
  return rows
    .sort((x, y) => x.sort - y.sort)
    .slice(0, limit)
    .map(({ sort: _sort, ...r }) => r);
}

const COUNTDOWN_LABELS: Record<string, [string, string]> = {
  winterBreakStart: ['dni do\nferii zimowych.', 'ferie zimowe'],
  maturaStart: ['dni do\nmatur.', 'matury'],
  summerBreakStart: ['dni do\nwakacji.', 'wakacje'],
  schoolYearEnd: ['dni do\nkońca roku.', 'koniec roku'],
};

/** Odliczanie do najbliższego ważnego terminu (ważne daty + okresy wolne). */
export function nextCountdown(config: AppConfig, now: Date): Countdown | null {
  const targets: { days: number; label: string; name: string }[] = [];
  for (const [key, iso] of Object.entries(config.importantDates ?? {})) {
    const d = parseISO(iso);
    if (!d) continue;
    const [label, name] = COUNTDOWN_LABELS[key] ?? [`dni do\n${key}.`, key];
    targets.push({ days: daysBetween(now, d), label, name });
  }
  for (const p of config.freePeriods ?? []) {
    const d = parseISO(p.from);
    if (!d) continue;
    // nazwy z configu są w mianowniku, więc "21 dni i przerwa świąteczna." (jak "jeszcze tydzień i wakacje");
    // "i" zaczyna drugą linię, bo jednoliterowy spójnik nie zostaje na końcu wiersza
    const name = p.name.trim();
    targets.push({ days: daysBetween(now, d), label: `dni\ni ${name.charAt(0).toLowerCase()}${name.slice(1)}.`, name: name.toLowerCase() });
  }
  const future = targets
    .filter((t) => t.days > 0)
    .sort((a, b) => a.days - b.days)
    // ta sama data z dwóch źródeł (np. ferie w okresach wolnych i w ważnych datach) tylko raz
    .filter((t, i, all) => all.findIndex((o) => o.days === t.days) === i);
  const main = future[0];
  if (!main) return null;
  const label = main.days === 1 ? main.label.replace(/^dni/, 'dzień') : main.label;
  const sub = future
    .slice(1, 3)
    .map((t) => `${t.name.charAt(0).toUpperCase()}${t.name.slice(1)} za ${t.days} ${plDaysWord(t.days)}`)
    .join(' · ');
  return { days: main.days, label, sub };
}

/** Urodziny dziś i w najbliższych dniach ("MM-DD"). */
export function upcomingBirthdays(config: AppConfig, now: Date, withinDays = 3): BirthdayRow[] {
  const out: (BirthdayRow & { d: number })[] = [];
  for (const b of config.birthdays ?? []) {
    const m = /^(\d{2})-(\d{2})$/.exec(b.date);
    if (!m) continue;
    let d = new Date(now.getFullYear(), +m[1] - 1, +m[2]);
    if (daysBetween(now, d) < 0) d = new Date(now.getFullYear() + 1, +m[1] - 1, +m[2]);
    const inDays = daysBetween(now, d);
    if (inDays <= withinDays) out.push({ name: b.name, when: inDays === 0 ? 'dziś' : inDays === 1 ? 'jutro' : ddmm(d), d: inDays });
  }
  return out.sort((a, b) => a.d - b.d).map(({ d: _d, ...r }) => r);
}

/** Ogłoszenie: pierwsza linia to tytuł, reszta to treść. */
export function splitAnnouncement(text: string): { title: string; body: string } {
  const [first, ...rest] = text.trim().split(/\r?\n/);
  return { title: (first ?? '').trim(), body: rest.join(' ').trim() };
}

/** Rozmiar tytułu w px na ekranie 1920×1080 zależnie od długości. */
export function titleSize(text: string, sizes: [number, number, number] = [200, 140, 100]): number {
  const n = text.length;
  if (n <= 14) return sizes[0];
  if (n <= 28) return sizes[1];
  return sizes[2];
}

export interface BuildInput {
  config: AppConfig;
  news: SchoolNewsItem[];
  /** Wbudowane zdjęcia okolicy + wgrane w panelu (już z rozwiązanymi adresami). */
  photos: PhotoInput[];
  now: Date;
  /** Ile aktualności naraz (najnowsze). */
  newsLimit?: number;
}

/**
 * Kolejność slajdów: aktualności co drugi slajd, między nimi reszta paneli
 * przeplatana po rodzajach (ogłoszenie, kalendarz, odliczanie, słowo dnia,
 * ciekawostka, zdjęcie, anagram…), żeby dwa podobne nie szły pod rząd.
 */
export function buildSlides({ config, news, photos, now, newsLimit = 4 }: BuildInput): SlideSpec[] {
  const t = config.tiles;
  const groups: SlideSpec[][] = [];

  groups.push(
    config.announcements
      .filter((a) => !a.urgent && a.text.trim())
      .map((a) => ({ key: `ogl-${a.id}`, kind: 'ogloszenie' as const, ...splitAnnouncement(a.text) })),
  );
  if (t.events) {
    const rows = upcomingEvents(config, now);
    if (rows.length) groups.push([{ key: 'kalendarz', kind: 'kalendarz', rows }]);
  }
  if (t.counters) {
    const countdown = nextCountdown(config, now);
    if (countdown) groups.push([{ key: 'odliczanie', kind: 'odliczanie', countdown }]);
  }
  if (t.wordOfDay && config.wordOfDay?.word) {
    groups.push([{ key: 'slowo', kind: 'slowo', word: config.wordOfDay.word, definition: config.wordOfDay.definition }]);
  }
  if (t.fact) {
    groups.push(
      config.facts
        .filter((f) => f.trim())
        .map((fact, i) => ({ key: `fakt-${i}`, kind: 'ciekawostka' as const, fact, photo: photos.length ? photos[(i * 3 + 1) % photos.length] : null })),
    );
  }
  if (t.photos) {
    groups.push(photos.map((photo, i) => ({ key: `foto-${i}`, kind: 'okolica' as const, photo })));
  }
  if (t.anagram) {
    groups.push(
      config.anagrams
        .filter((a) => a.answer.trim())
        .map((a, i) => ({ key: `anagram-${i}`, kind: 'anagram' as const, answer: a.answer.trim().toUpperCase(), hint: a.hint ?? '' })),
    );
  }
  if (t.birthdays) {
    const people = upcomingBirthdays(config, now);
    if (people.length) groups.push([{ key: 'urodziny', kind: 'urodziny', people }]);
  }
  if (t.qr) {
    groups.push(
      config.qrCodes
        .filter((q) => q.enabled !== false && q.url)
        .map((q, i) => ({ key: `qr-${i}`, kind: 'qr' as const, label: q.label, url: q.url })),
    );
  }

  // przeplot po rodzajach: pierwszy z każdej grupy, potem drugi z każdej…
  const others: SlideSpec[] = [];
  const longest = Math.max(0, ...groups.map((g) => g.length));
  for (let i = 0; i < longest; i++) for (const g of groups) if (g[i]) others.push(g[i]);

  const newsSlides: SlideSpec[] = news
    .filter((n) => !n.imageOnly)
    .slice(0, newsLimit)
    .map((item) => ({ key: `news-${item.id}`, kind: 'news', item }));

  const out: SlideSpec[] = [];
  let ni = 0;
  for (const s of others) {
    if (ni < newsSlides.length) out.push(newsSlides[ni++]);
    out.push(s);
  }
  while (ni < newsSlides.length) out.push(newsSlides[ni++]);
  return out;
}

/** Słowa do animacji (wyjeżdżają po kolei). \n wymusza nową linię. */
/**
 * Twarde spacje wg polskiej typografii: jednoliterowe spójniki i przyimki
 * (a, i, o, u, w, z) oraz liczby nie zostają same na końcu wiersza, tylko
 * przechodzą do następnego razem ze słowem obok ("w Gorce", "100 lat").
 */
export function bindShortWords(text: string): string {
  return String(text ?? '')
    .replace(/(?<=^|[\s„"(])([aiouwzAIOUWZ]) +/g, '$1\u00A0')
    .replace(/(?<=^|[\s„"(])(\d+) +(?=\p{L})/gu, '$1\u00A0');
}

/** Słowa tytułu do animacji (spacja twarda trzyma "w Gorce" w jednym kawałku). */
export function splitWords(text: string): { t: string; br: boolean }[] {
  const out: { t: string; br: boolean }[] = [];
  let br = false;
  for (const tok of bindShortWords(text).split(/(\n| )/)) {
    if (tok === '\n') {
      br = true;
      continue;
    }
    if (!tok.trim()) continue;
    out.push({ t: tok, br: br && out.length > 0 });
    br = false;
  }
  return out;
}

/** Litery hasła w losowej, ale stałej kolejności (każde okrążenie wygląda tak samo). */
export function scrambleWord(word: string): string[] {
  const letters = word.split('');
  let seed = letters.reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let k = 0; k < 8; k++) {
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    if (letters.join('') !== word || new Set(letters).size < 2) break;
  }
  return letters;
}

/**
 * Płytki anagramu po odkryciu `revealed` liter. Odkrywana litera zamienia się
 * miejscem z płytką, na której stała, więc na ekranie zawsze są dokładnie
 * litery hasła (bez dubli typu "TISC" + "CHRI").
 */
export function anagramTiles(word: string, shuffled: string[], revealed: number): string[] {
  const target = word.split('');
  const tiles = [...shuffled];
  for (let i = 0; i < Math.min(revealed, target.length); i++) {
    if (tiles[i] === target[i]) continue;
    const j = tiles.indexOf(target[i], i + 1);
    if (j > i) [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}
