<p align="center">
  <img src="public/favicon.svg" width="120" alt="Logo Gazetki Górka: biała litera G na fioletowym kwadracie">
</p>

<h1 align="center">Gazetka Górka</h1>

<p align="center">Elektroniczna gazetka na monitor na szkolnym korytarzu: ile zostało do dzwonka, przerwy, ogłoszenia i zdjęcia, a treści zmieniasz z telefonu.</p>
<p align="center"><i>An Electron kiosk app for a school hallway screen, with a phone-friendly admin panel served over the school LAN.</i></p>

<p align="center">
  <a href="https://www.electronjs.org/"><img src="https://img.shields.io/badge/Electron_31-47848F?style=flat-square&logo=electron&logoColor=white" alt="Electron 31"></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript"></a>
  <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite_5-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 5"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencja-MIT-blue?style=flat-square" alt="Licencja MIT"></a>
</p>

<p align="center">
  <a href="#uruchom"><b>Uruchom u siebie</b></a> ·
  <a href="https://reimaginedpixel.github.io/GorkaGazetkaElektroniczna/"><b>Podgląd na GitHub Pages</b></a> ·
  <a href="../../issues"><b>Zgłoś błąd</b></a>
</p>

<p align="center">
  <img src="docs/images/hero-lekcja.webp" width="800" alt="Ekran w trakcie lekcji: nazwa przedmiotu Systemy operacyjne, zielony licznik 23:54 do końca lekcji, pasek postępu, a na dole zegar, 204 dni do końca roku, szczęśliwy numerek 13 i pogoda -2°C">
</p>

## Jak to działa

1. Komputer podłączony do telewizora albo monitora uruchamia aplikację. Okno
   otwiera się na pełnym ekranie, bez ramki i nad innymi oknami (tryb kiosk).
2. Aplikacja czyta plan dzwonków z `config.json` i z zegara komputera liczy,
   co trwa teraz: lekcja, przerwa, długa przerwa, czas przed lekcjami, po
   lekcjach albo dzień wolny. Kolor ekranu pokazuje ten stan.
3. Ten sam proces uruchamia panel administratora w sieci szkolnej:
   `http://<IP-kiosku>:8137`. Otwórz go na telefonie i zaloguj się hasłem.
4. Zmień ogłoszenia, dzwonki albo zdjęcia i kliknij **Zapisz wszystko**.
   Ekran pokazuje zmiany od razu, bez restartu.
5. Zaznacz ogłoszenie jako **Pilne**, a cały ekran zrobi się czerwony z
   napisem **PILNE**, dopóki nie odznaczysz flagi.

Ekran jest projektowany do czytania z 5 do 10 metrów, więc największy element
to zawsze licznik do dzwonka. Kolor oznacza status, nie dekorację:

| Kolor | Stan |
|---|---|
| zielony | lekcja trwa |
| bursztynowy | zwykła przerwa |
| fioletowy | długa przerwa (domyślnie od 15 minut) |
| niebieski | weekend, ferie, święto, dzień wolny |
| czerwony | pilne ogłoszenie |

## Zrzuty ekranu

<table>
  <tr>
    <td align="center"><img src="docs/images/screen-dluga-przerwa.webp" width="400" alt="Długa przerwa: fioletowy licznik 12:53 do dzwonka, następna lekcja o 12:10 i duże zdjęcie panoramy Rabki-Zdroju z podpisem autora"><br>Długa przerwa ze zdjęciem z okolicy</td>
    <td align="center"><img src="docs/images/screen-weekend.webp" width="400" alt="Weekend: niebieski napis Miłego weekendu, kafel Czy wiesz, że z ciekawostką o wysokości Rabki-Zdroju"><br>Dzień wolny z kaflem „Czy wiesz, że...”</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/screen-alarm.webp" width="400" alt="Czerwony ekran z napisem PILNE i treścią: Próbny alarm, tak wygląda pilne ogłoszenie na cały ekran"><br>Pilne ogłoszenie na cały ekran</td>
    <td align="center">
      <img src="docs/images/panel-dzwonki.webp" width="190" alt="Panel administratora na telefonie, zakładka Dzwonki: próg długiej przerwy 15 minut i lista lekcji z godzinami początku i końca">
      <img src="docs/images/panel-kafle.webp" width="190" alt="Panel administratora na telefonie, zakładka Kafle: przełączniki widoczności kafli feedu i elementów stałego paska"><br>Panel na telefonie: <b>Dzwonki</b> i <b>Kafle</b>
    </td>
  </tr>
