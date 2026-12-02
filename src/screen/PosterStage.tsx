// Rotacja plakatów. Nowy slajd wjeżdża z prawej (wipe) na poprzedni,
// który zostaje pod spodem do końca przejścia, potem jest odmontowywany.
// Zamontowane są tylko 2 slajdy naraz, więc animacje tła ukrytych paneli
// nie obciążają komputera, a wejście każdego slajdu gra od nowa.

import { useEffect, useState } from 'react';
import type { SlideSpec } from '@lib/panels';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { PanelContent, slideImage } from './panels';
import { PANEL_THEME } from './theme';

interface Entry {
  idx: number;
  /** Rośnie przy każdej zmianie, żeby ten sam slajd montował się od nowa. */
  nonce: number;
}

const WIPE_MS = 1100;

interface Props {
  slides: SlideSpec[];
  perSeconds: number;
  adminBase: string;
}

export function PosterStage({ slides, perSeconds, adminBase }: Props) {
  const [active, setActive] = useState<Entry>({ idx: 0, nonce: 0 });
  const [prev, setPrev] = useState<Entry | null>(null);
  const n = slides.length;

  // lista się skróciła (np. zmiana configu) -> zacznij od początku
  useEffect(() => {
    if (active.idx >= n && n > 0) {
      setPrev(null);
      setActive((a) => ({ idx: 0, nonce: a.nonce + 1 }));
    }
  }, [n, active.idx]);

  useEffect(() => {
    if (n <= 1) return;
    const id = setTimeout(() => {
      setPrev(active);
      setActive({ idx: (active.idx + 1) % n, nonce: active.nonce + 1 });
    }, perSeconds * 1000);
    return () => clearTimeout(id);
  }, [active, n, perSeconds]);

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
        <div className="gg-timer" style={{ background: theme.accent, animationDuration: `${perSeconds}s` }} />
        {wiping && <div className="gg-edge" style={{ background: theme.accent }} />}
      </div>
    );
  };

  return (
    <section style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 920, overflow: 'hidden', background: '#161614' }}>
      {prev && prev.nonce !== active.nonce && frame(prev, 'prev')}
      {frame(active, 'active')}
    </section>
  );
}
