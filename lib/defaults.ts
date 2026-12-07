// ─────────────────────────────────────────────────────────────────────────
// lib/defaults.ts: domyślny config. Bez importów z Node (fs), więc działa
// i w procesie main, i w rendererze (np. podgląd demo na GitHub Pages).
// ─────────────────────────────────────────────────────────────────────────

import { DEFAULT_SCHEDULE } from './schedule';
import { type AppConfig, PANEL_IDS } from './types';

export const DEFAULT_CONFIG: AppConfig = {
  school: { name: 'Szkoła', shortName: 'Gazetka Górka' },
  location: { label: 'Rabka-Zdrój', latitude: 49.61, longitude: 19.96, timezone: 'Europe/Warsaw' },
  longBreakMinutes: 15,
  schedule: DEFAULT_SCHEDULE,
  lessonNames: {},
  holidays: [],
  daysOff: [],
  freePeriods: [],
  importantDates: {},
  luckyNumber: null,
  announcements: [],
  photos: [],
  birthdays: [],
  events: [],
  qrCodes: [],
  wordOfDay: null,
  facts: [],
  anagrams: [],
  theme: { auto: true, mode: 'dark', darkAfterHour: 19, lightAfterHour: 7 },
  story: { intervalSeconds: 11 },
  panelOrder: [...PANEL_IDS],
  hiddenNews: [],
  instagram: { handle: '', caption: '', photos: [] },
  tiktok: { handle: '', videos: [] },
  calendarUrl: '',
  tiles: {
    news: true,
    announcements: true,
    instagram: true,
    tiktok: true,
    photos: true,
    wordOfDay: true,
    fact: true,
    qr: true,
    birthdays: true,
    events: true,
    counters: true,
    anagram: true,
  },
  statusBar: {
    showWeather: true,
    showLuckyNumber: true,
    showDaysToYearEnd: true,
    showMarquee: true,
  },
};
