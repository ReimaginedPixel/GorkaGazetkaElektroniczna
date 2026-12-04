// Strona-rama podglądu: skaluje ekran 1920×1080 do okna i steruje nim.
// Przyciski wysyłają do <iframe> (web/kiosk.html) wiadomość
// { type: 'gazetka-demo', mode | alarm | theme }, a kiosk odsyła pełny stan
// jako 'gazetka-demo-state'. Stan przycisków (aria-pressed) ustawiamy dopiero
// po tej odpowiedzi, więc rama zawsze pokazuje to, co naprawdę jest na ekranie.
// Szczegóły protokołu: src/web/kiosk.tsx.

const wrap = document.getElementById('stage-wrap')!;
const stage = document.getElementById('stage')!;
const frame = document.getElementById('screen') as HTMLIFrameElement;
const alarmBtn = document.getElementById('alarm')!;

interface DemoState {
  mode: string;
  alarm: boolean;
  theme: string;
}

let current: DemoState = { mode: '', alarm: false, theme: 'auto' };

function fit(): void {
  const full = document.fullscreenElement === wrap;
  const availW = full ? window.innerWidth : stage.parentElement!.clientWidth - parseFloat(getComputedStyle(wrap).paddingLeft) * 2;
  const availH = full ? window.innerHeight : Infinity;
  const scale = Math.min(availW / 1920, availH / 1080);
  stage.style.width = `${1920 * scale}px`;
  stage.style.height = `${1080 * scale}px`;
  frame.style.transform = `scale(${scale})`;
}

function send(patch: Partial<DemoState>): void {
  frame.contentWindow?.postMessage({ type: 'gazetka-demo', ...patch }, location.origin);
}

function render(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === current.mode));
  });
  document.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.theme === current.theme));
  });
  alarmBtn.setAttribute('aria-pressed', String(current.alarm));
}

window.addEventListener('message', (e: MessageEvent) => {
  if (e.origin !== location.origin || e.data?.type !== 'gazetka-demo-state') return;
  current = e.data as DemoState;
  render();
});

document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
  b.addEventListener('click', () => send({ mode: b.dataset.mode })),
);
document.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach((b) =>
  b.addEventListener('click', () => send({ theme: b.dataset.theme })),
);
alarmBtn.addEventListener('click', () => send({ alarm: !current.alarm }));
document.getElementById('fullscreen')!.addEventListener('click', () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void wrap.requestFullscreen?.();
});

new ResizeObserver(fit).observe(document.body);
document.addEventListener('fullscreenchange', fit);
fit();
