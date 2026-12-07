// ─────────────────────────────────────────────────────────────────────────
// src/demo/demo.ts: podgląd w przeglądarce (GitHub Pages), bez Electrona.
//
// Gdy nie ma mostu z preload (window.gazetka), podstawiamy własny:
//  - przykładowy config z prawdziwymi terminami z kalendarza szkoły 2026/27,
//  - prawdziwe aktualności pobierane z WordPressa szkoły (CORS pozwala),
//    a bez sieci przykładowe wpisy na zdjęciach z Wikimedia Commons,
//  - parametry adresu: ?scena=lekcja|przerwa|dluga-przerwa|rano|po-lekcjach|alarm,
//    ?panel=odliczanie (jeden panel), ?offline (bez pobierania), ?clean (bez paska demo).
// ─────────────────────────────────────────────────────────────────────────

import { DEFAULT_CONFIG } from '@lib/defaults';
import { fetchSchoolNews, SCHOOL_WP_BASE, type NewsSyncState, type SchoolNewsItem } from '@lib/schoolNews';
import type { AppConfig } from '@lib/types';
import type { GazetkaApi } from '../../electron/preload';

export const SCENES: { id: string; label: string; seconds: number }[] = [
  { id: 'lekcja', label: 'Lekcja', seconds: 10 * 3600 + 31 * 60 + 46 },
  { id: 'przerwa', label: 'Przerwa', seconds: 11 * 3600 + 2 * 60 + 48 },
  { id: 'dluga-przerwa', label: 'Długa przerwa', seconds: 11 * 3600 + 58 * 60 + 10 },
  { id: 'rano', label: 'Rano', seconds: 7 * 3600 + 12 * 60 },
  { id: 'po-lekcjach', label: 'Po lekcjach', seconds: 15 * 3600 + 33 * 60 },
  { id: 'alarm', label: 'Alarm', seconds: 10 * 3600 + 31 * 60 + 46 },
];

export interface DemoState {
  active: boolean;
  scena: string | null;
  panel: string | null;
  offline: boolean;
  clean: boolean;
  /** Przesunięcie zegara (ms), żeby pokazać wybraną porę dnia. */
  clockOffsetMs: number;
}

export const demo: DemoState = { active: false, scena: null, panel: null, offline: false, clean: false, clockOffsetMs: 0 };

function clockOffset(scena: string | null): number {
  const scene = SCENES.find((s) => s.id === scena);
  if (!scene) return 0;
  const now = new Date();
  const day = new Date(now);
  // sceny szkolne pokazujemy w dzień nauki, także gdy demo ogląda się w weekend
  while (day.getDay() === 0 || day.getDay() === 6) day.setDate(day.getDate() + 1);
  day.setHours(0, 0, 0, 0);
  return day.getTime() + scene.seconds * 1000 - now.getTime();
}