</table>

Na zrzutach są przykładowe dane z podglądu w przeglądarce (zmyślone
wydarzenia i urodziny, pogoda podstawiona na sztywno).

## Uruchom

Potrzebujesz Node.js 20 (tej wersji używa CI) i npm.

### Podgląd w przeglądarce, bez Electrona

Najszybszy sposób, żeby zobaczyć ekran. Działa na przykładowych danych i ma
przyciski do przełączania widoków (**Lekcja**, **Przerwa**, **Długa przerwa**,
**Weekend**, **Ferie**, **Pilny alarm**, motyw jasny i ciemny).

```bash
ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci   # bez pobierania Electrona (ok. 100 MB)
npm run build:web
npx vite preview --config vite.web.config.ts --port 5180
```

Otwórz `http://localhost:5180/`. Sam ekran 1920x1080 bez ramki jest pod
`http://localhost:5180/kiosk.html?mode=lesson&theme=dark` (tryby: `live`,
`lesson`, `break`, `longBreak`, `beforeSchool`, `afterSchool`, `weekend`,
`ferie`; dodaj `&alarm=1`, żeby zobaczyć alarm).

`npm run dev:web` na razie pokazuje pustą stronę (szczegóły w
[Ograniczenia](#ograniczenia)), dlatego używaj buildu jak wyżej.

Workflow `.github/workflows/pages.yml` publikuje ten podgląd na GitHub Pages
po każdym pushu na `main`. Najpierw trzeba raz włączyć Pages w repozytorium:
**Settings**, **Pages**, **Source: GitHub Actions**. 3 grudnia 2026 Pages w tym
repo nie był jeszcze włączony, więc link na górze może nie działać. Po
przeniesieniu repo do organizacji adres się zmieni.

### Aplikacja kiosku (Electron)

```bash
npm install                     # pobiera też Electrona
cp .env.example .env
npm run hash-password           # wpisz hasło (min. 12 znaków), wklej wynik do .env
npm run dev                     # otwiera kiosk na pełnym ekranie
```

Wyjście z kiosku: `Ctrl+Shift+Q` (na macOS `Cmd+Shift+Q`). Przy pierwszym
starcie aplikacja tworzy `config.json` w katalogu danych aplikacji na
podstawie `config.example.json`.

### Instalator

Gotowych instalatorów nie ma jeszcze w [Releases](../../releases). Zbuduj je
na komputerze z danym systemem:

```bash
npm run dist:win     # instalator NSIS (Windows)
npm run dist:linux   # AppImage (Linux)
npm run dist:mac     # dmg (macOS)
```

Wynik trafia do `release/`. Aplikacja nie ma jeszcze własnej ikony, więc
instalator używa domyślnej ikony Electrona.

W zainstalowanej aplikacji `.env` kładziesz w katalogu danych aplikacji:

| System | Ścieżka |
|---|---|
| Windows | `%APPDATA%\Gazetka Górka\.env` |
| Linux | `~/.config/Gazetka Górka/.env` |
| macOS | `~/Library/Application Support/Gazetka Górka/.env` |

Tam też leżą `config.json` i katalog `uploads/` ze zdjęciami wgranymi
w panelu. Na Windows i macOS spakowana aplikacja sama dopisuje się do
autostartu. Na Linuksie dodaj plik `.desktop` do `~/.config/autostart`
ręcznie.

## Funkcje

- Sześć widoków: przed lekcjami, lekcja, przerwa, długa przerwa, po lekcjach,
  dzień wolny. Każdy ma testy jednostkowe w `lib/schedule.test.ts`.
- Plan dzwonków osobno dla każdego dnia tygodnia. Przerwy są liczone z luk
  między lekcjami, a przerwa od `longBreakMinutes` minut (domyślnie 15) to
  długa przerwa. Nazwy przedmiotów (`lessonNames`) są opcjonalne, bez nich
  ekran pokazuje „Lekcja N”.
- Okresy wolne (`freePeriods`, np. ferie) przełączają ekran w tryb dnia
  wolnego.
- Feed kafli w stylu story: zdjęcia, słowo dnia, ciekawostka, kody QR,
  urodziny, wydarzenia, liczniki (ferie, wakacje, matura), anagram. Każdy kafel
  włączasz i wyłączasz w zakładce **Kafle**.
- Stały pasek: zegar, dni do końca roku, szczęśliwy numerek, pogoda i
  przewijany pasek ogłoszeń.
- Pogoda z Open-Meteo bez klucza API, odświeżana co 15 minut. Bez internetu
  ekran pokazuje ostatnią zapisaną wartość.
- Motyw ciemny i jasny, automatycznie według godziny (domyślnie ciemny od
  19:00 do 7:00).
- Sześć wbudowanych zdjęć Rabki-Zdroju i Gorców z podpisem autora i licencji
  na kaflu.
- Błąd jednego kafla nie wyłącza całego ekranu (error boundary).

Szczęśliwy numerek wpisujesz ręcznie w zakładce **Ogólne**. Librus nie ma
publicznego API, więc aplikacja go nie pobiera.

## Technologie

| Warstwa | Narzędzie |
|---|---|
| Okno kiosku | Electron 31 |
| Ekran | React 18, TypeScript, Tailwind CSS 3, framer-motion |
| Bundler | Vite 5 przez electron-vite 2 |
| Panel admina | Express 4 w procesie main, strona w `electron/adminPage.ts` |
| Dane | plik `config.json` (bez bazy danych), sekrety w `.env` |
| Hasło i sesja | bcryptjs, podpisane cookie, express-rate-limit |
| Pogoda | Open-Meteo |
| Testy | Vitest |

## Konfiguracja

Zmienne w `.env` (wzór z komentarzami: [`.env.example`](.env.example)):

| Zmienna | Domyślnie | Do czego |
|---|---|---|
| `ADMIN_PASSWORD_HASH` | brak | hash bcrypt hasła do panelu, z `npm run hash-password` |
| `SESSION_SECRET` | losowy przy starcie | min. 32 znaki; bez niego sesje znikają po restarcie |
| `ADMIN_PORT` | `8137` | port panelu |
| `ADMIN_HOST` | `0.0.0.0` | `127.0.0.1` ogranicza panel do tego komputera |
| `ADMIN_ALLOWED_CIDRS` | sieci prywatne | z jakich sieci wolno wejść, np. `10.20.0.0/16` (localhost działa zawsze) |
| `ADMIN_HOSTNAMES` | brak | dodatkowe nazwy DNS kiosku; inne nazwy hosta są odrzucane |
| `ADMIN_TLS_CERT`, `ADMIN_TLS_KEY` | brak | ścieżki do PEM; gdy są oba, panel działa tylko po HTTPS |

Sekret sesji wygenerujesz tak:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Aplikacja wczytuje `.env` z katalogu roboczego (przy `npm run dev` to katalog
repo) i z katalogu danych aplikacji. Gdy zmienna jest w obu, wygrywa plik
z katalogu roboczego. Zmiana hasła w panelu zapisuje nowy hash do `.env`
w katalogu roboczym, a gdy go tam nie ma, do pliku w katalogu danych aplikacji.

Resztę ustawień (dzwonki, ogłoszenia, kafle, lokalizacja pogody, motyw)
zmieniasz w panelu albo w `config.json`. Wzór pliku: `config.example.json`.

### Bezpieczeństwo panelu

- Bez HTTPS hasło i cookie idą przez sieć jawnym tekstem i da się je
  podsłuchać w szkolnym Wi-Fi. Ustaw `ADMIN_TLS_CERT` i `ADMIN_TLS_KEY`
  (wystarczy certyfikat self-signed, przykład w `.env.example`).
- Nie wystawiaj panelu do internetu. Najlepiej ogranicz go do VLAN-u
  nauczycieli przez `ADMIN_ALLOWED_CIDRS`.
- Sesja wygasa po 8 godzinach. **Wyloguj** unieważnia ją na serwerze,
  a **Zmień hasło** wymaga obecnego hasła i wylogowuje inne urządzenia.
- Upload przyjmuje tylko JPG, PNG, WebP i GIF, sprawdzane po zawartości
  pliku. SVG i HTML są odrzucane.

Lukę bezpieczeństwa zgłoś prywatnie, opis w [SECURITY.md](SECURITY.md).

### Testy i build

```bash
npm test             # Vitest: plan lekcji, formatowanie, serwer panelu (58 testów)
npm run typecheck    # TypeScript dla procesu main i ekranu
npm run build        # bundling Electrona do out/
npm run build:web    # podgląd w przeglądarce do dist-web/
```

Workflow `.github/workflows/node.js.yml` („Build Electron App”) robi tylko
`npm run build` na Windows i wrzuca katalog `out/` jako artefakt. Nie buduje
instalatora i nie uruchamia testów, więc odpal je lokalnie przed PR.

### Panel admina bez Electrona

Przy pracy nad panelem nie musisz uruchamiać kiosku. Napisz poza repo krótki
skrypt, który wywołuje `createAdminServer` z `electron/server.ts`, podaje mu
kopię `config.example.json` i hash testowego hasła, i uruchom go przez
`npx vite-node <skrypt>.ts`. Przykład jest w [CONTRIBUTING.md](CONTRIBUTING.md).

## Ograniczenia

- `npm run dev:web` pokazuje pustą stronę: przy `root: web/` ścieżki
  `../src/...` w `web/*.html` nie trafiają w pliki, a CSP blokuje skrypt
  React Refresh. Używaj `npm run build:web` i `vite preview`.
- Zdjęcia dodane w panelu jako adres `https://...` się nie wczytają (kafel
  pokaże „Nie udało się wczytać zdjęcia”), bo CSP w `index.html` pozwala tylko
  na pliki lokalne i serwer panelu. Wgraj zdjęcie przyciskiem **Wyślij**.
- Autostart działa tylko na Windows i macOS.
- Brak integracji z Librusem.

## Struktura

```
electron/        proces main: okno kiosku, serwer panelu (server.ts), strona panelu (adminPage.ts)
src/             ekran w React: App.tsx, views/, feed/ (kafle), components/, hooks/
src/web/         atrapa API i przykładowe dane dla podglądu w przeglądarce
lib/             logika bez UI: schedule.ts, config.ts, weather.ts, format.ts, typy
web/             strony podglądu: index.html (rama z przyciskami), kiosk.html
public/          favicon.svg i photos/ (zdjęcia z CREDITS.json)
scripts/         dev.mjs (start electron-vite), hash-password.mjs
docs/images/     zrzuty ekranu do tego README
docs/archive/    archiwalna propozycja dla nauczycieli (PDF)
.github/         workflowy: pages.yml (podgląd), node.js.yml (build)
index.html       wejście ekranu w Electronie (z CSP)
vite.web.config.ts, electron.vite.config.ts, config.example.json, .env.example
```

Prawdziwych `.env`, `config.json` ani `uploads/` nie commituj, są
w `.gitignore`.

## Status projektu

Aktywny (grudzień 2026). Projekt uczniowski z Technikum w Rabce-Zdroju,
utrzymywany przez [Górka Dev](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera),
uczniów Szkoły im. ks. prof. Tischnera. Autor pierwszej wersji:
[ReimaginedPixel](https://github.com/ReimaginedPixel).

Projekt należy do szkoły, nie do jednej osoby. Jeśli kończysz szkołę, przekaż
dostęp do komputera z kioskiem, hasło do panelu i `.env` następnej osobie
z Górka Dev i dopisz ją niżej. Sekrety przekazuj poza repozytorium.

Opiekunowie: [ReimaginedPixel](https://github.com/ReimaginedPixel) (od 2026).

Po przeniesieniu repo do organizacji zmień adresy w `web/index.html`
(link „Kod na GitHubie”), `src/web/demoConfig.ts` (`REPO_URL`, zakodowany
w kaflu QR) i link do podglądu na górze tego pliku.

## Kontrybucja

1. Zgłoś błąd albo pomysł w [Issues](../../issues).
2. Zrób fork, gałąź `fix/krotki-opis` albo `feat/krotki-opis`, potem Pull
   Request do `main`.
3. Przed PR uruchom `npm test` i `npm run typecheck`. Przy zmianach w UI dodaj
   zrzut ekranu.

Szczegóły: [CONTRIBUTING.md](CONTRIBUTING.md). Chcesz dołączyć do Górka Dev?
Otwórz Issue z etykietą `dołączam`.

## Licencja

Kod: MIT, ReimaginedPixel i współtwórcy 2026 ([LICENSE](LICENSE)). Zdjęcia
w `public/photos/` pochodzą z Wikimedia Commons i mają własne licencje
CC BY / CC BY-SA, z autorami w `public/photos/CREDITS.json`.
