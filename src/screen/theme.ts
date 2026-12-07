import type { PanelKind } from '@lib/panels';

export interface PanelTheme {
  bg: string;
  ink: string;
  muted: string;
  /** Kolor panelu: krawędź przejścia, pasek czasu, kwadracik przy nagłówku. */
  accent: string;
}

// Każdy panel ma swój kolor, żeby z daleka było widać, że slajd się zmienił.
// Kontrast tekstu do tła sprawdzony (min. 4.5:1, większość > 7:1).
export const PANEL_THEME: Record<PanelKind, PanelTheme> = {
  news: { bg: '#161614', ink: '#EEEBE3', muted: '#A39F94', accent: '#EDBB4E' },
  ogloszenie: { bg: '#EDBB4E', ink: '#1C1610', muted: '#5A4516', accent: '#9E2F22' },
  kalendarz: { bg: '#F1ECE2', ink: '#161614', muted: '#5E5A50', accent: '#A83226' },
  odliczanie: { bg: '#16223D', ink: '#F3EFE7', muted: '#A9B8D2', accent: '#EDBB4E' },
  slowo: { bg: '#A9372B', ink: '#FBF3E8', muted: '#F6D5C8', accent: '#EDBB4E' },
  ciekawostka: { bg: '#161614', ink: '#EEEBE3', muted: '#CFCBC0', accent: '#EDBB4E' },
  okolica: { bg: '#161614', ink: '#EEEBE3', muted: '#CFCBC0', accent: '#9CC77F' },
  anagram: { bg: '#1F3D2B', ink: '#EEEBE3', muted: '#B9CBB6', accent: '#EDBB4E' },
  urodziny: { bg: '#F2B8C6', ink: '#2A0E18', muted: '#6B2E40', accent: '#9E2F22' },
  qr: { bg: '#2A1B2E', ink: '#F6EEF2', muted: '#CDB6C6', accent: '#F08DAE' },
  instagram: { bg: '#2A1B2E', ink: '#F6EEF2', muted: '#CDB6C6', accent: '#F08DAE' },
  tiktok: { bg: '#101012', ink: '#EEEBE3', muted: '#CFCBC0', accent: '#62D6DC' },
};

// Kolor statusu dzwonka: tylko na pasku na dole (cyfry timera i linia postępu).
export const STATUS_COLOR = {
  lesson: '#5DBB7E',
  break: '#E7A93E',
  longBreak: '#A88BE6',
  calm: '#7FA6D9',
} as const;

export const FONT = "'Schibsted Grotesk Variable', 'Schibsted Grotesk', system-ui, sans-serif";