export function demoConfig(scena: string | null): AppConfig {
  const alarm = scena === 'alarm';
  return {
    ...DEFAULT_CONFIG,
    school: { name: 'Górka, Rabka-Zdrój', shortName: 'Gazetka Górka' },
    luckyNumber: 17,
    // prawdziwe terminy z kalendarza roku szkolnego 2026/27 ze strony szkoły
    events: [
      { name: 'Andrzejki, dyskoteka', date: '2026-11-26', time: '16:00' },
      { name: 'Wystawienie ocen', date: '2026-12-14' },
      { name: 'Zebranie z rodzicami', date: '2026-12-17', time: '16:30' },
      { name: 'Konkurs kolęd, finał', date: '2026-12-21' },
      { name: 'Wigilie klasowe', date: '2026-12-22' },
      { name: 'Dzień patrona', date: '2027-03-11' },
      { name: 'Dzień sportu', date: '2027-03-19' },
      { name: 'Zakończenie roku', date: '2027-06-25' },
    ],
    holidays: [{ date: '2027-01-06', name: 'Trzech Króli' }],
    freePeriods: [
      { name: 'Przerwa świąteczna', from: '2026-12-23', to: '2027-01-01' },
      { name: 'Ferie zimowe', from: '2027-02-15', to: '2027-02-28' },
    ],
    importantDates: { winterBreakStart: '2027-02-15', maturaStart: '2027-05-04', schoolYearEnd: '2027-06-25' },
    announcements: [
      { id: 'demo-1', text: 'Konkurs kolęd.\nFinał 21 grudnia. Przyjdź posłuchać, wstęp wolny.' },
      ...(alarm ? [{ id: 'demo-alarm', text: 'Próbna ewakuacja o 11:20.\nWychodzimy spokojnie wyjściem B na boisko.', urgent: true }] : []),
    ],
    wordOfDay: { word: 'Eudajmonia', definition: 'Szczęście, które bierze się z życia w zgodzie z cnotą. Pojęcie z greckiej filozofii.' },
    facts: [
      'Górka skończyła w tym roku 100 lat. Jubileusz świętowaliśmy 9 października.',
      'Rabka-Zdrój leży ok. 500 m n.p.m., między Gorcami a Beskidem Wyspowym.',
    ],
    anagrams: [
      { answer: 'TISCHNER', hint: 'Patron naszej szkoły' },
      { answer: 'TURBACZ', hint: 'Najwyższy szczyt Gorców' },
    ],
    qrCodes: [{ label: 'Strona szkoły', url: `${SCHOOL_WP_BASE}/` }],
    theme: { ...DEFAULT_CONFIG.theme, auto: false },
    story: { intervalSeconds: 10 },
  };
}

function daysAgo(n: number): string {
  const d = new Date(Date.now() - n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T10:00:00`;
}

// Bez sieci: przykładowe wpisy na zdjęciach z Wikimedia Commons (z atrybucją).
export function offlineNews(): SchoolNewsItem[] {
  return [
    {
      id: -1,
      date: daysAgo(1),
      title: 'Zimowe wyjście w Gorce: Hala Turbacz',
      excerpt: 'To przykładowa aktualność. Na ekranie w szkole wpisy przychodzą same ze strony szkoły, codziennie o 6:00.',
      link: `${SCHOOL_WP_BASE}/`,
      imageUrl: 'photos/turbacz-zima.jpg',
      imageOnly: false,
      credit: 'fot. Jakub Hałun · CC BY-SA 4.0',
    },
    {
      id: -2,
      date: daysAgo(4),
      title: 'Jesienny spacer po Parku Zdrojowym',
      excerpt: 'Przykładowy wpis. Kod QR obok prowadzi do pełnego artykułu na stronie szkoły.',
      link: `${SCHOOL_WP_BASE}/`,
      imageUrl: 'photos/park-zdrojowy.jpg',
      imageOnly: false,
      credit: 'fot. Mach240390 · CC BY 4.0',
    },
  ];
}

/** Podstawia most do danych, jeśli strona działa poza Electronem. */
export function installDemo(): void {
  if (typeof window === 'undefined' || window.gazetka) return;
  const params = new URLSearchParams(window.location.search);
  Object.assign(demo, {
    active: true,
    scena: params.get('scena'),
    panel: params.get('panel'),
    offline: params.has('offline'),
    clean: params.has('clean'),
  });
  demo.clockOffsetMs = clockOffset(demo.scena);

  const config = demoConfig(demo.scena);
  const listeners = new Set<(s: NewsSyncState) => void>();
  let news: NewsSyncState = { items: offlineNews(), lastSyncAt: null, lastError: null, nextSyncAt: null, newCount: 0, syncing: false };

  if (!demo.offline) {
    fetchSchoolNews(SCHOOL_WP_BASE, 8)
      .then((items) => {
        if (!items.length) return;
        news = { ...news, items, lastSyncAt: Date.now() };
        listeners.forEach((cb) => cb(news));
      })
      .catch(() => {
        /* zostają przykładowe wpisy */
      });
  }

  const api: GazetkaApi = {
    getConfig: async () => config,
    onConfigUpdate: () => () => {},
    getNews: async () => news,
    onNewsUpdate: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getAdminInfo: async () => ({ port: 0, protocol: 'http' as const, urls: [] }),
    onScreenCommand: () => () => {},
    reportScreen: () => {},
  };
  window.gazetka = api;
  document.body.style.cursor = 'auto';
}
