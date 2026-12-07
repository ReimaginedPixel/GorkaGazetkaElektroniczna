// Przykładowe dane do podglądu w przeglądarce (GitHub Pages).
// Wszystkie osoby i wydarzenia są wymyślone. Daty liczone są względem
// dzisiejszego dnia, żeby podgląd nigdy się nie "zestarzał".

import { DEFAULT_SCHEDULE } from '@lib/schedule';
import { type AppConfig, type LessonNamesMap, PANEL_IDS } from '@lib/types';

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const mmdd = (d: Date) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Ostatni piątek czerwca najbliższego końca roku szkolnego. */
function schoolYearEnd(today: Date): Date {
  const year = today.getMonth() >= 6 ? today.getFullYear() + 1 : today.getFullYear();
  const d = new Date(year, 5, 30);
  while (d.getDay() !== 5) d.setDate(d.getDate() - 1);
  return d;
}

/** Ferie w podglądzie: trzeci poniedziałek stycznia, dwa tygodnie. */
function winterBreak(today: Date): { from: Date; to: Date } {
  const year = today.getMonth() >= 1 ? today.getFullYear() + 1 : today.getFullYear();
  const from = new Date(year, 0, 1);
  let mondays = 0;
  while (mondays < 3) {
    if (from.getDay() === 1) mondays++;
    if (mondays < 3) from.setDate(from.getDate() + 1);
  }
  return { from, to: addDays(from, 13) };
}

/** Matury startują na początku maja. */
function maturaStart(yearEnd: Date): Date {
  return new Date(yearEnd.getFullYear(), 4, 4);
}

const SUBJECTS = [
  'Matematyka',
  'Programowanie aplikacji webowych',
  'Język polski',
  'Bazy danych',
  'Język angielski',
  'Wychowanie fizyczne',
  'Systemy operacyjne',
  'Historia',
];

function lessonNames(): LessonNamesMap {
  const out: LessonNamesMap = {};
  for (let day = 1; day <= 5; day++) {
    const names: Record<string, string> = {};
    for (let nr = 1; nr <= 8; nr++) {
      names[String(nr)] = SUBJECTS[(nr - 1 + day) % SUBJECTS.length];
    }
    out[String(day)] = names;
  }
  return out;
}

export const REPO_URL = 'https://github.com/ReimaginedPixel/GorkaGazetkaElektroniczna';

export function buildDemoConfig(today = new Date()): AppConfig {
  const end = schoolYearEnd(today);
  const ferie = winterBreak(today);

  return {
    school: { name: 'Technikum Górka, Rabka-Zdrój', shortName: 'Gazetka Górka' },
    location: {
      label: 'Rabka-Zdrój',
      latitude: 49.61,
      longitude: 19.96,
      timezone: 'Europe/Warsaw',
    },
    longBreakMinutes: 15,
    schedule: DEFAULT_SCHEDULE,
    lessonNames: lessonNames(),
    holidays: [],
    daysOff: [],
    freePeriods: [{ name: 'Ferie zimowe', from: iso(ferie.from), to: iso(ferie.to) }],
    importantDates: {
      schoolYearEnd: iso(end),
      summerBreakStart: iso(addDays(end, 1)),
      winterBreakStart: iso(ferie.from),
      maturaStart: iso(maturaStart(end)),
    },
    luckyNumber: 13,
    announcements: [
      { id: 'd1', text: 'To jest podgląd Gazetki Górki. Wszystkie dane są przykładowe.', urgent: false },
      { id: 'd2', text: 'Kółko programistyczne: czwartek po 7. lekcji, sala 21.', urgent: false },
      { id: 'd3', text: 'Zbiórka nakrętek trwa do końca miesiąca. Pudło stoi przy portierni.', urgent: false },
    ],
    photos: [],
    birthdays: [
      { name: 'Ania (2B)', date: mmdd(today) },
      { name: 'Kuba (3A)', date: mmdd(addDays(today, 2)) },
      { name: 'Ola (1C)', date: mmdd(addDays(today, 5)) },
      { name: 'Szymon (4B)', date: mmdd(addDays(today, 9)) },
    ],
    events: [
      { name: 'Konkurs programistyczny', date: iso(addDays(today, 3)), time: '12:10' },
      { name: 'Dzień otwarty szkoły', date: iso(addDays(today, 10)), time: '10:00' },
      { name: 'Turniej e-sportowy', date: iso(addDays(today, 17)) },
      { name: 'Zakończenie roku szkolnego', date: iso(end), time: '09:00' },
    ],
    qrCodes: [{ label: 'Kod źródłowy gazetki', url: REPO_URL, enabled: true }],
    wordOfDay: {
      word: 'Eudajmonia',
      definition:
        'Stan głębokiego szczęścia i spełnienia płynący z życia w zgodzie z cnotą (z gr. filozofii).',
    },
    facts: [
      'Rabka-Zdrój leży na wysokości ok. 500 m n.p.m. na granicy Gorców i Beskidu Wyspowego.',
      'Turbacz (1310 m n.p.m.) to najwyższy szczyt Gorców.',
      'Pierwszy komputer w Polsce, XYZ, uruchomiono w 1958 roku.',
    ],
    anagrams: [
      { answer: 'RABKA', hint: 'Nasze uzdrowiskowe miasto' },
      { answer: 'GORKA', hint: 'Tak mówimy na naszą szkołę' },
      { answer: 'TURBACZ', hint: 'Najwyższy szczyt Gorców' },
    ],
    theme: { auto: true, mode: 'dark', darkAfterHour: 19, lightAfterHour: 7 },
    story: { intervalSeconds: 9 },
    panelOrder: [...PANEL_IDS],
    hiddenNews: [],
    // Instagram i TikTok w podglądzie: bez zdjęć uczniów, tylko zdjęcia okolicy
    // z Wikimedia Commons (zdjęcia z Instagrama wybiera się w panelu admina).
    instagram: { handle: 'gorka_oficjalnie', caption: '', photos: [] },
    tiktok: {
      handle: 'gorka_oficjalnie',
      videos: [
        {
          url: 'https://www.tiktok.com/@gorka_oficjalnie',
          title: 'Zimowe wyjście na Turbacz.',
          thumbnail: 'photos/turbacz-zima.jpg',
        },
      ],
    },
    calendarUrl: 'https://lo2rabka.nowotarski.edu.pl/',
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
}
