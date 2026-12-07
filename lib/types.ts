// Wspólne typy konfiguracji Gazetki Górki.
// Używane zarówno w procesie main (Electron) jak i w rendererze (React).

/** Pojedynczy dzwonek/lekcja. Nazwa przedmiotu jest OSOBNO (lessonNames). */
export interface Lesson {
  nr: number;
  /** Godzina rozpoczęcia "HH:MM" (24h). */
  start: string;
  /** Godzina zakończenia "HH:MM" (24h). */
  koniec: string;
}

/** Dzień tygodnia jako klucz: "1"=poniedziałek ... "7"=niedziela. */
export type ScheduleMap = Record<string, Lesson[]>;

/** Plan przedmiotów: dzień tygodnia -> numer lekcji -> nazwa przedmiotu. */
export type LessonNamesMap = Record<string, Record<string, string>>;

/** Święto / dzień wolny (konkretna data). */
export interface Holiday {
  /** "YYYY-MM-DD". */
  date: string;
  name: string;
}

/** Dłuższy okres wolny (ferie, wakacje). */
export interface FreePeriod {
  name: string;
  /** "YYYY-MM-DD". */
  from: string;
  /** "YYYY-MM-DD". */
  to: string;
}

export interface Birthday {
  name: string;
  /** "MM-DD". */
  date: string;
}

export interface SchoolEvent {
  name: string;
  /** "YYYY-MM-DD". */
  date: string;
  /** "HH:MM" opcjonalnie. */
  time?: string;
}

export interface Announcement {
  id: string;
  text: string;
  /** Pilne ogłoszenie przejmuje cały ekran na czerwono. */
  urgent?: boolean;
}

export interface QrCode {
  label: string;
  url: string;
  enabled?: boolean;
}

export interface ImportantDates {
  schoolYearEnd?: string;
  summerBreakStart?: string;
  winterBreakStart?: string;
  maturaStart?: string;
  [key: string]: string | undefined;
}

export interface ThemeConfig {
  /** Automatyczny dark/light wg pory dnia. */
  auto: boolean;
  /** Tryb ustawiany ręcznie, gdy auto=false. */
  mode: 'dark' | 'light';
  /** Od tej godziny (włącznie) tryb ciemny. */
  darkAfterHour: number;
  /** Od tej godziny (włącznie) tryb jasny. */
  lightAfterHour: number;
}

export interface TilesConfig {
  /** Aktualności ze strony szkoły (co drugi slajd). */
  news: boolean;
  /** Ogłoszenia z panelu (pilne pokazują się zawsze). */
  announcements: boolean;
  instagram: boolean;
  tiktok: boolean;
  photos: boolean;
  wordOfDay: boolean;
  fact: boolean;
  qr: boolean;
  birthdays: boolean;
  events: boolean;
  counters: boolean;
  anagram: boolean;
}

export interface StatusBarConfig {
  showWeather: boolean;
  showLuckyNumber: boolean;
  showDaysToYearEnd: boolean;
  showMarquee: boolean;
}

export interface Anagram {
  answer: string;
  hint?: string;
}

export interface WordOfDay {
  word: string;
  definition: string;
}

export interface LocationConfig {
  label: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

/**
 * Rodzaje paneli w kolejności z panelu admina. Aktualności nie mają tu
 * miejsca w kolejce: wskakują co drugi slajd między pozostałe.
 */
export const PANEL_IDS = [
  'news',
  'ogloszenie',
  'kalendarz',
  'instagram',
  'odliczanie',
  'tiktok',
  'slowo',
  'ciekawostka',
  'okolica',
  'anagram',
  'urodziny',
  'qr',
] as const;

export type PanelId = (typeof PANEL_IDS)[number];

/** Polecenie z panelu admina dla ekranu na korytarzu. */
export type ScreenCommand =
  | { type: 'prev' }
  | { type: 'next' }
  | { type: 'pause'; paused: boolean }
  | { type: 'show'; panel: PanelId };

/** Co ekran pokazuje teraz (wysyła co kilka sekund, panel admina z tego ma sygnał). */
export interface ScreenReport {
  kind: string;
  key: string;
  /** "03 / 14". */
  page: string;
  paused: boolean;
  slides: number;
  perSeconds: number;
}

/** Instagram szkoły: profil + do 4 zdjęć wybranych w panelu. */
export interface InstagramConfig {
  /** Nazwa konta bez @, np. "gorka_oficjalnie". Pusta = panel się nie pokazuje. */
  handle: string;
  /** Opis pod nazwą konta. */
  caption: string;
  /** Zdjęcia (wgrane w panelu albo adresy). Puste = zdjęcia z aktualności. */
  photos: string[];
}

export interface TiktokVideo {
  url: string;
  title: string;
  /** Miniatura zapisana lokalnie (/uploads/tiktok/...) albo adres. */
  thumbnail?: string;
  author?: string;
  /** ISO, kiedy dodano w panelu. */
  addedAt?: string;
}

export interface TiktokConfig {
  /** Nazwa konta bez @ (do podpisu i linku do profilu). */
  handle: string;
  /** Najnowszy na początku; ekran pokazuje pierwszy. */
  videos: TiktokVideo[];
}

export interface AppConfig {
  school: { name: string; shortName: string };
  location: LocationConfig;
  longBreakMinutes: number;
  schedule: ScheduleMap;
  lessonNames?: LessonNamesMap;
  holidays: Holiday[];
  daysOff: Holiday[];
  freePeriods: FreePeriod[];
  importantDates: ImportantDates;
  luckyNumber: number | string | null;
  announcements: Announcement[];
  photos: string[];
  birthdays: Birthday[];
  events: SchoolEvent[];
  qrCodes: QrCode[];
  wordOfDay: WordOfDay | null;
  facts: string[];
  anagrams: Anagram[];
  theme: ThemeConfig;
  story: { intervalSeconds: number };
  /** Kolejność paneli na ekranie (patrz PANEL_IDS). */
  panelOrder: PanelId[];
  /** Id wpisów ze strony szkoły ukrytych w panelu. */
  hiddenNews: number[];
  instagram: InstagramConfig;
  tiktok: TiktokConfig;
  /** Link do pełnego kalendarza (QR na slajdzie kalendarza). Pusty = bez QR. */
  calendarUrl: string;
  tiles: TilesConfig;
  statusBar: StatusBarConfig;
}
