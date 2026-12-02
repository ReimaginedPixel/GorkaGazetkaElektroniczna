import { demo, SCENES } from './demo';

const link = (scena: string | null) => {
  const p = new URLSearchParams(window.location.search);
  if (scena) p.set('scena', scena);
  else p.delete('scena');
  p.delete('panel');
  const q = p.toString();
  return q ? `?${q}` : window.location.pathname;
};

/** Mały pasek tylko w podglądzie w przeglądarce: wybór pory dnia. */
export function DemoBar() {
  if (!demo.active || demo.clean) return null;
  const item = (id: string | null, label: string) => {
    const on = (demo.scena ?? null) === id;
    return (
      <a
        key={label}
        href={link(id)}
        aria-current={on ? 'page' : undefined}
        style={{ color: on ? '#161614' : '#EEEBE3', background: on ? '#EDBB4E' : 'transparent', padding: '6px 10px', textDecoration: 'none', fontWeight: 600 }}
      >
        {label}
      </a>
    );
  };
  return (
    <nav
      aria-label="Podgląd: pora dnia"
      style={{ position: 'fixed', top: 12, right: 12, zIndex: 100, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, padding: 6, maxWidth: 'calc(100vw - 24px)', background: 'rgba(22,22,20,0.86)', color: '#EEEBE3', font: "13px/1.2 'Schibsted Grotesk Variable', system-ui, sans-serif" }}
    >
      <span style={{ padding: '6px 8px', color: '#A39F94' }}>Podgląd demo</span>
      {item(null, 'Teraz')}
      {SCENES.map((s) => item(s.id, s.label))}
      <a href="https://github.com/ReimaginedPixel/GorkaGazetkaElektroniczna" style={{ color: '#A39F94', padding: '6px 10px' }}>
        GitHub
      </a>
    </nav>
  );
}
