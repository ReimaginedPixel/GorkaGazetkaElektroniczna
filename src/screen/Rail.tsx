// Pasek na dole: zawsze widoczny i spokojny. Najważniejsze: ile do dzwonka.
// Kolor statusu (lekcja / przerwa / długa przerwa) jest tylko tu: w cyfrach
// timera i w linii postępu nad paskiem.

import type { ReactNode } from 'react';
import type { ScheduleState } from '@lib/schedule';
import { formatCountdown } from '@lib/format';
import type { AppConfig } from '@lib/types';
import type { WeatherNow } from '@lib/weather';
import { Digits } from './parts';
import { STATUS_COLOR } from './theme';

const DAYS = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];

const lessonName = (l: { nr: number; name: string | null }) => l.name ?? `Lekcja ${l.nr}`;
/** W środku zdania: "lekcja 5" małą literą, nazwa przedmiotu bez zmian. */
const inSentence = (l: { nr: number; name: string | null }) => l.name ?? `lekcja ${l.nr}`;
const hm = (s: string) => s.replace(/^0/, '');

interface RailInfo {
  color: string;
  timer: string;
  title: string;
  sub: string;
  progress: number;
}

export function railInfo(state: ScheduleState): RailInfo {
  const pct = Math.round(Math.min(1, Math.max(0, state.progress)) * 1000) / 10;
  switch (state.status) {
    case 'lesson': {
      const cur = state.current;
      const next = state.next;
      return {
        color: STATUS_COLOR.lesson,
        timer: formatCountdown(state.msUntilEnd ?? 0),
        title: `${cur ? lessonName(cur) : 'Lekcja'}, do dzwonka`,
        sub: next ? `potem przerwa, ${inSentence(next)} o ${hm(next.start)}` : 'ostatnia lekcja dzisiaj',
        progress: pct,
      };
    }
    case 'break':
    case 'longBreak': {
      const next = state.next;
      const long = state.status === 'longBreak';
      return {
        color: long ? STATUS_COLOR.longBreak : STATUS_COLOR.break,
        timer: formatCountdown(state.msUntilNextStart ?? 0),
        title: `${long ? 'Długa przerwa' : 'Przerwa'}, do dzwonka`,
        sub: next ? `${lessonName(next)} o ${hm(next.start)}` : '',
        progress: pct,
      };
    }
    case 'beforeSchool':
      return {
        color: STATUS_COLOR.calm,
        timer: formatCountdown(state.msUntilNextStart ?? 0),
        title: 'Dzień dobry',
        sub: state.next ? `do pierwszej lekcji o ${hm(state.next.start)}` : '',
        progress: 0,
      };
    case 'afterSchool':
      return { color: STATUS_COLOR.calm, timer: 'Koniec', title: 'Po lekcjach', sub: 'Do zobaczenia jutro', progress: 0 };
    case 'dayOff':
    default: {
      const reason = state.dayOffReason;
      const title = !reason || reason === 'weekend' ? 'Weekend' : reason === 'no-lessons' ? 'Dzień bez lekcji' : reason;
      return { color: STATUS_COLOR.calm, timer: 'Wolne', title, sub: 'Miłego odpoczynku', progress: 0 };
    }
  }
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ textAlign: 'right' }}>
      <div style={{ fontSize: 26, fontWeight: 500, color: '#A39F94' }}>{label}</div>
      <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1.1 }}>{children}</div>
    </div>
  );
}

interface Props {
  state: ScheduleState;
  config: AppConfig;
  weather: WeatherNow | null;
  now: Date;
}

export function Rail({ state, config, weather, now }: Props) {
  const r = railInfo(state);
  const sb = config.statusBar;
  const lucky = config.luckyNumber;
  const showLucky = sb.showLuckyNumber && lucky !== null && String(lucky).trim() !== '';
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const date = `${DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  return (
    <footer style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 160, background: '#161614', color: '#EEEBE3', zIndex: 5 }}>
      <div style={{ position: 'absolute', left: 0, top: 0, right: 0, height: 6, background: '#2A2925' }}>
        <div style={{ height: '100%', width: `${r.progress}%`, background: r.color, transition: 'width 1s linear, background-color .8s ease' }} />
      </div>
      <div style={{ position: 'absolute', left: 96, right: 96, top: 6, bottom: 0, display: 'flex', alignItems: 'center', gap: 64 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 24, flex: 'none' }}>
          <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.03em', color: r.color, transition: 'color .8s ease' }}>
            <Digits text={r.timer} />
          </div>
          <div>
            <div style={{ fontSize: 30, fontWeight: 700 }}>{r.title}</div>
            {r.sub && <div style={{ fontSize: 26, fontWeight: 500, color: '#A39F94', marginTop: 4 }}>{r.sub}</div>}
          </div>
        </div>
        <div style={{ flex: 1 }} />
        {showLucky && (
          <Stat label="Numerek">
            <span style={{ color: '#EDBB4E' }}>{String(lucky)}</span>
          </Stat>
        )}
        {sb.showWeather && weather && (
          <Stat label={`${config.location.label} · Open-Meteo`}>
            {Math.round(weather.temperature)}° <span style={{ fontSize: 30, fontWeight: 600 }}>{weather.label.toLowerCase()}</span>
          </Stat>
        )}
        <Stat label={date}>
          <Digits text={clock} />
        </Stat>
      </div>
    </footer>
  );
}
