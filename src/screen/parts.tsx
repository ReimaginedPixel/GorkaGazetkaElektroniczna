import QRCode from 'qrcode';
import { type CSSProperties, Fragment, useEffect, useState } from 'react';
import { splitWords } from '@lib/panels';

/** Nagłówek slajdu: kwadracik w kolorze panelu, nazwa, numer slajdu. */
export function Kicker({ label, page, color, accent }: { label: string; page: string; color: string; accent: string }) {
  return (
    <div
      className="gg-in-left"
      style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 26, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color }}
    >
      <span style={{ flex: 'none', width: 14, height: 14, background: accent }} />
      <span style={{ flex: 1 }}>{label}</span>
      <span>{page}</span>
    </div>
  );
}

/** Tytuł, w którym słowa wyjeżdżają po kolei spod maski. */
export function Words({ text, start = 0.45, step = 0.07, style }: { text: string; start?: number; step?: number; style?: CSSProperties }) {
  const words = splitWords(text);
  return (
    <div className="gg-words" style={style}>
      {words.map((w, i) => (
        <Fragment key={i}>
          {w.br && <span style={{ flexBasis: '100%', height: 0 }} />}
          <span className="gg-mask">
            <span className="gg-word" style={{ animationDelay: `${(start + i * step).toFixed(2)}s` }}>
              {w.t}
            </span>
          </span>
        </Fragment>
      ))}
    </div>
  );
}

/** Ile trwa wejście tytułu (żeby tekst pod nim pojawił się po nim). */
export function wordsDuration(text: string, start = 0.45, step = 0.07): number {
  return start + splitWords(text).length * step;
}

/**
 * Cyfry w komórkach o stałej szerokości: zegar nie drga przy zmianie cyfr,
 * a cyfry zostają w normalnym kształcie (cyfry tabelaryczne tego kroju
 * mają "1" ze stopką i szeroki dwukropek, co wygląda jak inny font).
 */
export function Digits({ text }: { text: string }) {
  return (
    <>
      {text.split('').map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} style={{ display: 'inline-block', width: '0.6em', textAlign: 'center' }}>
            {ch}
          </span>
        ) : ch === ':' ? (
          <span key={i} style={{ display: 'inline-block', margin: '0 0.02em', transform: 'translateY(-0.06em)' }}>
            :
          </span>
        ) : (
          <span key={i}>{ch}</span>
        ),
      )}
    </>
  );
}

/** Liczba, której cyfry kręcą się jak w liczniku, zanim staną. */
export function Odometer({ value, style }: { value: number; style?: CSSProperties }) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setGo(true), 60);
    return () => clearTimeout(id);
  }, []);
  return (
    <div style={{ display: 'flex', ...style }}>
      {String(value)
        .split('')
        .map((ch, i) => (
          <span className="gg-odo" key={i} style={{ width: '0.6em', textAlign: 'center' }}>
            <span
              className="gg-odo-col"
              style={{
                transform: `translateY(${go ? -(Number(ch) * 0.95) : 0}em)`,
                transition: `transform 2.4s cubic-bezier(.16,1,.3,1) ${(0.45 + i * 0.15).toFixed(2)}s`,
              }}
            >
              {'0123456789'.split('').map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ))}
    </div>
  );
}

/** Kod QR jako obrazek (data URL), w kolorach slajdu. */
export function useQr(url: string | undefined, dark = '#161614', light = '#EEEBE3'): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    QRCode.toDataURL(url, { margin: 1, width: 360, errorCorrectionLevel: 'M', color: { dark, light } })
      .then((d) => alive && setSrc(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url, dark, light]);
  return src;
}
