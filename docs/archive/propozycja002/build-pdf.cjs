// Generuje propozycja002.pdf z index.html: node docs/archive/propozycja002/build-pdf.cjs
// Playwright nie jest w package.json (to jednorazowy dokument), więc najpierw:
//   npm i --no-save playwright && npx playwright install chromium
// Czcionka Inter musi być zainstalowana w systemie, inaczej PDF dostanie
// czcionkę zastępczą i inny podział stron.
const { chromium } = require('playwright');
const path = require('node:path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'index.html'));
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: path.join(__dirname, 'propozycja002.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
  await b.close();
})();
