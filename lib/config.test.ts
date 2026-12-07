import { describe, expect, it } from 'vitest';
import { normalizeConfig, normHandle, normPanelOrder } from './config';
import { PANEL_IDS } from './types';

describe('normalizeConfig: nowe pola', () => {
  it('stary config bez nowych pól dostaje domyślne', () => {
    const c = normalizeConfig({ school: { name: 'X' } });
    expect(c.panelOrder).toEqual([...PANEL_IDS]);
    expect(c.hiddenNews).toEqual([]);
    expect(c.instagram).toEqual({ handle: '', caption: '', photos: [] });
    expect(c.tiktok).toEqual({ handle: '', videos: [] });
    expect(c.tiles.news && c.tiles.instagram && c.tiles.tiktok && c.tiles.announcements).toBe(true);
    expect(c.calendarUrl).toBe('');
  });

  it('kolejność paneli: bez obcych i powtórek, brakujące na końcu', () => {
    const o = normPanelOrder(['slowo', 'slowo', 'hack', 'news']);
    expect(o.slice(0, 2)).toEqual(['slowo', 'news']);
    expect(o).toHaveLength(PANEL_IDS.length);
    expect(new Set(o).size).toBe(PANEL_IDS.length);
  });

  it('nazwa konta z linku, z @ albo z dziwnymi znakami', () => {
    expect(normHandle('https://www.instagram.com/gorka_oficjalnie/')).toBe('gorka_oficjalnie');
    expect(normHandle('https://www.tiktok.com/@gorka.tt/video/123')).toBe('gorka.tt');
    expect(normHandle('@@gorka')).toBe('gorka');
    expect(normHandle('<script>')).toBe('script');
    expect(normHandle(5)).toBe('');
  });

  it('filmiki TikToka tylko z https, najwyżej 12; złe id ukrytych wpisów wypadają', () => {
    const c = normalizeConfig({
      tiktok: { videos: [{ url: 'javascript:alert(1)', title: 'x' }, { url: 'https://www.tiktok.com/@a/video/1' }] },
      hiddenNews: [1, '2', 3.5, 4],
      instagram: { photos: ['a', 'b', 'c', 'd', 'e'] },
      calendarUrl: 'javascript:alert(1)',
    });
    expect(c.tiktok.videos).toEqual([{ url: 'https://www.tiktok.com/@a/video/1', title: 'Filmik na TikToku', thumbnail: undefined, author: undefined, addedAt: undefined }]);
    expect(c.hiddenNews).toEqual([1, 4]);
    expect(c.instagram.photos).toHaveLength(4);
    expect(c.calendarUrl).toBe('');
  });
});
