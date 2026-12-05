// Panele ekranu. Każdy to jeden komunikat na cały slajd (1920×920 nad paskiem).
// Ruch: klasy z styles/motion.css (gg-*), uruchamiane przy wejściu slajdu.

import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import type { BirthdayRow, CalendarRow, Countdown, PhotoInput, SlideSpec } from '@lib/panels';
import { anagramTiles, bindShortWords, profileUrl, scrambleWord, titleSize } from '@lib/panels';
import type { SchoolNewsItem } from '@lib/schoolNews';
import gorce1 from '../assets/patterns/gorce-1.svg';
import gorce2 from '../assets/patterns/gorce-2.svg';
import gorce3 from '../assets/patterns/gorce-3.svg';
import gorce4 from '../assets/patterns/gorce-4.svg';
import rozeta from '../assets/patterns/rozeta.svg';
import warstwice from '../assets/patterns/warstwice.svg';
import { resolveAsset } from '../feed/assets';
import { Kicker, Odometer, Words, useQr, wordsDuration } from './parts';
import { PANEL_THEME } from './theme';

interface PanelProps {
  page: string;
  perSeconds: number;
  adminBase: string;
}

const FILL = { position: 'absolute', inset: 0 } as const;
const CONTENT = { position: 'absolute', left: 96, top: 96, right: 96 } as const;
const COLUMN = { position: 'absolute', left: 96, top: 96, bottom: 64, display: 'flex', flexDirection: 'column' } as const;

const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];

function newsDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}` : '';
}

function Rosette({ style, spin = 'gg-spin', delay = 0.2, opacity, invert = false }: { style: CSSProperties; spin?: string; delay?: number; opacity: number; invert?: boolean }) {
  return (
    <div className="gg-screw" style={{ position: 'absolute', animationDelay: `${delay}s`, ...style }}>
      <img className={spin} src={rozeta} alt="" aria-hidden style={{ width: '100%', height: '100%', display: 'block', opacity, filter: invert ? 'invert(1)' : undefined }} />
    </div>
  );
}

function Photo({ src, alt }: { src: string; alt: string }) {
  return <img className="gg-kb" src={src} alt={alt} style={{ ...FILL, width: '100%', height: '100%', objectFit: 'cover' }} />;
}

// Podpis autora zdjęcia ma własne ciemne tło, bo zdjęcie może być jasne (śnieg, niebo).
function Credit({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <div className="gg-fade" style={{ position: 'absolute', right: 96, bottom: 32, fontSize: 20, color: '#EEEBE3', background: 'rgba(22,22,20,0.72)', padding: '6px 12px' }}>
      {text}
    </div>
  );
}

// ── aktualność ze strony szkoły ──
function NewsPanel({ item, page, adminBase }: PanelProps & { item: SchoolNewsItem }) {
  const t = PANEL_THEME.news;
  const img = item.localImage ? resolveAsset(item.localImage, adminBase) : item.imageUrl;
  const qr = useQr(item.link, '#161614', '#EEEBE3');
  const size = item.title.length <= 30 ? 92 : item.title.length <= 64 ? 72 : 60;
  const exDelay = wordsDuration(item.title, 0.45, 0.06) + 0.3;
  return (
    <>
      <div className="gg-reveal" style={{ position: 'absolute', left: 880, top: 0, right: 0, bottom: 0, overflow: 'hidden', background: '#22211E' }}>
        {img ? <Photo src={img} alt={item.title} /> : <Rosette style={{ left: 120, top: 40, width: 840, height: 840 }} opacity={0.12} invert />}
        <Credit text={item.credit} />
      </div>
      <div className="gg-drawy" style={{ position: 'absolute', left: 872, top: 0, bottom: 0, width: 8, background: t.accent }} />
      <div style={{ ...COLUMN, width: 712 }}>
        <Kicker label={`Aktualności · ${newsDate(item.date)}`} page={page} color={t.muted} accent={t.accent} />
        <Words text={item.title} step={0.06} style={{ fontSize: size, fontWeight: 800, lineHeight: 1.04, letterSpacing: '-0.02em', marginTop: 28 }} />
        {item.excerpt && (
          <p className="gg-up" style={{ margin: '32px 0 0', fontSize: 34, fontWeight: 500, lineHeight: 1.35, color: '#CFCBC0', animationDelay: `${exDelay.toFixed(2)}s` }}>
            {bindShortWords(item.excerpt)}
          </p>
        )}
        {qr && (
          <div className="gg-pop" style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 28, transformOrigin: 'left center', animationDelay: `${(exDelay + 0.35).toFixed(2)}s` }}>
            <img src={qr} alt="Kod QR do artykułu" style={{ width: 150, height: 150, display: 'block' }} />
            <div style={{ fontSize: 26, fontWeight: 500, lineHeight: 1.35, color: t.muted }}>
              Cały artykuł
              <br />
              na stronie szkoły
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// ── ogłoszenie z panelu admina ──
function OgloszeniePanel({ title, body, page }: PanelProps & { title: string; body: string }) {
  const t = PANEL_THEME.ogloszenie;
  return (
    <>
      <Rosette style={{ right: -300, top: -170, width: 1260, height: 1260 }} opacity={0.17} />
      <Rosette style={{ left: -150, bottom: -230, width: 500, height: 500 }} spin="gg-spin-rev" delay={0.6} opacity={0.12} />
      <div style={CONTENT}>
        <Kicker label="Ogłoszenie" page={page} color={t.muted} accent={t.accent} />
        <Words text={title} step={0.09} style={{ fontSize: titleSize(title), fontWeight: 900, lineHeight: 0.98, letterSpacing: '-0.035em', marginTop: 32, maxWidth: 1500 }} />
        {body && (
          <p className="gg-up" style={{ margin: '56px 0 0', fontSize: 50, fontWeight: 500, lineHeight: 1.3, maxWidth: 1150, animationDelay: `${(wordsDuration(title, 0.45, 0.09) + 0.35).toFixed(2)}s` }}>
            {bindShortWords(body)}
          </p>
        )}
      </div>
    </>
  );
}

// ── najbliższe terminy ──
function KalendarzPanel({ rows, qrUrl, page }: PanelProps & { rows: CalendarRow[]; qrUrl: string }) {
  const t = PANEL_THEME.kalendarz;
  const qr = useQr(qrUrl || undefined, t.ink, t.bg);
  return (
    <>
      <img className="gg-drift" src={warstwice} alt="" aria-hidden style={{ position: 'absolute', left: -200, top: -260, width: 2400, height: 1500 }} />
      <div style={CONTENT}>
        <Kicker label="Kalendarz szkolny" page={page} color={t.muted} accent={t.accent} />
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 48, marginTop: 20 }}>
          <Words text="Co nas czeka." step={0.08} style={{ fontSize: 120, fontWeight: 900, lineHeight: 1, letterSpacing: '-0.03em' }} />
          {qrUrl && qr && (
            <div className="gg-pop" style={{ display: 'flex', alignItems: 'center', gap: 20, flex: 'none', transformOrigin: 'right center' }}>
              <div style={{ fontSize: 24, fontWeight: 500, lineHeight: 1.35, color: t.muted, textAlign: 'right' }}>
                Pełny kalendarz
                <br />
                roku szkolnego
              </div>
              <img src={qr} alt="Kod QR do kalendarza roku szkolnego" style={{ width: 120, height: 120, display: 'block' }} />
            </div>
          )}
        </div>
        <div className="gg-draw" style={{ height: 3, background: t.ink, marginTop: 40 }} />
        {rows.map((r, i) => (
          <div className="gg-row" key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 48, padding: '20px 0', borderBottom: '1.5px solid #D3CAB8', animationDelay: `${(0.8 + i * 0.09).toFixed(2)}s` }}>
            <div style={{ width: 300, flex: 'none', fontSize: 44, fontWeight: 800, whiteSpace: 'nowrap' }}>{r.date}</div>
            <div style={{ flex: 1, fontSize: 44, fontWeight: 600, minWidth: 0 }}>
              {bindShortWords(r.title)} {r.meta && <span style={{ fontWeight: 500, color: t.muted }}>{r.meta}</span>}
            </div>
            <div style={{ fontSize: 34, fontWeight: 700, color: r.inDays <= 2 ? t.accent : t.muted }}>{r.when}</div>
          </div>
        ))}
      </div>
    </>
  );
}

// ── Instagram szkoły: 4 zdjęcia wskakują po kolei, QR do profilu ──
function InstagramPanel({ handle, caption, photos, page }: PanelProps & { handle: string; caption: string; photos: PhotoInput[] }) {
  const t = PANEL_THEME.instagram;
  const qr = useQr(profileUrl('instagram', handle), t.bg, t.ink);
  const name = `@${handle}`;
  return (
    <>
      <Rosette style={{ left: -300, bottom: -520, width: 1000, height: 1000 }} opacity={0.1} invert />
      <div style={{ ...COLUMN, width: 860 }}>
        <Kicker label="Instagram" page={page} color={t.muted} accent={t.accent} />
        <Words text={name} step={0.07} style={{ fontSize: name.length <= 18 ? 100 : 76, fontWeight: 800, lineHeight: 1.02, letterSpacing: '-0.03em', marginTop: 28, wordBreak: 'break-all' }} />
        <p className="gg-up" style={{ margin: '36px 0 0', fontSize: 44, fontWeight: 500, lineHeight: 1.3, color: t.muted, maxWidth: 760, animationDelay: '0.8s' }}>
          {bindShortWords(caption || 'Zdjęcia z wycieczek, zawodów i akademii. Obserwuj, żeby nic cię nie ominęło.')}
        </p>
        {qr && (
          <div className="gg-pop" style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 28, transformOrigin: 'left center', animationDelay: '1.4s' }}>
            <img src={qr} alt="Kod QR do profilu na Instagramie" style={{ width: 170, height: 170, display: 'block' }} />
            <div style={{ fontSize: 28, fontWeight: 500, lineHeight: 1.35, color: t.muted }}>
              Zeskanuj aparatem
              <br />w telefonie
            </div>
          </div>
        )}
      </div>
      <div style={{ position: 'absolute', left: 1080, top: 88, width: 744, height: 744, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridTemplateRows: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
        {photos.slice(0, 4).map((p, i) => (
          <div className="gg-pop" key={i} style={{ overflow: 'hidden', background: '#3A2A3F', animationDelay: `${(0.55 + i * 0.15).toFixed(2)}s` }}>
            <img src={p.src} alt={p.caption ?? ''} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </div>
        ))}
      </div>
    </>
  );
}

// ── TikTok: pionowy filmik (miniatura) wskakuje z dołu na rozmytym tle ──
function TiktokPanel({ handle, url, title, thumbnail, page, perSeconds }: PanelProps & { handle: string; url: string; title: string; thumbnail?: string }) {
  const t = PANEL_THEME.tiktok;
  const qr = useQr(url, t.bg, t.ink);
  const head = title.length > 70 ? `${title.slice(0, 68).replace(/\s+\S*$/, '')}…` : title;
  return (
    <>
      {thumbnail && <img className="gg-kb" src={thumbnail} alt="" aria-hidden style={{ position: 'absolute', left: '-10%', top: '-10%', width: '120%', height: '120%', objectFit: 'cover', filter: 'blur(48px) brightness(0.42)' }} />}
      <div style={{ ...COLUMN, width: 980 }}>
        <Kicker label={handle ? 'Górka na TikToku' : 'TikTok'} page={page} color={t.muted} accent={t.accent} />
        <Words text={head} start={0.6} step={0.08} style={{ fontSize: titleSize(head, [104, 88, 68]), fontWeight: 800, lineHeight: 1.02, letterSpacing: '-0.03em', marginTop: 28 }} />
        {qr && (
          <div className="gg-pop" style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 28, transformOrigin: 'left center', animationDelay: '1.4s' }}>
            <img src={qr} alt="Kod QR do filmiku" style={{ width: 170, height: 170, display: 'block' }} />
            <div style={{ fontSize: 28, fontWeight: 500, lineHeight: 1.35, color: t.muted }}>
              Cały filmik
              <br />
              {handle ? `na @${handle}` : 'na TikToku'}
            </div>
          </div>
        )}
      </div>
      <div className="gg-phone" style={{ position: 'absolute', left: 1236, top: 64, width: 445, height: 792, overflow: 'hidden', background: '#000', borderRadius: 22 }}>
        {thumbnail ? (
          <img className="gg-kb" src={thumbnail} alt={title} style={{ ...FILL, width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <div style={{ ...FILL, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 800, color: t.accent }}>TikTok</div>
        )}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, background: 'rgba(255,255,255,0.3)' }}>
          <div className="gg-progress" style={{ height: '100%', background: '#FFFFFF', animationDuration: `${perSeconds}s` }} />
        </div>
      </div>
    </>
  );
}

// ── odliczanie: Gorce nocą, pada śnieg, cyfry kręcą się jak licznik ──
function OdliczaniePanel({ countdown, page }: PanelProps & { countdown: Countdown }) {
  const t = PANEL_THEME.odliczanie;
  const ridge = { position: 'absolute', left: 0, bottom: -60, width: 1920, height: 380 } as const;
  return (
    <>
      <div className="gg-sway" style={FILL}>
        <div className="gg-snow gg-snow-far" />
      </div>
      {[gorce1, gorce2, gorce3].map((src, i) => (
        <img key={src} className="gg-rise" src={src} alt="" aria-hidden style={{ ...ridge, animationDelay: `${0.15 + i * 0.15}s` }} />
      ))}
      <img className="gg-rise" src={gorce4} alt="Gorce nocą, świerki na grzbiecie" style={{ ...ridge, animationDelay: '0.6s' }} />
      <div className="gg-sway" style={{ ...FILL, animationDelay: '-4s' }}>
        <div className="gg-snow gg-snow-near" />
      </div>
      <div style={CONTENT}>
        <Kicker label="Odliczamy" page={page} color={t.muted} accent={t.accent} />
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 44, marginTop: 16 }}>
          <Odometer value={countdown.days} style={{ fontSize: 400, fontWeight: 900, lineHeight: 0.95, letterSpacing: '-0.05em', color: t.accent }} />
          <Words text={countdown.label} start={0.7} step={0.08} style={{ fontSize: 96, fontWeight: 800, lineHeight: 1.02, letterSpacing: '-0.02em', paddingBottom: 34 }} />
        </div>
        {countdown.sub && (
          <p className="gg-up" style={{ margin: '24px 0 0', fontSize: 40, fontWeight: 500, color: t.muted, animationDelay: '1.5s' }}>
            {bindShortWords(countdown.sub)}
          </p>
        )}
      </div>
    </>
  );
}

// ── słowo dnia: czerwień i haft krzyżykowy ──
function SlowoPanel({ word, definition, page }: PanelProps & { word: string; definition: string }) {
  const t = PANEL_THEME.slowo;
  const size = word.length <= 10 ? 220 : word.length <= 14 ? 170 : 130;
  return (
    <>
      <div className="gg-tex gg-haft" style={{ opacity: 0.6 }} />
      <div style={CONTENT}>
        <Kicker label="Słowo dnia" page={page} color={t.muted} accent={t.accent} />
        <div style={{ fontSize: size, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.04em', marginTop: 24, whiteSpace: 'nowrap' }}>
          {word.split('').map((ch, i) => (
            <span className="gg-letter" key={i} style={{ animationDelay: `${(0.45 + i * 0.055).toFixed(2)}s` }}>
              {ch === ' ' ? ' ' : ch}
            </span>
          ))}
        </div>
        <p className="gg-up" style={{ margin: '48px 0 0', fontSize: 50, fontWeight: 500, lineHeight: 1.3, maxWidth: 1100, animationDelay: '1.2s' }}>
          {bindShortWords(definition)}
        </p>
      </div>
    </>
  );
}

// ── ciekawostka na zdjęciu ──
function CiekawostkaPanel({ fact, photo, page }: PanelProps & { fact: string; photo: PhotoInput | null }) {
  const t = PANEL_THEME.ciekawostka;
  const size = fact.length <= 40 ? 120 : fact.length <= 80 ? 92 : 72;
  return (
    <>
      {photo ? <Photo src={photo.src} alt={photo.caption ?? ''} /> : <Rosette style={{ right: -200, top: -120, width: 1100, height: 1100 }} opacity={0.1} invert />}
      <div style={{ ...FILL, background: 'rgba(22, 22, 20, 0.58)' }} />
      <div style={CONTENT}>
        <Kicker label="Czy wiesz, że" page={page} color={t.muted} accent={t.accent} />
        <Words text={fact} step={0.05} style={{ fontSize: size, fontWeight: 800, lineHeight: 1.04, letterSpacing: '-0.025em', marginTop: 24, maxWidth: 1500 }} />
      </div>
      <Credit text={photo ? [photo.caption, photo.credit].filter(Boolean).join(' · ') : undefined} />
    </>
  );
}

// ── zdjęcie z okolicy / z życia szkoły ──
function OkolicaPanel({ photo, page }: PanelProps & { photo: PhotoInput }) {
  const t = PANEL_THEME.okolica;
  const caption = photo.caption ?? '';
  return (
    <>
      <Photo src={photo.src} alt={caption} />
      {/* przyciemnienie góry, żeby tytuł był czytelny na każdym zdjęciu */}
      <div style={{ ...FILL, background: 'linear-gradient(180deg, rgba(22,22,20,0.78) 0%, rgba(22,22,20,0.5) 32%, rgba(22,22,20,0.12) 58%, rgba(22,22,20,0) 75%)' }} />
      <div style={CONTENT}>
        <Kicker label={caption ? 'Z okolicy' : 'Z życia szkoły'} page={page} color="#EEEBE3" accent={t.accent} />
        {caption && <Words text={caption} step={0.08} style={{ fontSize: caption.length <= 22 ? 130 : 96, fontWeight: 800, lineHeight: 1.02, letterSpacing: '-0.03em', marginTop: 20, maxWidth: 1500 }} />}
      </div>
      <Credit text={photo.credit} />
    </>
  );
}

// ── anagram: płytki spadają, potem obracają się na właściwe litery ──
function AnagramPanel({ answer, hint, page, perSeconds }: PanelProps & { answer: string; hint: string }) {
  const t = PANEL_THEME.anagram;
  const word = answer.split('');
  const shuffled = useMemo(() => scrambleWord(answer), [answer]);
  const [revealed, setRevealed] = useState(0);
  const tiles = anagramTiles(answer, shuffled, revealed);
  useEffect(() => {
    const step = Math.max(450, ((perSeconds - 2.5) * 1000) / Math.max(1, word.length));
    let n = 0;
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      n += 1;
      setRevealed(n);
      if (n < word.length) id = setTimeout(tick, step);
    };
    id = setTimeout(tick, 1400);
    return () => clearTimeout(id);
  }, [answer, perSeconds, word.length]);
  const gap = 10;
  const tile = Math.min(188, Math.floor((1728 - gap * (word.length - 1)) / word.length));
  return (
    <>
      <div className="gg-tex gg-kratka" />
      <div style={CONTENT}>
        <Kicker label="Rozszyfruj" page={page} color={t.muted} accent={t.accent} />
        <div style={{ display: 'flex', gap, marginTop: 64 }}>
          {word.map((_, i) => {
            const done = i < revealed;
            const c = tiles[i];
            // płytka, z której zabrano odkrytą literę, też się obraca (nowy key = animacja od nowa)
            const moved = !done && c !== shuffled[i];
            return (
              <div
                className="gg-tile"
                key={i}
                style={{ width: tile, textAlign: 'center', fontSize: Math.round(tile * 1.22), fontWeight: 900, lineHeight: 1, paddingBottom: 12, borderBottom: `8px solid ${done ? t.accent : 'rgba(238,235,227,0.2)'}`, background: 'rgba(31,61,43,0.85)', transition: 'border-color .6s ease', animationDelay: `${(0.35 + i * 0.07).toFixed(2)}s` }}
              >
                <span key={`${done ? 'ok' : 'x'}-${c}`} className={done || moved ? 'gg-flip' : undefined} style={{ display: 'inline-block', color: done ? t.ink : 'rgba(238,235,227,0.34)', transition: 'color .6s ease' }}>
                  {c}
                </span>
              </div>
            );
          })}
        </div>
        {hint && (
          <p className="gg-up" style={{ margin: '56px 0 0', fontSize: 46, fontWeight: 500, color: t.muted, animationDelay: '1.1s' }}>
            Podpowiedź: {bindShortWords(hint.charAt(0).toLowerCase() + hint.slice(1))}
            {/[.!?]$/.test(hint) ? '' : '.'}
          </p>
        )}
      </div>
    </>
  );
}

// ── urodziny ──
function UrodzinyPanel({ people, page }: PanelProps & { people: BirthdayRow[] }) {
  const t = PANEL_THEME.urodziny;
  return (
    <>
      <Rosette style={{ right: -260, top: -200, width: 1100, height: 1100 }} opacity={0.12} />
      <div style={{ ...COLUMN, right: 96 }}>
        <Kicker label="Urodziny" page={page} color={t.muted} accent={t.accent} />
        <Words text="Sto lat!" step={0.12} style={{ fontSize: 230, fontWeight: 900, lineHeight: 0.92, letterSpacing: '-0.04em', marginTop: 40 }} />
        <div style={{ marginTop: 'auto', display: 'flex', gap: 22, flexWrap: 'wrap' }}>
          {people.map((p, i) => (
            <div className="gg-pop" key={i} style={{ background: i === 0 ? t.ink : '#FFF6F8', color: i === 0 ? '#F2B8C6' : t.ink, padding: '22px 34px', fontSize: 44, fontWeight: 800, animationDelay: `${(0.9 + i * 0.12).toFixed(2)}s` }}>
              {p.name} <span style={{ opacity: 0.7, fontWeight: 600 }}>· {p.when}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

// ── kod QR z panelu admina ──
function QrPanel({ label, url, page }: PanelProps & { label: string; url: string }) {
  const t = PANEL_THEME.qr;
  const qr = useQr(url, '#2A1B2E', '#F6EEF2');
  return (
    <>
      <Rosette style={{ left: -300, bottom: -520, width: 1000, height: 1000 }} opacity={0.1} invert />
      <div style={{ ...COLUMN, width: 980 }}>
        <Kicker label="Zeskanuj telefonem" page={page} color={t.muted} accent={t.accent} />
        <Words text={label} step={0.08} style={{ fontSize: titleSize(label, [150, 112, 84]), fontWeight: 800, lineHeight: 1.02, letterSpacing: '-0.03em', marginTop: 28 }} />
        <p className="gg-up" style={{ margin: 'auto 0 0', fontSize: 30, fontWeight: 500, color: t.muted, wordBreak: 'break-all' }}>
          {url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
        </p>
      </div>
      {qr && <img className="gg-pop" src={qr} alt={`Kod QR: ${label}`} style={{ position: 'absolute', right: 120, top: 150, width: 560, height: 560, animationDelay: '0.7s' }} />}
    </>
  );
}

/** Treść slajdu (bez ramki: tła, przejścia i paska czasu pilnuje PosterStage). */
export function PanelContent({ spec, ...p }: PanelProps & { spec: SlideSpec }) {
  switch (spec.kind) {
    case 'news':
      return <NewsPanel {...p} item={spec.item} />;
    case 'ogloszenie':
      return <OgloszeniePanel {...p} title={spec.title} body={spec.body} />;
    case 'kalendarz':
      return <KalendarzPanel {...p} rows={spec.rows} qrUrl={spec.qrUrl} />;
    case 'instagram':
      return <InstagramPanel {...p} handle={spec.handle} caption={spec.caption} photos={spec.photos} />;
    case 'tiktok':
      return <TiktokPanel {...p} handle={spec.handle} url={spec.url} title={spec.title} thumbnail={spec.thumbnail} />;
    case 'odliczanie':
      return <OdliczaniePanel {...p} countdown={spec.countdown} />;
    case 'slowo':
      return <SlowoPanel {...p} word={spec.word} definition={spec.definition} />;
    case 'ciekawostka':
      return <CiekawostkaPanel {...p} fact={spec.fact} photo={spec.photo} />;
    case 'okolica':
      return <OkolicaPanel {...p} photo={spec.photo} />;
    case 'anagram':
      return <AnagramPanel {...p} answer={spec.answer} hint={spec.hint} />;
    case 'urodziny':
      return <UrodzinyPanel {...p} people={spec.people} />;
    case 'qr':
      return <QrPanel {...p} label={spec.label} url={spec.url} />;
    default:
      return null;
  }
}

/** Adres zdjęcia slajdu (do wczytania z wyprzedzeniem). */
export function slideImage(spec: SlideSpec | undefined, adminBase: string): string | undefined {
  if (!spec) return undefined;
  if (spec.kind === 'news') return spec.item.localImage ? resolveAsset(spec.item.localImage, adminBase) : spec.item.imageUrl;
  if (spec.kind === 'okolica') return spec.photo.src;
  if (spec.kind === 'ciekawostka') return spec.photo?.src;
  if (spec.kind === 'tiktok') return spec.thumbnail;
  if (spec.kind === 'instagram') return spec.photos[0]?.src;
  return undefined;
}
