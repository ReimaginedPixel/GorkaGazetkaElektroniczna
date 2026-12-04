# Jak pomóc przy Gazetce Górka

Projekt utrzymują uczniowie z [Górka Dev](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera).
Każdy PR jest mile widziany, także poprawka literówki.

## Przygotowanie

Potrzebujesz Node.js 20 i npm.

```bash
git clone <adres-twojego-forka>
cd GorkaGazetkaElektroniczna
ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci   # wystarczy do testów i podglądu w przeglądarce
```

Do uruchomienia prawdziwego kiosku (`npm run dev`) potrzebny jest Electron,
więc zrób wtedy zwykłe `npm install` bez tej zmiennej, skopiuj `.env.example`
do `.env` i uzupełnij go (opis w README, sekcja „Konfiguracja”).

## Gdzie co zmieniać

| Chcesz zmienić | Plik |
|---|---|
| liczenie lekcji i przerw | `lib/schedule.ts` (testy w `lib/schedule.test.ts`) |
| domyślne ustawienia i walidację `config.json` | `lib/config.ts`, `lib/types.ts`, `config.example.json` |
| wygląd widoku (lekcja, przerwa itd.) | `src/views/` |
| kafel w feedzie | `src/feed/tiles/`, rejestracja w `src/feed/StoryRotator.tsx` |
| pasek na dole ekranu | `src/components/StatusBar.tsx` |
| panel admina (API) | `electron/server.ts` (testy w `electron/server.test.ts`) |
| panel admina (strona) | `electron/adminPage.ts` |
| dane podglądu w przeglądarce | `src/web/demoConfig.ts`, `src/web/demoStates.ts` |

Nowe pole w configu dodaj w trzech miejscach: typ w `lib/types.ts`, wartość
domyślna i normalizacja w `lib/config.ts`, przykład w `config.example.json`.
Jeśli ma być edytowalne w panelu, dopisz je też w `electron/adminPage.ts`.

Nowe zdjęcie do `public/photos/` dodawaj tylko na wolnej licencji (np. CC BY
z Wikimedia Commons). Dopisz autora i licencję do `public/photos/CREDITS.json`
i `src/feed/gorkaPhotos.ts`, bo podpis musi być widoczny na kaflu.

## Podgląd zmian

Ekran bez Electrona:

```bash
npm run build:web
npx vite preview --config vite.web.config.ts --port 5180
```

Otwórz `http://localhost:5180/`. `npm run dev:web` na razie pokazuje pustą
stronę, więc po każdej zmianie zbuduj podgląd od nowa.

Panel admina bez Electrona: zapisz w katalogu repo plik `panel-dev.ts`
(nie commituj go, możesz dopisać go do `.git/info/exclude`):

```ts
import { copyFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { createAdminServer } from './electron/server';
import { loadConfigFile } from './lib/config';

const dir = mkdtempSync(path.join(tmpdir(), 'gazetka-'));
const configPath = path.join(dir, 'config.json');
copyFileSync('config.example.json', configPath);
let hash = bcrypt.hashSync('haslo-testowe-123', 10);
let config = loadConfigFile(configPath);

createAdminServer({
  port: 8137,
  host: '127.0.0.1',
  configPath,
  envPath: path.join(dir, '.env'),
  uploadsDir: path.join(dir, 'uploads'),
  sessionSecret: 'tylko-do-testow-'.repeat(3),
  getPasswordHash: () => hash,
  setPasswordHash: (h) => { hash = h; },
  getConfig: () => config,
  onConfigSaved: (c) => { config = c; },
}).start().then(() => console.log('Panel: http://127.0.0.1:8137  hasło: haslo-testowe-123'));
```

Uruchom `npx vite-node panel-dev.ts` i otwórz `http://127.0.0.1:8137`.
Panel jest robiony pod telefon, więc sprawdzaj go w wąskim oknie.

## Zasady w kodzie

- TypeScript wszędzie, bez `any` tam, gdzie da się podać typ.
- Teksty na ekranie i w panelu po polsku. Nazwy w kodzie po angielsku.
- Komentarze po polsku, krótko: dlaczego coś jest zrobione tak, a nie inaczej.
- Ekran czyta się z 5 do 10 metrów. Nie zmniejszaj licznika i nie dodawaj
  kolorów, które gryzą się ze statusami (zielony, bursztynowy, fioletowy,
  niebieski, czerwony).
- Żadnych prawdziwych danych uczniów, adresów IP szkoły ani sekretów w kodzie,
  testach i zrzutach ekranu. Przykładowe imiona mają być wyraźnie zmyślone.
- Nie ma ESLinta ani Prettiera. Trzymaj się stylu pliku, który edytujesz
  (2 spacje, pojedyncze cudzysłowy, średniki).

## Zanim otworzysz Pull Request

```bash
npm test
npm run typecheck
npm run build:web
```

CI tych poleceń nie uruchamia, więc zrób to sam.

1. Zrób fork i gałąź od `main`: `fix/krotki-opis` albo `feat/krotki-opis`.
2. Commituj małe, opisowe zmiany (np. `fix: długa przerwa przy 15 min`).
3. Otwórz PR do `main` i wypełnij szablon. Przy zmianach w UI dodaj zrzut
   ekranu z podglądu.
4. Poprawka logiki dzwonków albo serwera panelu powinna mieć test.

Błąd bezpieczeństwa zgłaszaj prywatnie, nie w Issues. Opis w
[SECURITY.md](SECURITY.md).
