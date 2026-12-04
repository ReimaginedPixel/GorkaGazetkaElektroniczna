# Bezpieczeństwo

## Jak zgłosić lukę

Nie zgłaszaj luk w publicznych Issues ani w Pull Requestach.

1. Wejdź w zakładkę **Security** tego repozytorium.
2. Kliknij **Report a vulnerability** (prywatne zgłoszenie, GitHub private
   vulnerability reporting).
3. Opisz, co da się zrobić, w jakiej wersji (commit) i jak to powtórzyć.

Zgłoszenie widzą tylko opiekunowie repozytorium z
[Górka Dev](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera).
Odpowiemy w Security Advisory, a poprawkę opiszemy publicznie dopiero, gdy
będzie gotowa. Projekt robią uczniowie, więc nie obiecujemy czasu reakcji,
ale każde zgłoszenie przeczytamy.

Jeśli przycisku **Report a vulnerability** nie ma, otwórz Issue bez
szczegółów z prośbą o kontakt, a opiekun odpisze.

## Co jest w zakresie

- Panel administratora (`electron/server.ts`, `electron/adminPage.ts`):
  logowanie, sesje, upload zdjęć, zapis `config.json` i `.env`.
- Proces main Electrona (`electron/main.ts`, `electron/preload.ts`) i CSP
  ekranu w `index.html`.
- Podgląd w przeglądarce (`web/`, `src/web/`).

## Założenia

- Panel działa w sieci szkolnej (LAN), nie w internecie. Domyślnie odpowiada
  tylko adresom z sieci prywatnych (`ADMIN_ALLOWED_CIDRS`).
- Bez `ADMIN_TLS_CERT` i `ADMIN_TLS_KEY` panel działa po HTTP i ruch w LAN
  nie jest szyfrowany. To znane ograniczenie, opisane w README, a nie luka.
- Kto ma fizyczny dostęp do komputera z kioskiem, ma dostęp do `.env`
  i `config.json`.

Wspierana jest tylko najnowsza wersja z gałęzi `main`.
