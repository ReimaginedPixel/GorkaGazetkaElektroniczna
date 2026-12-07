# Gazetka Górka

Elektroniczna gazetka na szkolny korytarz „Górki” w Rabce-Zdroju. Aplikacja
**Electron** działa 24/7 na pełnym ekranie (tryb kiosk), a treści zmienia się
z telefonu przez panel admina w sieci szkolnej. Wszystkie teksty po polsku.

**[Zobacz podgląd na żywo](https://reimaginedpixel.github.io/GorkaGazetkaElektroniczna/)**:
wersja w przeglądarce z przykładowymi danymi i prawdziwymi aktualnościami ze
strony szkoły.

![Ekran gazetki: aktualność ze strony szkoły na całą szerokość, na dole pasek z czasem do dzwonka, numerkiem, pogodą i godziną](docs/screenshots/ekran.jpg)

## Jak to wygląda

Ekran ma dwie części, czytelne z 5 do 10 metrów:

- **Plakat** na całą szerokość: jeden komunikat naraz, zmiana co 11 s
  (do ustawienia). Każdy rodzaj panelu ma własny kolor i własny wzór
  w tle (rozeta podhalańska, warstwice, Gorce nocą, haft krzyżykowy), więc
  nawet bez zdjęcia ekran nie jest pusty. Aktualności ze strony szkoły idą
  co drugi slajd, między nimi na zmianę pozostałe panele.
- **Pasek** na dole, zawsze widoczny i spokojny: ile zostało do dzwonka,
  co dalej, szczęśliwy numerek, pogoda, data i godzina. Kolor stanu jest
  tylko tu, w cyfrach timera i w linii postępu nad paskiem:

| Kolor | Stan |
|------|------|
| 🟢 zielony | lekcja trwa |
| 🟠 bursztyn | przerwa |
| 🟣 fiolet | długa przerwa |
| 🔵 niebieski | rano, po lekcjach, dzień wolny |
| 🔴 czerwony | pilne ogłoszenie (cały ekran) |

Nocą (domyślnie od 19:00 do 7:00) ekran przygasa: mniej światła na pustym
korytarzu i mniejsze ryzyko wypalenia matrycy.

### Ruch

<img src="docs/screenshots/ruch.gif" width="100%" alt="Przejścia między slajdami: kurtyna z kolorową krawędzią, słowa tytułu wysuwają się spod maski, wiersze kalendarza wjeżdżają po kolei, liczba dni kręci się jak w liczniku">

Nowy slajd wjeżdża kurtyną z kolorową krawędzią, słowa tytułu wysuwają się
spod maski jedno po drugim, a liczba dni w odliczaniu kręci się jak stary
licznik. Tło żyje powoli (zdjęcia lekko się przybliżają, pada śnieg, wzory
dryfują), żeby nie męczyło oczu. Gdy w systemie jest włączone „ogranicz ruch”,
animacje się wyłączają. Wszystko to czysty CSS (`src/styles/motion.css`).

### Panele

<table>
<tr>
<td width="50%"><img src="docs/screenshots/ogloszenie.png" alt="Ogłoszenie: duży tytuł na żółtym tle z rozetą podhalańską"><br><b>Ogłoszenie</b><br>Z panelu admina. Pierwsza linia to tytuł, reszta to opis.</td>
<td width="50%"><img src="docs/screenshots/kalendarz.jpg" alt="Kalendarz szkolny: pięć najbliższych terminów z liczbą dni"><br><b>Kalendarz</b><br>Pięć najbliższych terminów: wydarzenia, święta i okresy wolne. Z linkiem w ustawieniach ma QR do pełnego kalendarza.</td>
</tr>
<tr>
<td><img src="docs/screenshots/odliczanie.png" alt="Odliczanie: 21 dni i przerwa świąteczna, Gorce nocą i śnieg"><br><b>Odliczanie</b><br>Do najbliższego ważnego terminu, a pod spodem dwa kolejne.</td>
<td><img src="docs/screenshots/slowo.png" alt="Słowo dnia na czerwonym tle z haftem"><br><b>Słowo dnia</b><br>Litery wskakują po kolei, pod spodem definicja.</td>
</tr>
<tr>
<td><img src="docs/screenshots/ciekawostka.jpg" alt="Ciekawostka na zdjęciu Parku Zdrojowego"><br><b>Ciekawostka</b><br>Na zdjęciu okolicy, z podpisem autora zdjęcia.</td>
<td><img src="docs/screenshots/anagram.png" alt="Anagram: płytki z literami, połowa hasła już odkryta"><br><b>Anagram</b><br>Płytki odkrywają hasło litera po literze, jest podpowiedź.</td>
</tr>
<tr>
<td><img src="docs/screenshots/instagram.jpg" alt="Instagram: nazwa konta, opis, kod QR i cztery zdjęcia"><br><b>Instagram</b><br>Nazwa konta i QR do profilu, obok 4 zdjęcia wybrane w panelu (bez nich: zdjęcia z aktualności).</td>
<td><img src="docs/screenshots/tiktok.jpg" alt="TikTok: tytuł filmiku, kod QR i pionowa miniatura na rozmytym tle"><br><b>TikTok</b><br>Ostatni dodany filmik: tytuł, QR i pionowa miniatura z paskiem postępu.</td>
</tr>
<tr>
<td><img src="docs/screenshots/qr.png" alt="Kod QR do strony szkoły"><br><b>Kod QR</b><br>Dowolny link z panelu admina, do zeskanowania telefonem.</td>
<td><img src="docs/screenshots/alarm.png" alt="Pilne ogłoszenie: czerwony ekran z pasami i napisem Pilne"><br><b>Pilne</b><br>Ogłoszenie z flagą „pilne” zasłania cały ekran.</td>
</tr>
</table>

Są jeszcze **zdjęcia z okolicy** (Rabka-Zdrój i Gorce albo zdjęcia wgrane
w panelu) i **urodziny** („Sto lat!”, gdy ktoś ma urodziny dziś albo
w ciągu 3 dni).

## Podgląd w przeglądarce (GitHub Pages)

[reimaginedpixel.github.io/GorkaGazetkaElektroniczna](https://reimaginedpixel.github.io/GorkaGazetkaElektroniczna/)
to ten sam ekran bez Electrona. Przykładowy config i sceny są w
`src/web/demoConfig.ts` i `src/web/demoStates.ts`. Aktualności pobierają się
na żywo z WordPressa szkoły; bez sieci zostają dwa przykładowe wpisy.
W ramce podglądu są przyciski do przełączania scen.

Parametry `web/kiosk.html` (bez ramki podglądu):

| Parametr | Co robi |
|------|------|
| `mode` | pora dnia: `lesson`, `break`, `longBreak`, `beforeSchool`, `afterSchool`, `weekend`, `ferie`, `live` |
| `theme` | motyw: `dark`, `light` albo `auto` |
| `alarm=1` | pokaż pilne ogłoszenie |
| `offline=1` | bez pobierania aktualności (przykładowe wpisy) |
| `panel` | tylko jeden panel, np. `panel=instagram` (do zrzutów ekranu) |

Na przykład [`kiosk.html?mode=break&theme=dark`](https://reimaginedpixel.github.io/GorkaGazetkaElektroniczna/kiosk.html?mode=break&theme=dark).

Lokalnie:

```bash
npm run build:web        # build do dist-web/
npm run preview:web      # serwer z podglądem
```

Strona publikuje się sama po każdym pushu na `main`
(`.github/workflows/pages.yml`: testy, build, publikacja). Jednorazowo trzeba
włączyć Pages: **Settings → Pages → Source: GitHub Actions**. Testową gazetkę
z dowolnej gałęzi zbudujesz w **Actions → Podgląd na GitHub Pages → Run
workflow**: każde uruchomienie (także w pull requestach) zostawia artefakt
`gazetka-testowa` do pobrania.

## Aktualności ze strony szkoły

- Źródło: WordPress REST API strony
  [lo2rabka.nowotarski.edu.pl](https://lo2rabka.nowotarski.edu.pl/)
  (wpisy razem ze zdjęciem wyróżniającym). Bez scrapowania HTML.
- Pobieranie przy starcie aplikacji i codziennie o **6:00**.
- Cache w `userData/news.json`, zdjęcia zapisywane lokalnie w `uploads/news`,
  więc bez internetu ekran dalej pokazuje ostatnie wpisy.
- Na slajdzie: tytuł, krótki wstęp złożony z pełnych zdań, zdjęcie i kod QR
  do całego artykułu. Naraz najwyżej 4 najnowsze wpisy.
- API panelu (po zalogowaniu): `GET /api/news` (stan i wpisy),
  `POST /api/news/sync` (pobierz teraz).

## Stack

- **Electron** (kiosk, bez ramki, fullscreen, alwaysOnTop, autostart)
- **React 18 + Vite + TypeScript**, animacje w czystym CSS (Tailwind tylko
  jako reset bazowy)
- Font **Schibsted Grotesk** w paczce (fontsource), bo kiosk musi działać bez
  internetu, a CSP blokuje zewnętrzne fonty
- Lokalny serwer **Express** w procesie main: panel admina po LAN
- Dane w pliku **JSON** (`config.json` w `app.getPath('userData')`), sekrety w `.env`
- Pogoda: **Open-Meteo** (bez klucza API)
- Testy: **Vitest**

## Szybki start (dev)

```bash
npm install
cp .env.example .env            # uzupełnij sekrety (patrz niżej)
npm run hash-password           # wygeneruj ADMIN_PASSWORD_HASH do .env
npm run dev                     # uruchom aplikację (kiosk)
```

Przy pierwszym starcie, jeśli nie ma `config.json`, aplikacja tworzy go
automatycznie na podstawie `config.example.json` w katalogu `userData`.

## Konfiguracja sekretów (`.env`)

Skopiuj `.env.example` do `.env` (plik jest w `.gitignore`, **nigdy** nie
trafia do repo) i uzupełnij:

```env
ADMIN_PASSWORD_HASH=    # hash bcrypt, wygeneruj: npm run hash-password
SESSION_SECRET=         # losowy sekret do podpisu sesji
ADMIN_PORT=8137
ADMIN_HOST=0.0.0.0      # 127.0.0.1 = tylko ten komputer
```

Wygenerowanie sekretu sesji:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Wygenerowanie hasha hasła administratora (hasło **nie** jest zapisywane jawnie):

```bash
npm run hash-password
# wklej wypisaną linię ADMIN_PASSWORD_HASH=... do .env
```

## Panel administratora (dostęp po LAN)

Proces main uruchamia serwer Express. Wejdź z telefonu albo laptopa w sieci
szkolnej:

```
http://<IP-kiosku>:8137
```

Adresy LAN są też wypisywane w konsoli przy starcie i widoczne w panelu
(zakładka *Ustawienia*).

![Panel administratora: podgląd ekranu na żywo, przyciski slajdów, lista paneli z przełącznikami i strzałkami, obok formularz ogłoszenia i aktualności](docs/screenshots/panel-admina.jpg)

Zakładka **Ekran** to wszystko, czego potrzeba na co dzień:

- **Podgląd ekranu**: zrzut tego, co teraz widać na korytarzu (co 2,5 s),
  i sygnał „Ekran online”. Strzałki i **Pauza** sterują prawdziwym ekranem,
  a przyciski 8/10/15/20 s ustawiają czas jednego slajdu.
- **Panele na ekranie**: przełącznik przy każdym panelu, strzałki do
  kolejności i **Pokaż teraz** (ekran od razu przechodzi na ten panel).
- **Nowe ogłoszenie**: tytuł, treść i „Pilne” (czerwony alarm na cały ekran,
  z przyciskiem „Wyłącz alarm”).
- **Aktualności**: lista wpisów ze strony szkoły, „Pobierz teraz” i
  przełącznik, żeby ukryć wybrany wpis.
- **Social media**: Instagram (nazwa konta i do 4 zdjęć wgranych w panelu)
  oraz TikTok (wklejasz link do filmiku, serwer pobiera tytuł i miniaturę
  z publicznego oEmbed TikToka i zapisuje miniaturę lokalnie).
- **Pasek na dole**: szczęśliwy numerek, pogoda.

Przełączniki, strzałki i formularz ogłoszenia zapisują od razu. W zakładkach
**Dzwonki**, **Treści** (wydarzenia, ferie, święta, słowo dnia, ciekawostki,
anagramy, urodziny, kody QR, zdjęcia) i **Ustawienia** (ważne daty, link do
kalendarza, pogoda, noc, hasło, JSON) zmiany zapisuje przycisk na dolnym
pasku. Ekran reaguje od razu (`fs.watch` + IPC).

### ⚠️ Bezpieczeństwo panelu: przeczytaj

- Logowanie hasłem (**bcrypt**), sesja w podpisanym cookie z wygasaniem,
  **rate-limit** na logowanie (ochrona przed brute-force).
- **Ruch po HTTP w LAN jest NIEszyfrowany.** Używaj **silnego hasła** i, jeśli
  to możliwe, postaw przed panelem reverse-proxy z **self-signed HTTPS**.
- **Nie wystawiaj panelu na publiczny internet.** Ma działać tylko w sieci
  szkolnej. Ogranicz dostęp ustawiając `ADMIN_HOST=127.0.0.1`, jeśli admin
  pracuje z tego samego komputera.
- Hasło można zmienić w panelu, nowy hash bcrypt zapisuje się do `.env`.

## Plan lekcji i dzwonki

Szkoła ma **nieregularny** plan dzwonków, więc logika **nie** generuje go
sztywną regułą. **Źródłem prawdy jest edytowalna lista dzwonków w panelu
admina** (osobno na każdy dzień tygodnia). Aplikacja czyta kolejne pary
lekcja/przerwa z listy:

- przerwy są **liczone z luk** między końcem jednej a startem kolejnej lekcji,
- przerwa o długości `>= longBreakMinutes` (domyślnie 15 min) to **długa
  przerwa**,
- nazwy przedmiotów to osobny, opcjonalny plan (`lessonNames`); bez nich
  na pasku jest „Lekcja N”.

Domyślny plan dzwonków (poniedziałek do piątku, L9 14:55-15:40 domyślnie
wyłączona) jest w `config.example.json` i w `lib/schedule.ts`; realny plan
szkoły wpisuje się w panelu admina.

Okresy wolne (`freePeriods`, np. ferie czy przerwa świąteczna) ustawione
w panelu automatycznie przełączają ekran w tryb dnia wolnego, a na plakacie
pojawiają się w kalendarzu i w odliczaniu.

Obsługiwane stany (z testami jednostkowymi na każdy i na przypadki brzegowe):
lekcja trwa, przerwa, długa przerwa, przed 1. lekcją, po lekcjach, weekend,
święto, dzień wolny. Stan liczony jest z czasu lokalnego, bez odświeżania.

## Szczęśliwy numerek

Wpisywany **ręcznie** w panelu admina (Librus nie udostępnia oficjalnego,
publicznego API, więc automatyczne pobieranie celowo nie jest częścią
aplikacji).

## Wbudowane zdjęcia okolicy (`public/photos`)

Aplikacja ma wbudowany zestaw zdjęć Rabki-Zdroju i Gorców (pokazywane obok
zdjęć wgranych w panelu admina; lista w `src/feed/gorkaPhotos.ts`). Wszystkie
pochodzą z **Wikimedia Commons** na wolnych licencjach **CC BY / CC BY-SA**.
Autor jest podpisany na slajdzie (wymóg licencji), a pełne źródła są
w `public/photos/CREDITS.json`:

| Plik | Autor | Licencja |
|------|-------|----------|
| `panorama-rabki.jpg` | Mach240390 | CC BY-SA 3.0 |
| `park-zdrojowy.jpg` | Mach240390 | CC BY 4.0 |
| `fontanna-park.jpg` | Zalasem1 | CC BY 4.0 |
| `dworzec-rabka.jpg` | Mach240390 | CC BY 4.0 |
| `hala-turbacz.jpg` | Jakub Hałun | CC BY 4.0 |
| `turbacz-zima.jpg` | Jakub Hałun | CC BY-SA 4.0 |

Zrzuty ekranu w tym README zrobiono w trybie `?offline` właśnie na tych
zdjęciach, bez zdjęć uczniów.

## Pogoda

Open-Meteo (bez klucza), domyślnie Rabka-Zdrój (lat/lon w configu).
Odświeżanie co 15 min, cache w `localStorage`, przy braku sieci pokazywana
jest ostatnia znana wartość. Atrybucja „Open-Meteo” jest wymagana licencją
CC BY 4.0 i jest na pasku.

## Kiosk i niezawodność

- `kiosk: true`, bez ramki, fullscreen, alwaysOnTop, autostart z systemem
  (`setLoginItemSettings`, tylko w wersji spakowanej).
- **Wyjście z kiosku:** `Ctrl/Cmd + Shift + Q`.
- Ekran ma stałe 1920×1080 i skaluje się do każdego monitora.
- Każdy panel ma własny error boundary: błąd jednego slajdu nie wywala ekranu.
- Na raz w pamięci są najwyżej dwa slajdy (bieżący i poprzedni w trakcie
  przejścia), więc aplikacja nie puchnie po tygodniach pracy.
- Błędy sieci nie crashują aplikacji (pogoda i aktualności mają cache offline).

## Budowanie wersji produkcyjnej

```bash
npm run build            # bundling (out/)
npm run dist:linux       # AppImage
npm run dist:win         # NSIS
npm run dist:mac         # dmg
```

## Testy i jakość

```bash
npm test                 # testy jednostkowe (dzwonki, panele, aktualności, serwer admina)
npm run typecheck        # TypeScript (node + web)
```

## Bezpieczeństwo repozytorium

`.gitignore` blokuje: `node_modules`, `dist`/`out`/`release`, **`.env`**,
`*.local`, **`config.json`** (dane realne!), **`/uploads`**, `*.log`, `.DS_Store`.

- **Realny `config.json` i `.env` NIGDY nie trafiają do repo.** W repo są tylko
  `config.example.json` i `.env.example` z pustymi lub przykładowymi wartościami.
- Żadnych sekretów, adresów IP ani danych uczniów w kodzie.

## Struktura projektu

```
/electron      main.ts (kiosk) · preload.ts · server.ts (panel admina, Express)
               adminPage.ts · newsSync.ts (aktualności ze strony szkoły)
               tiktok.ts (link do filmiku -> tytuł i miniatura)
/src           App.tsx · main.tsx
  /screen      Canvas (1920×1080) · PosterStage (slajdy i przejścia) · panels.tsx
               Rail (pasek) · AlarmOverlay · parts · theme (kolory paneli)
  /styles      motion.css (wszystkie animacje gg-*)
  /assets      patterns/*.svg (rozeta, warstwice, Gorce, haft, kratka, śnieg, pasy)
  /demo        demo.ts (przykładowe aktualności offline)
  /web         demoConfig.ts · demoStates.ts · kiosk.tsx · shell.ts
  /hooks       useConfig · useNews · useNow · useWeather · useAdminBase
  /feed        gorkaPhotos.ts (zdjęcia okolicy) · assets.ts
/lib           schedule.ts · panels.ts (co i w jakiej kolejności pokazać)
               schoolNews.ts · weather.ts · config.ts · defaults.ts · format.ts · types.ts
/docs          screenshots/ (zrzuty do README)
/scripts       dev.mjs · hash-password.mjs
.github        workflows/node.js.yml (build Electrona) · workflows/pages.yml (podgląd)
```

## Na później

Instagram jest dziś ręczny: nazwę konta i zdjęcia ustawia się w panelu.
Automatyczne dociąganie postów wymaga oficjalnego API Instagrama (konto
firmowe i logowanie po stronie szkoły), a nieoficjalnego pobierania nie
robimy. TikTok działa z samego linku przez publiczne oEmbed.
