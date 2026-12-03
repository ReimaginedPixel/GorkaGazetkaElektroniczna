import { useEffect, useState } from 'react';
import { clockNow, onClockChange } from '../util/clock';

/**
 * Zwraca bieżący czas, odświeżany co `intervalMs`.
 * Domyślnie co 1s (zegar/timer). Stan jest liczony z czasu lokalnego —
 * nie wymaga ręcznego odświeżania.
 */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState<Date>(() => clockNow());
  useEffect(() => {
    const id = setInterval(() => setNow(clockNow()), intervalMs);
    const off = onClockChange(() => setNow(clockNow()));
    return () => {
      clearInterval(id);
      off();
    };
  }, [intervalMs]);
  return now;
}
