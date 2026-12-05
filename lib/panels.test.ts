import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from './config';
import {
  anagramTiles,
  bindShortWords,
  buildSlides,
  nextCountdown,
  scrambleWord,
  splitAnnouncement,
  splitWords,
  titleSize,
  upcomingBirthdays,
  upcomingEvents,
  whenText,
} from './panels';
import type { SchoolNewsItem } from './schoolNews';
import type { AppConfig } from './types';

const now = new Date(2026, 11, 2, 11, 3); // środa 2.12.2026

function cfg(patch: Partial<AppConfig> = {}): AppConfig {
  return {
    ...DEFAULT_CONFIG,
    announcements: [],
    events: [],
    holidays: [],
    daysOff: [],
    freePeriods: [],
    importantDates: {},
    facts: [],
    anagrams: [],
    birthdays: [],
    qrCodes: [],
    photos: [],
    wordOfDay: null,
    ...patch,
  };
}

const news = (id: number, imageOnly = false): SchoolNewsItem => ({
  id,
  date: '2026-11-24T10:00:00',
  title: `Wpis ${id}`,
  excerpt: imageOnly ? '' : 'Tekst.',
  link: `https://example.edu.pl/${id}`,
  imageOnly,
});

describe('whenText', () => {
  it('mówi po ludzku', () => {
    expect(whenText(0)).toBe('dziś');
    expect(whenText(1)).toBe('jutro');
    expect(whenText(2)).toBe('za 2 dni');
    expect(whenText(22)).toBe('za 22 dni');
  });
});

describe('upcomingEvents', () => {
  const c = cfg({
    events: [
      { name: 'Zebranie z rodzicami', date: '2026-12-17', time: '16:30' },
      { name: 'Andrzejki', date: '2026-11-26' },
    ],
    holidays: [{ date: '2027-01-06', name: 'Trzech Króli' }],
    freePeriods: [{ name: 'Przerwa świąteczna', from: '2026-12-23', to: '2027-01-01' }],
  });

  it('łączy wydarzenia, święta i okresy wolne, pomija minione, sortuje', () => {
    const rows = upcomingEvents(c, now);
    expect(rows.map((r) => r.title)).toEqual(['Zebranie z rodzicami', 'Przerwa świąteczna', 'Trzech Króli, wolne']);
    expect(rows[0]).toMatchObject({ date: '17.12', meta: '16:30', when: 'za 15 dni' });
    expect(rows[1].date).toBe('23.12–1.01');
  });

  it('trwający okres wolny ma "trwa"', () => {
    const rows = upcomingEvents(c, new Date(2026, 11, 28));
    expect(rows[0]).toMatchObject({ title: 'Przerwa świąteczna', when: 'trwa' });
  });
});

describe('nextCountdown', () => {
  it('wybiera najbliższy termin i podaje dwa kolejne', () => {
    const c = cfg({
      importantDates: { winterBreakStart: '2027-02-15', maturaStart: '2027-05-04', schoolYearEnd: '2027-06-25' },
      freePeriods: [{ name: 'Przerwa świąteczna', from: '2026-12-23', to: '2027-01-01' }],
    });
    expect(nextCountdown(c, now)).toEqual({
      days: 21,
      label: 'dni\ni przerwa świąteczna.',
      sub: 'Ferie zimowe za 75 dni · Matury za 153 dni',
    });
  });

  it('nie dubluje tej samej daty z dwóch źródeł', () => {
    const c = cfg({
      importantDates: { winterBreakStart: '2027-02-15' },
      freePeriods: [{ name: 'Ferie zimowe', from: '2027-02-15', to: '2027-02-28' }],
    });
    expect(nextCountdown(c, now)?.sub).toBe('');
  });

  it('1 dzień w liczbie pojedynczej, brak przyszłych -> null', () => {
    const c = cfg({ importantDates: { maturaStart: '2026-12-03' } });
    expect(nextCountdown(c, now)?.label).toBe('dzień do\nmatur.');
    expect(nextCountdown(cfg({ importantDates: { maturaStart: '2026-01-01' } }), now)).toBeNull();
  });
});

