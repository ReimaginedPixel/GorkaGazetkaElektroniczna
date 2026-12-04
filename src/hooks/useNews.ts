import { useEffect, useState } from 'react';
import type { SchoolNewsItem } from '@lib/schoolNews';

/**
 * Aktualności ze strony szkoły. W aplikacji pobiera je proces main
 * (codziennie o 6:00 + przy starcie, z cache offline), tu tylko słuchamy.
 */
export function useNews(): SchoolNewsItem[] {
  const [items, setItems] = useState<SchoolNewsItem[]>([]);
  useEffect(() => {
    const api = window.gazetka;
    if (!api?.getNews) return;
    let alive = true;
    api
      .getNews()
      .then((s) => {
        if (alive && s) setItems(s.items);
      })
      .catch(() => {});
    const off = api.onNewsUpdate?.((s) => setItems(s.items));
    return () => {
      alive = false;
      off?.();
    };
  }, []);
  return items;
}
