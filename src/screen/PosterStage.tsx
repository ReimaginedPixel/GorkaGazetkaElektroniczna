// Rotacja plakatów. Nowy slajd wjeżdża z prawej (wipe) na poprzedni,
// który zostaje pod spodem do końca przejścia, potem jest odmontowywany.
// Zamontowane są tylko 2 slajdy naraz, więc animacje tła ukrytych paneli
// nie obciążają komputera, a wejście każdego slajdu gra od nowa.
//
// Panel admina może sterować rotacją (window.gazetka.onScreenCommand):
// poprzedni / następny slajd, pauza i "pokaż teraz" wybrany panel. Ekran
// co kilka sekund odsyła, co pokazuje (reportScreen), i to jest sygnał
// "ekran online" w panelu.

import { useEffect, useRef, useState } from 'react';
import type { SlideSpec } from '@lib/panels';
import type { ScreenCommand } from '@lib/types';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { PanelContent, slideImage } from './panels';
import { PANEL_THEME } from './theme';

interface Entry {
  idx: number;
  /** Rośnie przy każdej zmianie, żeby ten sam slajd montował się od nowa. */
  nonce: number;
}

const WIPE_MS = 1100;
const REPORT_MS = 5000;

interface Props {
  slides: SlideSpec[];
  perSeconds: number;
  adminBase: string;
}

export function PosterStage({ slides, perSeconds, adminBase }: Props) {
  const [active, setActive] = useState<Entry>({ idx: 0, nonce: 0 });
  const [prev, setPrev] = useState<Entry | null>(null);
  const [paused, setPaused] = useState(false);
  const n = slides.length;

  // polecenia z panelu admina czytają zawsze bieżący stan
  const live = useRef({ active, slides, n });
  live.current = { active, slides, n };

  const go = (idx: number) => {
    const { active: a, n: count } = live.current;
    if (!count) return;
    setPrev(a);
    setActive({ idx: ((idx % count) + count) % count, nonce: a.nonce + 1 });
  };

  useEffect(() => {
    const api = window.gazetka;
    if (!api?.onScreenCommand) return;
    return api.onScreenCommand((cmd: ScreenCommand) => {
      const { active: a, slides: list } = live.current;
      if (cmd.type === 'next') go(a.idx + 1);
      else if (cmd.type === 'prev') go(a.idx - 1);
      else if (cmd.type === 'pause') setPaused(Boolean(cmd.paused));
      else if (cmd.type === 'show') {
        const i = list.findIndex((s) => s.kind === cmd.panel);
        if (i >= 0) go(i);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // lista się skróciła (np. zmiana configu) -> zacznij od początku
  useEffect(() => {
    if (active.idx >= n && n > 0) {
      setPrev(null);
      setActive((a) => ({ idx: 0, nonce: a.nonce + 1 }));
    }
  }, [n, active.idx]);

  useEffect(() => {
    if (n <= 1 || paused) return;
    const id = setTimeout(() => {
      setPrev(active);
      setActive({ idx: (active.idx + 1) % n, nonce: active.nonce + 1 });
    }, perSeconds * 1000);
    return () => clearTimeout(id);
  }, [active, n, perSeconds, paused]);

  // po przejściu poprzedni slajd nie jest już widoczny
  useEffect(() => {
    if (!prev) return;
    const id = setTimeout(() => setPrev(null), WIPE_MS + 150);
    return () => clearTimeout(id);
  }, [prev]);

  // zdjęcie następnego slajdu wczytuje się z wyprzedzeniem (bez mrugnięcia przy wejściu)
  useEffect(() => {
    const src = slideImage(slides[(active.idx + 1) % Math.max(1, n)], adminBase);
    if (src) {
      const img = new Image();
      img.src = src;
    }
  }, [active.idx, slides, n, adminBase]);

  const page = (i: number) => `${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;

  // sygnał dla panelu admina: od razu po zmianie slajdu i co kilka sekund
  useEffect(() => {
    const api = window.gazetka;
    if (!api?.reportScreen) return;
    const send = () => {
      const spec = slides[active.idx];
      api.reportScreen({ kind: spec?.kind ?? 'empty', key: spec?.key ?? '', page: n ? page(active.idx) : '', paused, slides: n, perSeconds });
    };
    send();
    const id = setInterval(send, REPORT_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, slides, n, paused, perSeconds]);

  const frame = (entry: Entry, role: 'active' | 'prev') => {
    const spec = slides[entry.idx];
    if (!spec) return null;
    const theme = PANEL_THEME[spec.kind];
    const wiping = role === 'active' && entry.nonce > 0;
    return (
      <div
        key={`${spec.key}@${entry.nonce}`}
        className={wiping ? 'gg-on gg-wipe' : 'gg-on'}
        style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: theme.bg, color: theme.ink, zIndex: role === 'active' ? 3 : 2 }}
      >
        <ErrorBoundary label={`panel ${spec.kind}`} fallback={null}>
          <PanelContent spec={spec} page={page(entry.idx)} perSeconds={perSeconds} adminBase={adminBase} />
        </ErrorBoundary>
        <div className="gg-timer" style={{ background: theme.accent, animationDuration: `${perSeconds}s`, animationPlayState: paused ? 'paused' : 'running' }} />
        {wiping && <div className="gg-edge" style={{ background: theme.accent }} />}
      </div>
    );
  };

  return (
    <section style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 920, overflow: 'hidden', background: '#161614' }}>
      {n === 0 && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#A39F94', fontSize: 40, fontWeight: 600 }}>
          Wszystkie panele są ukryte.
        </div>
      )}
      {prev && prev.nonce !== active.nonce && frame(prev, 'prev')}
      {frame(active, 'active')}
    </section>
  );
}
