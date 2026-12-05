// ─────────────────────────────────────────────────────────────────────────
// Ekran gazetki: kto idzie korytarzem, patrzy 2–5 sekund. Chce wiedzieć,
// ile do dzwonka (pasek na dole, zawsze ten sam) i co nowego w szkole
// (plakat nad paskiem, jeden komunikat na slajd, rotacja co kilka sekund).
// Ruch jest tylko tam, gdzie coś się zmienia: wejście slajdu i powolne tło.
// ─────────────────────────────────────────────────────────────────────────

import { useMemo } from 'react';
import { buildSlides, type PhotoInput } from '@lib/panels';
import { getCurrentState, type ScheduleState } from '@lib/schedule';
import { ErrorBoundary } from './components/ErrorBoundary';
import { demo } from './demo/demo';
import { DemoBar } from './demo/DemoBar';
import { resolveAsset } from './feed/assets';
import { GORKA_PHOTOS } from './feed/gorkaPhotos';
import { useAdminBase } from './hooks/useAdminBase';
import { useConfig } from './hooks/useConfig';
import { useNews } from './hooks/useNews';
import { useNow } from './hooks/useNow';
import { useWeather } from './hooks/useWeather';
import { AlarmOverlay } from './screen/AlarmOverlay';
import { Canvas } from './screen/Canvas';
import { PosterStage } from './screen/PosterStage';
import { Rail } from './screen/Rail';
import { FONT } from './screen/theme';

function Loading() {
  return (
    <Canvas>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#161614', color: '#A39F94', fontFamily: FONT, fontSize: 64, fontWeight: 800 }}>
        Gazetka Górka
      </div>
    </Canvas>
  );
}

export default function App() {
  const config = useConfig();
  const tick = useNow(1000);
  const now = useMemo(() => new Date(tick.getTime() + demo.clockOffsetMs), [tick]);
  const adminBase = useAdminBase();
  const weather = useWeather(config?.location);
  const news = useNews();

  const state = useMemo<ScheduleState | null>(() => {
    if (!config) return null;
    return getCurrentState(
      now,
      { schedule: config.schedule, longBreakMinutes: config.longBreakMinutes, lessonNames: config.lessonNames },
      [...config.holidays, ...config.daysOff],
      config.freePeriods,
    );
  }, [config, now]);

  const photos = useMemo<PhotoInput[]>(() => {
    if (!config) return [];
    return [
      ...GORKA_PHOTOS.map((p) => ({ src: p.src, caption: p.caption, credit: p.credit })),
      ...config.photos.map((p) => ({ src: resolveAsset(p, adminBase) })),
    ];
  }, [config, adminBase]);

  // Lista slajdów odświeża się przy zmianie configu, aktualności i raz na dobę (nie co sekundę).
  const dayKey = now.toDateString();
  const slides = useMemo(() => {
    if (!config) return [];
    const all = buildSlides({ config, news, photos, now, resolve: (src) => resolveAsset(src, adminBase) });
    if (demo.panel) {
      const one = all.filter((s) => s.kind === demo.panel || s.key === demo.panel).slice(0, 1);
      if (one.length) return one;
    }
    return all;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, news, photos, dayKey, adminBase]);

  if (!config || !state) return <Loading />;

  const alarms = config.announcements.filter((a) => a.urgent);
  const hour = now.getHours();
  const night = !demo.active && config.theme.auto && (hour >= config.theme.darkAfterHour || hour < config.theme.lightAfterHour);

  return (
    <>
      <Canvas>
        <div style={{ position: 'absolute', inset: 0, fontFamily: FONT, background: '#161614', color: '#EEEBE3' }}>
          <ErrorBoundary label="plakaty" fallback={null}>
            <PosterStage slides={slides} perSeconds={Math.max(6, config.story.intervalSeconds || 11)} adminBase={adminBase} />
          </ErrorBoundary>
          <Rail state={state} config={config} weather={weather} now={now} />
          {alarms.length > 0 && <AlarmOverlay alarms={alarms} now={now} />}
          {/* nocą ekran przygasa: mniej światła na pustym korytarzu i mniejsze ryzyko wypalenia */}
          {night && alarms.length === 0 && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 30, pointerEvents: 'none' }} />}
        </div>
      </Canvas>
      <DemoBar />
    </>
  );
}
