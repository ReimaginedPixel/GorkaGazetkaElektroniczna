import { useEffect, useState } from 'react';
import { bindShortWords, splitAnnouncement } from '@lib/panels';
import type { Announcement } from '@lib/types';
import { Digits } from './parts';

/**
 * Pilne ogłoszenie przejmuje cały ekran: czerwień z przesuwającymi się
 * pasami. Kilka pilnych naraz zmienia się co 7 s.
 */
export function AlarmOverlay({ alarms, now }: { alarms: Announcement[]; now: Date }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (alarms.length <= 1) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % alarms.length), 7000);
    return () => clearInterval(id);
  }, [alarms.length]);

  const current = alarms[index % alarms.length];
  if (!current) return null;
  const { title, body } = splitAnnouncement(current.text);
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return (
    <div className="gg-on" role="alert" style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#C8361D', color: '#FFF6EE', zIndex: 20 }}>
      <div className="gg-tex gg-pasy" style={{ opacity: 0.45 }} />
      <div key={current.id} style={{ position: 'absolute', left: 96, top: 96, right: 96 }}>
        <div className="gg-blink" style={{ display: 'inline-block', fontSize: 36, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', background: '#FFF6EE', color: '#A82A15', padding: '8px 18px' }}>
          Pilne
        </div>
        <div className="gg-slam" style={{ fontSize: title.length > 40 ? 120 : 170, fontWeight: 900, lineHeight: 0.98, letterSpacing: '-0.03em', marginTop: 36, transformOrigin: 'left center' }}>
          {bindShortWords(title)}
        </div>
        {body && (
          <p className="gg-up" style={{ margin: '56px 0 0', fontSize: 56, fontWeight: 600, lineHeight: 1.25, maxWidth: 1300, animationDelay: '0.5s' }}>
            {bindShortWords(body)}
          </p>
        )}
      </div>
      <div style={{ position: 'absolute', left: 96, bottom: 64, fontSize: 40, fontWeight: 700 }}>
        <Digits text={clock} />
        {alarms.length > 1 && <span style={{ marginLeft: 32, opacity: 0.8 }}>{`${(index % alarms.length) + 1} / ${alarms.length}`}</span>}
      </div>
    </div>
  );
}