describe('upcomingBirthdays', () => {
  it('dziś, jutro i data; przełom roku', () => {
    const c = cfg({
      birthdays: [
        { name: 'Ola', date: '12-04' },
        { name: 'Kuba', date: '12-02' },
        { name: 'Ania', date: '12-03' },
        { name: 'Daleko', date: '12-20' },
      ],
    });
    expect(upcomingBirthdays(c, now)).toEqual([
      { name: 'Kuba', when: 'dziś' },
      { name: 'Ania', when: 'jutro' },
      { name: 'Ola', when: '4.12' },
    ]);
    const nye = cfg({ birthdays: [{ name: 'Sylwek', date: '01-01' }] });
    expect(upcomingBirthdays(nye, new Date(2026, 11, 31))).toEqual([{ name: 'Sylwek', when: 'jutro' }]);
  });
});

describe('splitAnnouncement / titleSize / splitWords', () => {
  it('pierwsza linia to tytuł', () => {
    expect(splitAnnouncement('Andrzejki.\nDyskoteka od 16:00.')).toEqual({ title: 'Andrzejki.', body: 'Dyskoteka od 16:00.' });
    expect(splitAnnouncement('Jedna linia')).toEqual({ title: 'Jedna linia', body: '' });
  });
  it('krótki tytuł duży, długi mniejszy', () => {
    expect(titleSize('Andrzejki.')).toBe(200);
    expect(titleSize('Dzień otwarty szkoły')).toBe(140);
    expect(titleSize('Bardzo długi tytuł ogłoszenia, który się nie zmieści')).toBe(100);
  });
  it('słowa i wymuszona nowa linia', () => {
    expect(splitWords('dni do\nferii zimowych.')).toEqual([
      { t: 'dni', br: false },
      { t: 'do', br: false },
      { t: 'ferii', br: true },
      { t: 'zimowych.', br: false },
    ]);
  });
  it('jednoliterowe słowa i liczby idą do wiersza razem z następnym słowem', () => {
    const NB = String.fromCharCode(0xa0);
    expect(bindShortWords('Zimowe wyjście w Gorce')).toBe(`Zimowe wyjście w${NB}Gorce`);
    expect(bindShortWords('A w domu i z psem')).toBe(`A${NB}w${NB}domu i${NB}z${NB}psem`);
    expect(bindShortWords('Górka ma 100 lat, ewakuacja o 11:20.')).toBe(`Górka ma 100${NB}lat, ewakuacja o${NB}11:20.`);
    expect(bindShortWords('Klasa 3a, nr 17')).toBe('Klasa 3a, nr 17');
    expect(splitWords('dni\ni przerwa świąteczna.').map((w) => w.t)).toEqual(['dni', `i${NB}przerwa`, 'świąteczna.']);
  });
});

describe('anagram', () => {
  it('rozsypanka to te same litery w innej kolejności, zawsze taka sama', () => {
    const s = scrambleWord('TISCHNER');
    expect([...s].sort().join('')).toBe([...'TISCHNER'].sort().join(''));
    expect(s.join('')).not.toBe('TISCHNER');
    expect(scrambleWord('TISCHNER')).toEqual(s);
  });
  it('na każdym etapie odkrywania płytki to dokładnie litery hasła', () => {
    for (const word of ['TISCHNER', 'TURBACZ', 'ANANAS']) {
      const s = scrambleWord(word);
      for (let n = 0; n <= word.length; n++) {
        const tiles = anagramTiles(word, s, n);
        expect([...tiles].sort().join('')).toBe([...word].sort().join(''));
        expect(tiles.slice(0, n).join('')).toBe(word.slice(0, n));
      }
    }
  });
});

describe('buildSlides', () => {
  const c = cfg({
    announcements: [
      { id: 'a', text: 'Andrzejki.\nDyskoteka od 16:00.' },
      { id: 'p', text: 'Ewakuacja', urgent: true },
    ],
    events: [{ name: 'Wigilie klasowe', date: '2026-12-22' }],
    importantDates: { winterBreakStart: '2027-02-15' },
    wordOfDay: { word: 'Eudajmonia', definition: 'Szczęście.' },
    facts: ['Górka ma 100 lat.'],
    anagrams: [{ answer: 'tischner', hint: 'Patron' }],
  });

  it('aktualności co drugi slajd, pilne ogłoszenia nie trafiają do rotacji', () => {
    const slides = buildSlides({ config: c, news: [news(1), news(2)], photos: [{ src: 'a.jpg' }], now });
    expect(slides.map((s) => s.kind)).toEqual([
      'news', 'ogloszenie', 'news', 'kalendarz', 'odliczanie', 'slowo', 'ciekawostka', 'okolica', 'anagram',
    ]);
    const ana = slides.find((s) => s.kind === 'anagram');
    expect(ana && ana.kind === 'anagram' && ana.answer).toBe('TISCHNER');
  });

  it('pomija wpisy-plakaty i trzyma limit', () => {
    const slides = buildSlides({ config: cfg(), news: [news(1), news(2, true), news(3), news(4), news(5), news(6)], photos: [], now, newsLimit: 3 });
    expect(slides.map((s) => s.key)).toEqual(['news-1', 'news-3', 'news-4']);
  });

  it('wyłączone kafle znikają', () => {
    const off = { ...c, tiles: { ...c.tiles, events: false, counters: false, wordOfDay: false, fact: false, photos: false, anagram: false } };
    expect(buildSlides({ config: off, news: [], photos: [{ src: 'a.jpg' }], now }).map((s) => s.kind)).toEqual(['ogloszenie']);
  });
});

