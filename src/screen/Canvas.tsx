import { type ReactNode, useEffect, useState } from 'react';

const W = 1920;
const H = 1080;

function fit() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  return { s, x: (window.innerWidth - W * s) / 2, y: (window.innerHeight - H * s) / 2 };
}

/**
 * Ekran jest projektowany w 1920×1080 i skalowany do okna, więc wygląda
 * tak samo na każdym monitorze (i w przeglądarce w podglądzie na żywo).
 */
export function Canvas({ children }: { children: ReactNode }) {
  const [box, setBox] = useState(fit);
  useEffect(() => {
    const onResize = () => setBox(fit());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#000' }}>
      <div style={{ position: 'absolute', left: box.x, top: box.y, width: W, height: H, overflow: 'hidden', transform: `scale(${box.s})`, transformOrigin: '0 0' }}>
        {children}
      </div>
    </div>
  );
}
