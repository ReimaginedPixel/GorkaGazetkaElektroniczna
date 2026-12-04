// Scenariusze podglądu: przesuwają zegar, żeby pokazać dany widok o każdej porze.
//
// Uwaga: godziny w demoTarget() są wpisane na sztywno pod DEFAULT_SCHEDULE
// z lib/schedule.ts (używa go src/web/demoConfig.ts): 3. lekcja 09:20-10:05,
// przerwa 10:05-10:15, długa przerwa 11:55-12:10, start 07:30, koniec 14:45.
// Po zmianie domyślnego planu dzwonków popraw je tutaj, inaczej np. przycisk
// „Przerwa” pokaże lekcję.

import { getCurrentState, type LessonStatus } from '@lib/schedule';
import type { AppConfig } from '@lib/types';
import { parseISODateLocal } from '../util/datetime';

export type DemoMode =
  | 'live'
  | 'lesson'
  | 'break'
  | 'longBreak'
  | 'beforeSchool'
  | 'afterSchool'
  | 'weekend'
  | 'ferie';

export const DEMO_MODES: DemoMode[] = [
  'live',
  'lesson',
  'break',
  'longBreak',
  'beforeSchool',
  'afterSchool',
  'weekend',
  'ferie',
];

const at = (day: Date, h: number, m: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0);

function statusAt(config: AppConfig, d: Date): LessonStatus {
  return getCurrentState(
    d,
    { schedule: config.schedule, longBreakMinutes: config.longBreakMinutes, lessonNames: config.lessonNames },
    [...config.holidays, ...config.daysOff],
    config.freePeriods,
  ).status;
}

/** Najbliższy dzień (od dziś) z lekcjami. */
function nextSchoolDay(config: AppConfig, from: Date): Date {
  for (let i = 0; i < 60; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    if (statusAt(config, at(d, 9, 40)) === 'lesson') return d;
  }
  return from;
}

/** Godzina docelowa dla scenariusza (null = prawdziwy czas). */
export function demoTarget(mode: DemoMode, config: AppConfig, real = new Date()): Date | null {
  const day = nextSchoolDay(config, real);
  switch (mode) {
    case 'live':
      return null;
    case 'lesson':
      return at(day, 9, 41); // 3. lekcja (09:20–10:05)
    case 'break':
      return at(day, 10, 7); // przerwa 10:05–10:15
    case 'longBreak':
      return at(day, 11, 57); // długa przerwa 11:55–12:10
    case 'beforeSchool':
      return at(day, 7, 14);
    case 'afterSchool':
      return at(day, 15, 20);
    case 'weekend': {
      const sat = new Date(real.getFullYear(), real.getMonth(), real.getDate());
      while (sat.getDay() !== 6) sat.setDate(sat.getDate() + 1);
      return at(sat, 11, 0);
    }
    case 'ferie': {
      const p = config.freePeriods[0];
      const from = p ? parseISODateLocal(p.from) : null;
      return from ? at(new Date(from.getFullYear(), from.getMonth(), from.getDate() + 2), 11, 0) : null;
    }
  }
}

/** Na start: prawdziwy czas, jeśli trwają lekcje; w innym razie widok lekcji. */
export function initialMode(config: AppConfig, real = new Date()): DemoMode {
  const s = statusAt(config, real);
  return s === 'lesson' || s === 'break' || s === 'longBreak' ? 'live' : 'lesson';
}