describe('buildSlides: kolejność, ukryte wpisy, social media', () => {
  const base = cfg({
    announcements: [{ id: 'a', text: 'Andrzejki.\nDyskoteka o 16:00.', urgent: false }],
    wordOfDay: { word: 'Eudajmonia', definition: 'Szczęście.' },
    facts: [],
  });
  const kinds = (c: AppConfig, items: SchoolNewsItem[] = []) => buildSlides({ config: c, news: items, photos: [], now }).map((s) => s.kind);

  it('panele idą w kolejności z panelu admina', () => {
    const order = ['slowo', 'ogloszenie', ...base.panelOrder.filter((p) => p !== 'slowo' && p !== 'ogloszenie')];
    expect(kinds({ ...base, panelOrder: order as AppConfig['panelOrder'] })).toEqual(['slowo', 'ogloszenie']);
    expect(kinds(base)).toEqual(['ogloszenie', 'slowo']);
  });

  it('ukryty wpis i wyłączone aktualności wypadają', () => {
    const items = [news(1), news(2)];
    const keys = buildSlides({ config: { ...base, hiddenNews: [1] }, news: items, photos: [], now }).map((s) => s.key);
    expect(keys).toEqual(['news-2', 'ogl-a', 'slowo']);
    expect(kinds({ ...base, tiles: { ...base.tiles, news: false } }, items)).toEqual(['ogloszenie', 'slowo']);
    expect(kinds({ ...base, tiles: { ...base.tiles, announcements: false } })).toEqual(['slowo']);
  });

  it('Instagram tylko z nazwą konta; bez własnych zdjęć bierze zdjęcia z aktualności', () => {
    const withImg = { ...news(5), localImage: '/uploads/news/5.jpg' };
    expect(kinds({ ...base, instagram: { handle: '', caption: '', photos: [] } }, [withImg])).not.toContain('instagram');
    const slides = buildSlides({
      config: { ...base, instagram: { handle: 'gorka', caption: '', photos: [] } },
      news: [withImg],
      photos: [{ src: 'photos/a.jpg' }],
      now,
      resolve: (s) => `http://kiosk${s}`,
    });
    const ig = slides.find((s) => s.kind === 'instagram');
    expect(ig && ig.kind === 'instagram' && ig.photos.map((p) => p.src)).toEqual(['http://kiosk/uploads/news/5.jpg', 'photos/a.jpg']);
  });

  it('TikTok pokazuje najnowszy filmik z miniaturą z panelu', () => {
    const slides = buildSlides({
      config: { ...base, tiktok: { handle: 'gorka', videos: [{ url: 'https://www.tiktok.com/@gorka/video/1', title: 'Praga', thumbnail: '/uploads/tiktok/a.jpg' }, { url: 'https://www.tiktok.com/@gorka/video/0', title: 'Stary' }] } },
      news: [],
      photos: [],
      now,
      resolve: (s) => `http://kiosk${s}`,
    });
    const tt = slides.find((s) => s.kind === 'tiktok');
    expect(tt).toMatchObject({ kind: 'tiktok', title: 'Praga', handle: 'gorka', thumbnail: 'http://kiosk/uploads/tiktok/a.jpg' });
    expect(kinds({ ...base, tiktok: { handle: 'gorka', videos: [] } })).not.toContain('tiktok');
  });

  it('kalendarz niesie link do QR z configu', () => {
    const c = cfg({ events: [{ name: 'Wigilie klasowe', date: '2026-12-22' }], calendarUrl: 'https://example.edu.pl/kalendarz' });
    const k = buildSlides({ config: c, news: [], photos: [], now }).find((s) => s.kind === 'kalendarz');
    expect(k).toMatchObject({ qrUrl: 'https://example.edu.pl/kalendarz' });
  });
});
