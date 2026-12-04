/**
 * Zegar aplikacji. W kiosku to zwykły czas systemowy (przesunięcie 0).
 * Podgląd w przeglądarce (GitHub Pages) może przesunąć zegar, żeby pokazać
 * lekcję, przerwę albo weekend o dowolnej porze dnia.
 *
 * Zasada dla całego src/: "teraz" bierz wyłącznie z clockNow() albo z hooka
 * useNow(), nigdy z new Date() ani Date.now(). Inaczej taki komponent nie
 * przesunie się razem z zegarem i przyciski w podglądzie przestaną działać.
 */
let offsetMs = 0;
const listeners = new Set<() => void>();

export function clockNow(): Date {
  return new Date(Date.now() + offsetMs);
}

/** Ustawia zegar tak, żeby "teraz" było `target` (null = prawdziwy czas). */
export function setClockTarget(target: Date | null): void {
  offsetMs = target ? target.getTime() - Date.now() : 0;
  listeners.forEach((fn) => fn());
}

export function onClockChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
