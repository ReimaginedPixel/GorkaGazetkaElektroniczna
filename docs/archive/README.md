# Archiwum

Materiały historyczne. Nie są dokumentacją dla programistów i nie trzeba ich
aktualizować razem z kodem. Zostają w repozytorium jako zapis tego, jak
projekt powstawał.

## `propozycja002/`

Jednorazowa propozycja wdrożenia gazetki przygotowana dla nauczycieli
(A4, PDF). Pisana w pierwszej osobie przez pierwszego autora projektu, więc
dane kontaktowe i linki w środku mogą być nieaktualne.

- `index.html`: źródło dokumentu (HTML + CSS do druku).
- `propozycja002.pdf`: wygenerowany PDF.
- `img/`: zrzuty ekranu kiosku użyte w dokumencie. `weekend.jpg` nie jest
  użyty w PDF, ale nadaje się jako zrzut widoku dnia wolnego.
- `build-pdf.cjs`: generuje PDF z `index.html` przez Playwright, którego nie ma
  w zależnościach projektu:

  ```bash
  npm i --no-save playwright
  npx playwright install chromium
  node docs/archive/propozycja002/build-pdf.cjs
  ```

  Żeby PDF wyglądał jak oryginał, czcionka Inter musi być zainstalowana
  w systemie.
