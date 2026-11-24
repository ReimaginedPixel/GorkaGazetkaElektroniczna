import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildPostsUrl,
  decodeEntities,
  htmlToText,
  msUntilNextHour,
  parsePosts,
  pickImage,
  shortExcerpt,
  splitSentences,
} from './schoolNews';

// Prawdziwa (przycięta) odpowiedź z lo2rabka.nowotarski.edu.pl, 24.11.2026.
const fixture = JSON.parse(readFileSync(path.join(__dirname, '__fixtures__/wp-posts.json'), 'utf-8'));

describe('decodeEntities / htmlToText', () => {
  it('dekoduje encje liczbowe i nazwane', () => {
    expect(decodeEntities('3&#215;3 &amp; &hellip; &#8211; &#x201E;')).toBe('3×3 & … – „');
  });
  it('zostawia nieznane encje', () => {
    expect(decodeEntities('&foo;')).toBe('&foo;');
  });
  it('zdejmuje tagi i skleja białe znaki', () => {
    expect(htmlToText('<p>Ala <strong>ma</strong><br/>kota</p>\n<p>i psa</p>')).toBe('Ala ma kota i psa');
  });
});

describe('shortExcerpt', () => {
  it('nie tnie po liczebniku porządkowym ani po "r."', () => {
    const t = '10 października 2026 r. odbył się etap szkolny 56. Olimpiady Biologicznej. Do egzaminu przystąpiło 2066 uczestników z całej Polski i wielu innych miejsc.';
    expect(shortExcerpt(t, 120)).toBe('10 października 2026 r. odbył się etap szkolny 56. Olimpiady Biologicznej.');
  });
  it('bierze dwa zdania, jeśli się mieszczą', () => {
    expect(shortExcerpt('Było zimno. Było fajnie. Trzecie zdanie jest już za długie, żeby się zmieścić.', 30)).toBe('Było zimno. Było fajnie.');
  });
  it('ucina za długie zdanie na granicy słowa', () => {
    const out = shortExcerpt('a'.repeat(5) + ' ' + 'bardzo długie słowo '.repeat(20), 60);
    expect(out.length).toBeLessThanOrEqual(60);
    expect(out.endsWith('…')).toBe(true);
  });
  it('usuwa końcówkę [&hellip;] z WordPressa', () => {
    expect(shortExcerpt('Krótki tekst […]')).toBe('Krótki tekst');
  });
  it('kończy zdanie po "3×3." i odrzuca urwany fragment przed […]', () => {
    const t = 'Na hali „Gorce” rozegrano turniej koszykówki 3×3. Nasi zawodnicy wygrali dwa […]';
    expect(shortExcerpt(t)).toBe('Na hali „Gorce” rozegrano turniej koszykówki 3×3.');
  });
  it('nie dzieli po skrótach i inicjałach', () => {
    expect(splitSentences('Przypomnieliśmy słowa patrona – ks. prof. Józefa Tischnera. Było pięknie.')).toEqual([
      'Przypomnieliśmy słowa patrona – ks. prof. Józefa Tischnera.',
      'Było pięknie.',
    ]);
    expect(splitSentences('Szkoła im. J. Tischnera. Koniec.')).toEqual(['Szkoła im. J. Tischnera.', 'Koniec.']);
  });
  it('rok na końcu zdania też kończy zdanie', () => {
    expect(splitSentences('Turniej odbył się w 2026. Wygraliśmy.')).toEqual(['Turniej odbył się w 2026.', 'Wygraliśmy.']);
  });
  it('pusty tekst -> pusty lead', () => {
    expect(shortExcerpt('   ')).toBe('');
  });
});

describe('parsePosts (prawdziwe dane ze strony szkoły)', () => {
  const items = parsePosts(fixture);

  it('parsuje wszystkie wpisy, najnowszy pierwszy', () => {
    expect(items.map((i) => i.id)).toEqual([22074, 22048, 22037, 21841]);
  });
  it('dekoduje tytuły', () => {
    expect(items.find((i) => i.id === 22037)?.title).toBe('III miejsce naszych koszykarzy 3×3 w zawodach powiatowych!');
  });
  it('robi krótki lead bez urwanego "56."', () => {
    const olimpiada = items.find((i) => i.id === 22074)!;
    expect(olimpiada.excerpt.startsWith('10 października 2026 r. odbył się etap szkolny 56. Olimpiady Biologicznej.')).toBe(true);
    expect(olimpiada.excerpt.length).toBeLessThanOrEqual(180);
  });
  it('oznacza wpis-plakat bez tekstu jako imageOnly', () => {
    const zebranie = items.find((i) => i.id === 22048)!;
    expect(zebranie.imageOnly).toBe(true);
    expect(zebranie.imageUrl).toMatch(/^https:\/\/lo2rabka\.nowotarski\.edu\.pl\/wp-content\/uploads\//);
  });
  it('wpis bez zdjęcia nie ma imageUrl', () => {
    expect(items.find((i) => i.id === 21841)?.imageUrl).toBeUndefined();
  });
  it('wybiera zdjęcie >= 1280 px albo największe', () => {
    // Olimpiada: large 1024 < 1280, full 2560 -> full.
    expect(items.find((i) => i.id === 22074)?.imageUrl).toMatch(/Zuzanna-Morawska-scaled\.jpg$/);
  });
  it('ignoruje śmieci', () => {
    expect(parsePosts(null)).toEqual([]);
    expect(parsePosts([{ id: 'x' }, 5, null])).toEqual([]);
  });
});

describe('pickImage', () => {
  it('bierze najmniejszy wystarczający rozmiar', () => {
    const media = {
      source_url: 'full.jpg',
      media_details: { width: 4000, sizes: { large: { source_url: 'l.jpg', width: 1024 }, x2048: { source_url: 'x.jpg', width: 2048 }, x1536: { source_url: 'm.jpg', width: 1536 } } },
    };
    expect(pickImage(media)).toBe('m.jpg');
  });
  it('brak danych -> undefined', () => {
    expect(pickImage(undefined)).toBeUndefined();
  });
});

describe('buildPostsUrl', () => {
  it('składa URL do REST API z osadzonym zdjęciem', () => {
    const u = new URL(buildPostsUrl('https://example.edu.pl/', 5));
    expect(u.pathname).toBe('/wp-json/wp/v2/posts');
    expect(u.searchParams.get('per_page')).toBe('5');
    expect(u.searchParams.get('_embed')).toBe('wp:featuredmedia');
  });
});

describe('msUntilNextHour', () => {
  it('dziś, jeśli godzina jeszcze nie minęła', () => {
    expect(msUntilNextHour(new Date(2026, 10, 24, 5, 30), 6)).toBe(30 * 60 * 1000);
  });
  it('jutro, jeśli już po', () => {
    expect(msUntilNextHour(new Date(2026, 10, 24, 6, 0), 6)).toBe(24 * 60 * 60 * 1000);
  });
});
