// Statyczna strona panelu administratora (SPA, vanilla JS) serwowana przez Express.
// Trzymana jako string, aby uniknąć problemów ze ścieżkami w spakowanej aplikacji.
// Cały ruch idzie do /api/* (patrz server.ts). Strona działa z telefonu/laptopa po LAN.
//
// Wygląd: jasny panel z projektu „Gazetka Górka 2.0” (papier #F4F2EC, zieleń
// #1F3D2B, krój Schibsted Grotesk serwowany lokalnie z /fonts).
//
// Jak działa skrypt w środku (czytaj, zanim coś w nim zmienisz):
//
// - Model danych: jedna globalna zmienna `cfg` (cały AppConfig z GET /api/config).
// - Widoki: „Ekran” (podgląd, panele, ogłoszenie, aktualności, social media,
//   pasek), „Dzwonki”, „Treści”, „Ustawienia”. Widok buduje się od zera
//   (render()), więc stan żyje tylko w `cfg`, nie w DOM.
// - Dwa sposoby zapisu:
//     commit()  od razu wysyła CAŁY `cfg` (przełączniki, strzałki kolejności,
//               czas slajdu, numerek, ogłoszenie). Ekran reaguje od razu.
//     formularze w Dzwonkach, Treściach i Ustawieniach zmieniają `cfg`
//               w miejscu i pokazują pasek „Niezapisane zmiany” z przyciskiem
//               Zapisz (też commit()).
//   Serwer odsyła config po normalizacji (lib/config.ts) i on zastępuje `cfg`.
// - Konwencje atrybutów:
//     data-bind="a.b.c"   pole proste; zapisuje wartość pod tą ścieżką w `cfg`.
//     data-bool="1"       checkbox, zapisuje true/false.
//     data-num="1"        liczba (puste pole = 0).
//     data-commit="1"     po zmianie (change) od razu commit().
//     luckyNumber         wyjątek: puste pole = null (numerek ukryty).
//     data-list="klucz"   kontener edytora listy z listEditor(); wewnątrz
//     data-li / data-prop / data-str / data-add / data-del jak wcześniej.
//     data-action="nazwa" przycisk; obsługuje go jeden handler kliknięć (ACTIONS).
// - Nowe pole configu: dodaj je w lib/types.ts, lib/config.ts (DEFAULT_CONFIG
//   i normalizeConfig) i tutaj, inaczej normalizacja usunie je przy zapisie.
// - Skrypt jest dozwolony przez CSP po hashu sha256 liczonym w server.ts z
//   treści <script>, więc nie dodawaj drugiego bloku <script> ani handlerów
//   inline w HTML (onclick="..."); zdarzenia idą przez delegację niżej.

export function adminHtml(): string {
  return `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>Gazetka Górka, panel administratora</title>
<style>
  @font-face { font-family:'Schibsted Grotesk'; font-weight:400 900; font-display:swap; src:url(/fonts/latin-ext.woff2) format('woff2'); unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; }
  @font-face { font-family:'Schibsted Grotesk'; font-weight:400 900; font-display:swap; src:url(/fonts/latin.woff2) format('woff2'); unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; }
  :root { --bg:#F4F2EC; --ink:#141412; --mut:#5C5A53; --line:#D8D4C9; --soft:#E6E2D7; --field:#8F8B80; --green:#1F3D2B; --ok:#3F8F5A; --red:#C8361D; --red2:#A62B15; --off:#B9B5AA; --warn:#8A4B12; }
  * { box-sizing:border-box; }
  html { -webkit-text-size-adjust:100%; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family:'Schibsted Grotesk',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif; font-size:16px; line-height:1.45; }
  button, input, textarea, select { font:inherit; color:inherit; }
  a { color:var(--green); }
  button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible, a:focus-visible { outline:3px solid #E7A93E; outline-offset:2px; }
  .wrap { max-width:1360px; margin:0 auto; padding:0 clamp(16px,3vw,40px); }
  header.top { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px; padding:24px 0 18px; border-bottom:1.5px solid var(--line); }
  .brand { font-size:26px; font-weight:800; letter-spacing:-0.01em; }
  .mut { color:var(--mut); }
  .small { font-size:14px; }
  .status { display:flex; align-items:center; gap:10px; }
  .dot { width:10px; height:10px; display:inline-block; background:var(--ok); }
  .dot.off { background:var(--red); }
  nav.tabs { display:flex; flex-wrap:wrap; gap:4px 28px; padding-top:14px; border-bottom:1.5px solid var(--line); }
  nav.tabs a { padding:8px 0 12px; color:var(--mut); text-decoration:none; margin-bottom:-1.5px; border-bottom:3px solid transparent; }
  nav.tabs a.on { color:var(--ink); font-weight:700; border-bottom-color:var(--green); }
  .cols { display:flex; flex-wrap:wrap; gap:48px; padding:32px 0 96px; }
  .main { flex:999 1 600px; min-width:0; }
  .side { flex:1 1 380px; min-width:0; }
  .single { padding:32px 0 120px; max-width:900px; }
  h1 { margin:0; font-size:28px; font-weight:800; letter-spacing:-0.01em; }
  h2 { margin:0; font-size:24px; font-weight:800; padding-bottom:12px; border-bottom:3px solid var(--ink); }
  h3 { margin:28px 0 6px; font-size:18px; font-weight:800; }
  section + section { margin-top:48px; }
  .head { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:12px; }
  .head.rule { padding-bottom:12px; border-bottom:3px solid var(--ink); }
  .head.rule h2 { padding:0; border:0; }
  .btn { min-height:44px; padding:0 16px; border:1.5px solid var(--ink); background:transparent; color:var(--ink); font-weight:600; cursor:pointer; }
  .btn.solid { background:var(--ink); color:var(--bg); }
  .btn.go { border:none; background:var(--green); color:var(--bg); font-weight:700; min-height:48px; padding:0 20px; }
  .btn.alarm { border:none; background:var(--red); color:#F4F2EC; font-weight:700; min-height:48px; padding:0 20px; }
  .btn.stop { border-color:var(--red); color:var(--red2); font-weight:700; min-height:48px; }
  .btn.sq { width:56px; padding:0; display:inline-flex; align-items:center; justify-content:center; }
  .btn.ico { width:44px; height:44px; min-height:0; padding:0; border-color:#C9C5BA; display:inline-flex; align-items:center; justify-content:center; }
  .btn.link { border:none; text-decoration:underline; color:var(--green); font-weight:700; padding:0 10px; }
  .btn.del { border-color:#C9C5BA; color:var(--red2); padding:0 12px; }
  .btn[aria-pressed=true] { background:var(--ink); color:var(--bg); }
  .btn:disabled { opacity:.5; cursor:default; }
  .group { display:flex; flex-wrap:wrap; gap:6px; }
  .ctl { display:flex; flex-wrap:wrap; gap:24px 40px; margin-top:20px; }
  .lbl { font-size:14px; font-weight:600; color:var(--mut); margin-bottom:8px; }
  label.f { display:block; font-size:14px; font-weight:600; margin-top:16px; }
  input[type=text], input[type=url], input[type=number], input[type=password], input[type=date], input[type=time], select, textarea {
    display:block; width:100%; min-height:48px; margin-top:6px; padding:10px 12px; border:1.5px solid var(--field); background:#FFFFFF; color:var(--ink); border-radius:0;
  }
  textarea { resize:vertical; }
  textarea.code { min-height:320px; font-family:ui-monospace,Menlo,Consolas,monospace; font-size:13px; }
  .check { display:flex; align-items:flex-start; gap:10px; margin-top:14px; }
  .check input { width:22px; height:22px; margin:2px 0 0; accent-color:var(--red); flex:none; }
  .row { display:flex; align-items:center; gap:16px; padding:12px 0; border-bottom:1px solid var(--line); }
  .row .grow { flex:1; min-width:0; }
  .row.prow { flex-wrap:wrap; row-gap:8px; }
  .row.prow .grow { flex:1 1 180px; }
  .acts { display:flex; align-items:center; gap:8px; flex:none; margin-left:auto; }
  .row .name { font-weight:700; }
  .row .ell { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .row.dim .name, .row.dim .t { color:#6F6C64; }
  .sw { flex:none; position:relative; width:52px; height:32px; border-radius:16px; border:none; background:var(--off); cursor:pointer; padding:0; }
  .sw::after { content:''; position:absolute; top:4px; left:4px; width:24px; height:24px; border-radius:12px; background:#FFFFFF; transition:transform .2s ease; }
  .sw[aria-checked=true] { background:var(--green); }
  .sw[aria-checked=true]::after { transform:translateX(20px); }
  .preview { position:relative; width:100%; aspect-ratio:16/9; overflow:hidden; background:#141412; margin-top:16px; }
  .preview img { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; display:block; }
  [hidden] { display:none !important; }
  .preview .ph { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; text-align:center; padding:24px; color:#A39F94; font-size:18px; }
  .bar { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:12px 16px; background:var(--soft); margin-top:2px; }
  .thumb { flex:none; width:72px; height:48px; object-fit:cover; display:block; background:var(--soft); }
  .thumb.ph { display:flex; align-items:center; justify-content:center; font-size:12px; color:var(--mut); }
  .thumb.v { width:27px; height:48px; background:#141412; }
  .list-row { display:flex; gap:8px; align-items:flex-end; margin-top:8px; flex-wrap:wrap; }
  .list-row > .cell { flex:1 1 160px; min-width:0; }
  .list-row > .cell.narrow { flex:0 0 96px; }
  .list-row input { margin-top:0; }
  .list-row .cb { flex:0 0 auto; display:flex; align-items:center; gap:6px; min-height:48px; font-weight:600; }
  .list-row .cb input { width:22px; height:22px; accent-color:var(--red); }
  .grid2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:0 16px; }
  .pill { display:inline-block; margin:6px 6px 0 0; padding:4px 10px; background:var(--soft); font-size:14px; }
  .note { margin:14px 0 0; color:var(--mut); }
  .savebar { position:fixed; left:0; right:0; bottom:0; z-index:20; background:var(--ink); color:var(--bg); display:none; }
  .savebar.on { display:block; }
  .savebar .wrap { display:flex; align-items:center; justify-content:space-between; gap:16px; min-height:64px; }
  .savebar .btn { border-color:var(--bg); color:var(--bg); }
  .toast { position:fixed; left:50%; bottom:84px; transform:translateX(-50%); background:var(--green); color:var(--bg); padding:12px 18px; font-weight:700; opacity:0; transition:opacity .25s; pointer-events:none; z-index:30; max-width:90vw; }
  .toast.show { opacity:1; }
  .toast.err { background:var(--red2); }
  .login { max-width:420px; margin:12vh auto; padding:0 20px; }
  .ok { color:#2F6B44; }
  .bad { color:var(--red2); }
  .warn { color:var(--warn); }
  .imgs { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
  .imgs figure { margin:0; position:relative; width:96px; }
  .imgs img { width:96px; height:96px; object-fit:cover; display:block; }
  .imgs .btn { width:96px; min-height:36px; margin-top:4px; padding:0; }
  .sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
</style>
</head>
<body>
<div id="app"></div>
<div id="savebar" class="savebar" role="region" aria-label="Niezapisane zmiany"><div class="wrap"><span>Masz niezapisane zmiany.</span><span class="group"><button type="button" class="btn" data-action="discard">Cofnij</button><button type="button" class="btn solid" data-action="save" style="background:var(--bg);color:var(--ink)">Zapisz</button></span></div></div>
<div id="toast" class="toast" role="status" aria-live="polite"></div>
<script>
(function(){
  "use strict";
  var cfg = null;          // edytowany config
  var saved = null;        // ostatnia zapisana wersja (do "Cofnij")
  var meta = {};
  var news = null;         // stan aktualności z /api/news
  var screen = null;       // stan ekranu z /api/screen
  var view = 'ekran';
  var dirty = false;
  var annNote = '';
  var ttNote = { text:'Tytuł i miniaturę pobieramy z TikToka (oEmbed).', cls:'mut' };
  var timers = [];
  var app = document.getElementById('app');

  // ── Pomocnicze ───────────────────────────────────────────────────────────
  function toast(msg, isErr){
    var t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast show' + (isErr ? ' err' : '');
    clearTimeout(toast._t); toast._t = setTimeout(function(){ t.className = 'toast'; }, 2600);
  }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function api(path, opts){
    opts = opts || {};
    // X-Requested-With: serwer odrzuca POST bez tego nagłówka (ochrona CSRF).
    opts.headers = Object.assign({'Content-Type':'application/json','X-Requested-With':'gazetka'}, opts.headers || {});
    opts.credentials = 'same-origin';
    return fetch(path, opts).then(function(r){
      if (r.status === 401) { renderLogin(); throw new Error('unauth'); }
      return r.json().then(function(j){ if (!r.ok) throw new Error(j && j.error || ('HTTP ' + r.status)); return j; });
    });
  }
  function getPath(o, p){ return p.split('.').reduce(function(a, k){ return a == null ? undefined : a[k]; }, o); }
  function setPath(o, p, v){ var ks = p.split('.'); var last = ks.pop(); var t = ks.reduce(function(a, k){ if (a[k] == null) a[k] = {}; return a[k]; }, o); t[last] = v; }
  function clone(x){ return JSON.parse(JSON.stringify(x)); }
  function hhmm(d){ d = d || new Date(); return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0'); }
  function setDirty(v){ dirty = v; document.getElementById('savebar').className = 'savebar' + (v ? ' on' : ''); }
  var ARROW_L = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg>';
  var ARROW_R = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg>';
  var ARROW_U = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"></path></svg>';
  var ARROW_D = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>';

  // Zapis całego configu. Ekran dostaje go od razu (fs.watch / IPC).
  function commit(msg){
    return api('/api/config', { method:'POST', body: JSON.stringify(cfg) }).then(function(j){
      cfg = j.config; saved = clone(cfg); setDirty(false);
      if (msg) toast(msg);
      render();
    }).catch(function(e){ if (e.message !== 'unauth') toast('Błąd zapisu: ' + e.message, true); });
  }

  // ── Panele: nazwa, opis i przełącznik w cfg.tiles ────────────────────────
  var PANELS = {
    news:       ['Aktualności ze strony szkoły', '4 najnowsze wpisy, co drugi slajd', 'news'],
    ogloszenie: ['Ogłoszenie', 'Z formularza obok', 'announcements'],
    kalendarz:  ['Kalendarz szkolny', '5 najbliższych terminów: wydarzenia, święta, ferie', 'events'],
    instagram:  ['Instagram', 'Profil szkoły, 4 zdjęcia i QR', 'instagram'],
    odliczanie: ['Odliczanie', 'Dni do przerwy świątecznej, ferii, matur', 'counters'],
    tiktok:     ['TikTok', 'Ostatni dodany filmik, pionowo', 'tiktok'],
    slowo:      ['Słowo dnia', 'Z zakładki Treści', 'wordOfDay'],
    ciekawostka:['Czy wiesz, że', 'Ciekawostki o szkole i Rabce', 'fact'],
    okolica:    ['Zdjęcia z okolicy', 'Gorce i Rabka (wolne licencje) i zdjęcia z panelu', 'photos'],
    anagram:    ['Anagram', 'Litery układają się same', 'anagram'],
    urodziny:   ['Urodziny', 'Dziś i w ciągu 3 dni', 'birthdays'],
    qr:         ['Kody QR', 'Dowolne linki z zakładki Treści', 'qr']
  };
  function panelName(kind){ return (PANELS[kind] || [kind])[0]; }

  // ── Logowanie ────────────────────────────────────────────────────────────
  function renderLogin(){
    stopTimers();
    app.innerHTML =
      '<div class="login">'
      + '<div class="brand">Gazetka Górka</div><p class="mut" style="margin:4px 0 24px">Panel administratora</p>'
      + '<h2>Logowanie</h2>'
      + '<label class="f" for="pw">Hasło administratora</label>'
      + '<input id="pw" type="password" autocomplete="current-password" />'
      + '<button type="button" class="btn go" data-action="login" style="width:100%;margin-top:18px">Zaloguj</button>'
      + (location.protocol === 'https:' ? '' : '<p class="note small">Panel działa tylko w sieci szkoły. Ruch po HTTP jest nieszyfrowany, więc używaj silnego hasła (albo włącz HTTPS: ADMIN_TLS_CERT i ADMIN_TLS_KEY w .env).</p>')
      + '</div>';
    var pw = document.getElementById('pw');
    pw.focus();
    pw.addEventListener('keydown', function(e){ if (e.key === 'Enter') doLogin(); });
  }
  function doLogin(){
    var pw = document.getElementById('pw').value;
    api('/api/login', { method:'POST', body: JSON.stringify({ password: pw }) })
      .then(function(){ boot(); })
      .catch(function(e){ if (e.message !== 'unauth') toast(e.message || 'Błędne hasło', true); });
  }

  // ── Szkielet ─────────────────────────────────────────────────────────────
  var NAV = [['ekran','Ekran'],['ekran#ogloszenia','Ogłoszenia'],['ekran#aktualnosci','Aktualności'],['ekran#social','Social media'],['ekran#pasek','Pasek'],['dzwonki','Dzwonki'],['tresci','Treści'],['ustawienia','Ustawienia']];
  function shell(inner){
    var online = screen && screen.ageSeconds != null && screen.ageSeconds <= 20;
    var sig = screen ? (online ? 'Ekran online · sygnał ' + screen.ageSeconds + ' s temu' : 'Ekran nie odpowiada od ' + screen.ageSeconds + ' s') : 'Czekam na sygnał z ekranu';
    var nav = NAV.map(function(n){
      var on = n[0] === view && n[1] !== 'Ogłoszenia' && n[1] !== 'Aktualności' && n[1] !== 'Social media' && n[1] !== 'Pasek';
      return '<a href="#' + esc(n[0]) + '" data-nav="' + esc(n[0]) + '"' + (on ? ' class="on" aria-current="page"' : '') + '>' + esc(n[1]) + '</a>';
    }).join('');
    return '<div class="wrap">'
      + '<header class="top"><div><div class="brand">Gazetka Górka</div><div class="mut">Panel administratora' + (meta.school && meta.school.name ? ' · ' + esc(meta.school.name) : '') + '</div></div>'
      + '<div class="group" style="align-items:center;gap:20px"><div class="status" id="sig"><span class="dot' + (online ? '' : ' off') + '"></span><span>' + esc(sig) + '</span></div>'
      + '<button type="button" class="btn" data-action="logout">Wyloguj</button></div></header>'
      + '<nav class="tabs" aria-label="Sekcje panelu">' + nav + '</nav>'
      + inner + '</div>';
  }

  // ── Widok: Ekran ─────────────────────────────────────────────────────────
  function viewEkran(){
    var per = cfg.story.intervalSeconds;
    var paused = !!(screen && screen.paused);
    var order = cfg.panelOrder;
    var onCount = order.filter(function(id){ return cfg.tiles[PANELS[id][2]] !== false; }).length;
    var loop = '';
    if (screen && screen.slides) {
      var secs = screen.slides * (screen.perSeconds || per);
      loop = ' · ' + screen.slides + ' slajdów, pętla ' + (secs >= 60 ? Math.floor(secs / 60) + ' min' + (secs % 60 ? ' ' + (secs % 60) + ' s' : '') : secs + ' s');
    }
    var now = screen && screen.kind ? '<span>Teraz na ekranie: <strong>' + esc(panelName(screen.kind)) + '</strong>' + (screen.page ? ' · ' + esc(screen.page) : '') + (paused ? ' · <strong>pauza</strong>' : '') + '</span>' : '<span class="mut">Ekran jeszcze nie przysłał, co pokazuje.</span>';

    var rows = order.map(function(id, i){
      var p = PANELS[id]; var on = cfg.tiles[p[2]] !== false;
      return '<div class="row prow' + (on ? '' : ' dim') + '">'
        + '<button type="button" class="sw" role="switch" aria-checked="' + on + '" aria-label="Pokazuj panel: ' + esc(p[0]) + '" data-action="panel-toggle" data-id="' + id + '"></button>'
        + '<div class="grow"><div class="name">' + esc(p[0]) + '</div><div class="small mut">' + esc(p[1]) + '</div></div>'
        + '<span class="acts"><button type="button" class="btn link" data-action="show" data-id="' + id + '"' + (on ? '' : ' disabled') + '>Pokaż teraz</button>'
        + '<button type="button" class="btn ico" aria-label="Przesuń wyżej: ' + esc(p[0]) + '" data-action="panel-up" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + '>' + ARROW_U + '</button>'
        + '<button type="button" class="btn ico" aria-label="Przesuń niżej: ' + esc(p[0]) + '" data-action="panel-down" data-i="' + i + '"' + (i === order.length - 1 ? ' disabled' : '') + '>' + ARROW_D + '</button></span>'
        + '</div>';
    }).join('');

    var main = '<main class="main">'
      + '<section id="ekran" aria-labelledby="h-ekran"><div class="head"><h1 id="h-ekran">Podgląd ekranu</h1><div class="mut">To samo, co teraz widać na korytarzu</div></div>'
      + '<div class="preview"><img id="shot" alt="Podgląd ekranu na korytarzu" hidden><div class="ph" id="shot-ph">Łączę z ekranem…</div></div>'
      + '<div class="bar">' + now + '</div>'
      + '<div class="ctl"><div><div class="lbl">Slajdy</div><div class="group" role="group" aria-label="Przewijanie slajdów na ekranie">'
      + '<button type="button" class="btn sq" aria-label="Poprzedni slajd" data-action="prev">' + ARROW_L + '</button>'
      + '<button type="button" class="btn" aria-pressed="' + paused + '" data-action="pause">Pauza</button>'
      + '<button type="button" class="btn sq" aria-label="Następny slajd" data-action="next">' + ARROW_R + '</button></div></div>'
      + '<div><div class="lbl">Czas jednego slajdu</div><div class="group" role="group" aria-label="Czas jednego slajdu">'
      + [8, 10, 15, 20].map(function(x){ return '<button type="button" class="btn" style="min-width:56px" aria-pressed="' + (per === x) + '" data-action="per" data-v="' + x + '">' + x + ' s</button>'; }).join('')
      + '</div></div></div></section>'
      + '<section aria-labelledby="h-panele"><div class="head rule"><h2 id="h-panele">Panele na ekranie</h2><div class="mut">' + onCount + ' z ' + order.length + ' włączonych' + loop + '</div></div>'
      + rows
      + '<p class="note">Aktualności wskakują co drugi slajd, między pozostałe panele. Kolejność reszty ustawiasz strzałkami. Panel bez treści (np. Instagram bez nazwy konta) sam się pomija.</p></section>'
      + '</main>';

    var urgent = cfg.announcements.filter(function(a){ return a.urgent; });
    var anns = cfg.announcements.map(function(a, i){
      var parts = String(a.text).split(/\\r?\\n/);
      return '<div class="row"><div class="grow"><div class="name ell">' + (a.urgent ? '<span class="bad">Pilne · </span>' : '') + esc(parts[0]) + '</div>'
        + (parts.length > 1 ? '<div class="small mut ell">' + esc(parts.slice(1).join(' ')) + '</div>' : '') + '</div>'
        + '<button type="button" class="btn del" data-action="ann-del" data-i="' + i + '">Usuń</button></div>';
    }).join('');

    var side = '<aside class="side">'
      + '<section id="ogloszenia" aria-labelledby="h-ogl"><h2 id="h-ogl">Nowe ogłoszenie</h2>'
      + '<label class="f" for="ann-title">Tytuł (krótko, 3–4 słowa)</label><input id="ann-title" type="text" maxlength="80">'
      + '<label class="f" for="ann-body">Treść</label><textarea id="ann-body" rows="3" maxlength="400"></textarea>'
      + '<div class="check"><input id="ann-urgent" type="checkbox"><label for="ann-urgent"><strong>Pilne.</strong> Czerwony alarm na cały ekran, aż go wyłączysz.</label></div>'
      + '<div class="group" style="align-items:center;gap:12px;margin-top:18px"><button type="button" class="btn go" id="ann-pub" data-action="ann-publish">Pokaż na ekranie</button>'
      + (urgent.length ? '<button type="button" class="btn stop" data-action="alarm-off">Wyłącz alarm</button>' : '')
      + '<span class="mut" aria-live="polite">' + esc(annNote) + '</span></div>'
      + (anns ? '<h3>Na ekranie teraz</h3>' + anns : '')
      + '</section>'
      + '<section id="aktualnosci" aria-labelledby="h-akt"><h2 id="h-akt">Aktualności ze strony szkoły</h2>' + newsBlock() + '</section>'
      + '<section id="social" aria-labelledby="h-soc"><h2 id="h-soc">Social media</h2>' + socialBlock() + '</section>'
      + '<section id="pasek" aria-labelledby="h-pasek"><h2 id="h-pasek">Pasek na dole</h2>'
      + '<div class="row"><label for="lucky" class="grow name">Szczęśliwy numerek na dziś</label><input id="lucky" type="number" min="1" max="40" data-bind="luckyNumber" data-commit="1" value="' + esc(cfg.luckyNumber == null ? '' : cfg.luckyNumber) + '" style="width:96px;margin:0;font-size:20px;font-weight:700"></div>'
      + [['showLuckyNumber','Numerek'],['showWeather','Pogoda (Open-Meteo)']].map(function(t){
          var on = !!cfg.statusBar[t[0]];
          return '<div class="row"><div class="grow name">' + esc(t[1]) + '</div><button type="button" class="sw" role="switch" aria-checked="' + on + '" aria-label="Pokazuj na pasku: ' + esc(t[1]) + '" data-action="bar-toggle" data-k="' + t[0] + '"></button></div>';
        }).join('')
      + '<p class="note small">Puste pole numerka ukrywa go z paska.</p></section>'
      + '</aside>';
    return '<div class="cols">' + main + side + '</div>';
  }

  function newsBlock(){
    var head = '<p class="note">Źródło: strona szkoły (WordPress). Ekran sam pobiera nowe wpisy codziennie o 6:00 i przy starcie.</p>';
    var busy = news && news.syncing;
    var last = '';
    if (news) {
      if (news.lastError) last = '<span class="bad">' + esc(news.lastError) + '</span>';
      else if (news.lastSyncAt) last = 'Ostatnio: ' + new Date(news.lastSyncAt).toLocaleString('pl-PL', { day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit' }) + ' · ' + news.items.length + ' wpisów' + (news.newCount ? ', nowe: ' + news.newCount : '');
    }
    var html = head + '<div class="group" style="align-items:center;gap:12px;margin-top:14px"><button type="button" class="btn" data-action="news-sync"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Pobieram…' : 'Pobierz teraz') + '</button><span class="mut" aria-live="polite">' + last + '</span></div>';
    if (!news) return html + '<p class="note">Pobieranie aktualności jest wyłączone albo jeszcze trwa.</p>';
    var hidden = cfg.hiddenNews || [];
    var shownCount = 0;
    news.items.forEach(function(n){
      var isHidden = hidden.indexOf(n.id) >= 0;
      var shown = !isHidden && !n.imageOnly && shownCount < 4;
      if (shown) shownCount++;
      var d = /^(\\d{4})-(\\d{2})-(\\d{2})/.exec(n.date || '');
      var date = d ? (+d[3]) + '.' + d[2] : '';
      var why = n.imageOnly ? 'pominięty sam: wpis bez tekstu, tylko plakat' : isHidden ? 'ukryty' : shown ? 'na ekranie' : 'poza ekranem (pokazujemy 4 najnowsze)';
      var img = n.localImage ? '<img class="thumb" src="' + esc(n.localImage) + '" alt="">' : '<div class="thumb ph">' + (n.imageOnly ? 'plakat' : 'bez zdjęcia') + '</div>';
      html += '<div class="row' + (shown ? '' : ' dim') + '">' + img
        + '<div class="grow"><div class="t ell" style="font-weight:600">' + esc(n.title) + '</div><div class="small mut">' + esc(date) + ' · ' + esc(why) + '</div></div>'
        + (n.imageOnly ? '' : '<button type="button" class="sw" role="switch" aria-checked="' + !isHidden + '" aria-label="Pokazuj wpis: ' + esc(n.title) + '" data-action="news-toggle" data-id="' + n.id + '"></button>')
        + '</div>';
    });
    return html;
  }

  function socialBlock(){
    var ig = cfg.instagram; var tt = cfg.tiktok;
    var igStatus = !ig.handle
      ? '<span class="warn">Wpisz nazwę konta, inaczej panel Instagram się nie pokazuje.</span>'
      : ig.photos.length ? ig.photos.length + ' z 4 zdjęć wybranych w panelu.' : '<span class="warn">Bez wybranych zdjęć: na ekranie są zdjęcia z aktualności ze strony szkoły.</span>';
    var photos = ig.photos.map(function(p, i){
      return '<figure><img src="' + esc(p) + '" alt="Zdjęcie ' + (i + 1) + ' na Instagramie"><button type="button" class="btn del" data-action="ig-del" data-i="' + i + '">Usuń</button></figure>';
    }).join('');
    var vids = tt.videos.map(function(v, i){
      return '<div class="row">' + (v.thumbnail ? '<img class="thumb v" src="' + esc(v.thumbnail) + '" alt="" style="object-fit:cover">' : '<div class="thumb v"></div>')
        + '<div class="grow"><div class="ell" style="font-weight:600">' + esc(v.title) + '</div><div class="small mut ell">' + (i === 0 ? 'na ekranie · ' : '') + esc(v.url) + '</div></div>'
        + '<button type="button" class="btn del" data-action="tt-del" data-i="' + i + '">Usuń</button></div>';
    }).join('');
    return '<div style="padding:16px 0;border-bottom:1px solid var(--line)">'
      + '<div class="name" style="font-weight:700">Instagram</div><div class="small" style="margin-top:2px">' + igStatus + '</div>'
      + '<label class="f" for="ig-handle">Nazwa konta (bez @)</label><input id="ig-handle" type="text" data-bind="instagram.handle" data-commit="1" value="' + esc(ig.handle) + '" placeholder="np. gorka_oficjalnie" autocomplete="off">'
      + '<label class="f" for="ig-cap">Opis pod nazwą (opcjonalnie)</label><input id="ig-cap" type="text" data-bind="instagram.caption" data-commit="1" maxlength="140" value="' + esc(ig.caption) + '" placeholder="Zdjęcia z wycieczek, zawodów i akademii.">'
      + '<div class="lbl" style="margin-top:16px">Zdjęcia na slajdzie (do 4)</div>'
      + '<div class="imgs">' + photos + '</div>'
      + (ig.photos.length < 4 ? '<div class="group" style="margin-top:10px;align-items:center"><label class="sr" for="ig-file">Zdjęcie na Instagram</label><input id="ig-file" type="file" accept="image/jpeg,image/png,image/webp" style="min-height:44px;max-width:100%"><button type="button" class="btn" data-action="ig-upload">Dodaj zdjęcie</button></div>' : '')
      + '<p class="note small">Oficjalne API Instagrama wymaga konta firmowego i logowania szkoły, więc zdjęcia wybierasz tutaj. Kod QR na slajdzie prowadzi do profilu.</p>'
      + '</div>'
      + '<div style="padding:16px 0">'
      + '<label class="f" for="tt-url" style="margin-top:0;font-size:16px;font-weight:700">TikTok · wklej link do filmiku</label>'
      + '<div style="display:flex;gap:8px;margin-top:8px"><input id="tt-url" type="url" inputmode="url" placeholder="https://www.tiktok.com/@…/video/…" style="flex:1;min-width:0;margin:0">'
      + '<button type="button" class="btn" data-action="tt-add" style="flex:none;min-height:48px;font-weight:700">Dodaj</button></div>'
      + '<div class="small ' + esc(ttNote.cls) + '" style="margin-top:6px" aria-live="polite">' + esc(ttNote.text) + '</div>'
      + '<label class="f" for="tt-handle">Nazwa konta (bez @, do podpisu)</label><input id="tt-handle" type="text" data-bind="tiktok.handle" data-commit="1" value="' + esc(tt.handle) + '" autocomplete="off">'
      + vids + '</div>';
  }

  // ── Edytor listy (Dzwonki, Treści) ───────────────────────────────────────
  function listEditor(listKey, columns, makeEmpty){
    var items = getPath(cfg, listKey) || [];
    var html = '<div data-list="' + esc(listKey) + '">';
    items.forEach(function(it, i){
      html += '<div class="list-row">';
      columns.forEach(function(col){
        var val = col.string ? it : it[col.prop];
        if (col.type === 'checkbox') {
          html += '<label class="cb"><input type="checkbox" data-li="' + i + '" data-prop="' + col.prop + '"' + (val ? ' checked' : '') + '> ' + esc(col.label) + '</label>';
        } else {
          html += '<div class="cell' + (col.narrow ? ' narrow' : '') + '"><input type="' + (col.type || 'text') + '" aria-label="' + esc(col.label) + '" placeholder="' + esc(col.label) + '" data-li="' + i + '" ' + (col.string ? 'data-str="1"' : 'data-prop="' + col.prop + '"') + ' value="' + esc(val) + '"></div>';
        }
      });
      html += '<button type="button" class="btn del" data-del="' + i + '" style="min-height:48px">Usuń</button></div>';
    });
    html += '<button type="button" class="btn" data-add="1" style="margin-top:10px">+ Dodaj</button></div>';
    var el = document.createElement('div');
    el.innerHTML = html;
    var c = el.firstChild;
    c.addEventListener('input', function(e){
      var t = e.target; var i = t.getAttribute('data-li'); if (i == null) return; i = +i;
      var list = getPath(cfg, listKey);
      if (t.getAttribute('data-str')) { list[i] = t.value; setDirty(true); return; }
      var prop = t.getAttribute('data-prop');
      list[i][prop] = t.type === 'checkbox' ? t.checked : (t.type === 'number' ? (t.value === '' ? '' : +t.value) : t.value);
      setDirty(true);
    });
    c.addEventListener('change', function(e){ var t = e.target; if (t.type === 'checkbox' && t.getAttribute('data-li') != null) { getPath(cfg, listKey)[+t.getAttribute('data-li')][t.getAttribute('data-prop')] = t.checked; setDirty(true); } });
    c.addEventListener('click', function(e){
      var t = e.target.closest('button'); if (!t) return;
      if (t.getAttribute('data-add')) { getPath(cfg, listKey).push(makeEmpty()); setDirty(true); render(); }
      else if (t.getAttribute('data-del') != null) { getPath(cfg, listKey).splice(+t.getAttribute('data-del'), 1); setDirty(true); render(); }
    });
    return c;
  }
  function field(label, path, type, extra){
    var v = getPath(cfg, path); if (v == null) v = '';
    var id = 'f-' + path.replace(/\\./g, '-');
    return '<label class="f" for="' + id + '">' + esc(label) + '</label><input id="' + id + '" type="' + (type || 'text') + '" data-bind="' + path + '"' + (type === 'number' ? ' data-num="1"' : '') + (extra || '') + ' value="' + esc(v) + '">';
  }
  function mount(html, lists){
    var host = document.createElement('div'); host.className = 'single'; host.innerHTML = html;
    (lists || []).forEach(function(l){ var slot = host.querySelector('[data-slot="' + l[0] + '"]'); if (slot) slot.appendChild(listEditor(l[0], l[1], l[2])); });
    return host;
  }

  // ── Widok: Dzwonki ───────────────────────────────────────────────────────
  var dzDay = '1';
  function viewDzwonki(){
    var days = [['1','Poniedziałek'],['2','Wtorek'],['3','Środa'],['4','Czwartek'],['5','Piątek'],['6','Sobota'],['7','Niedziela']];
    if (!cfg.schedule[dzDay]) cfg.schedule[dzDay] = [];
    var html = '<section><h2>Plan dzwonków</h2>'
      + '<p class="note">Przerwy liczą się same z luk między lekcjami. Luka co najmniej tak długa jak próg niżej to długa przerwa.</p>'
      + '<div class="group" role="group" aria-label="Dzień tygodnia" style="margin-top:16px">' + days.map(function(d){ return '<button type="button" class="btn" aria-pressed="' + (dzDay === d[0]) + '" data-action="day" data-v="' + d[0] + '">' + d[1] + '</button>'; }).join('') + '</div>'
      + '<div data-slot="schedule.' + dzDay + '" style="margin-top:12px"></div>'
      + field('Próg długiej przerwy (minuty)', 'longBreakMinutes', 'number')
      + '<p class="note small">Nazwy przedmiotów (pole lessonNames) ustawisz w Ustawienia → JSON. Bez nich pasek pokazuje „Lekcja N”.</p></section>';
    return mount(html, [['schedule.' + dzDay, [{prop:'nr',label:'Nr',type:'number',narrow:true},{prop:'start',label:'Start HH:MM',type:'time'},{prop:'koniec',label:'Koniec HH:MM',type:'time'}], function(){ return { nr: (cfg.schedule[dzDay] || []).length + 1, start:'08:00', koniec:'08:45' }; }]]);
  }

  // ── Widok: Treści ────────────────────────────────────────────────────────
  function viewTresci(){
    var w = cfg.wordOfDay || { word:'', definition:'' };
    var html = '<section><h2>Ogłoszenia</h2><p class="note">Pierwsza linia to tytuł, reszta to opis. „Pilne” daje czerwony alarm na cały ekran.</p><div data-slot="announcements"></div></section>'
      + '<section><h2>Wydarzenia (kalendarz)</h2><div data-slot="events"></div></section>'
      + '<section><h2>Okresy wolne (ferie, przerwy)</h2><div data-slot="freePeriods"></div></section>'
      + '<section><h2>Święta i dni wolne</h2><div data-slot="holidays"></div></section>'
      + '<section><h2>Słowo dnia</h2>'
      + '<label class="f" for="w-word">Słowo</label><input id="w-word" type="text" data-bind="wordOfDay.word" value="' + esc(w.word) + '">'
      + '<label class="f" for="w-def">Definicja</label><input id="w-def" type="text" data-bind="wordOfDay.definition" value="' + esc(w.definition) + '"></section>'
      + '<section><h2>Ciekawostki („Czy wiesz, że”)</h2><div data-slot="facts"></div></section>'
      + '<section><h2>Anagramy</h2><div data-slot="anagrams"></div></section>'
      + '<section><h2>Urodziny</h2><div data-slot="birthdays"></div></section>'
      + '<section><h2>Kody QR</h2><div data-slot="qrCodes"></div></section>'
      + '<section><h2>Zdjęcia z życia szkoły</h2><p class="note">Pokazują się obok zdjęć okolicy w panelu „Zdjęcia z okolicy”.</p>'
      + '<div class="group" style="margin-top:12px;align-items:center"><label class="sr" for="photo-file">Zdjęcie</label><input id="photo-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" style="min-height:44px;max-width:100%"><button type="button" class="btn" data-action="photo-upload">Wyślij</button></div>'
      + '<div data-slot="photos"></div></section>';
    return mount(html, [
      ['announcements', [{prop:'text',label:'Tytuł, nowa linia, opis'},{prop:'urgent',label:'Pilne',type:'checkbox'}], function(){ return { id:'a' + Date.now(), text:'', urgent:false }; }],
      ['events', [{prop:'name',label:'Nazwa'},{prop:'date',label:'Data',type:'date'},{prop:'time',label:'Godzina',type:'time'}], function(){ return { name:'', date:'', time:'' }; }],
      ['freePeriods', [{prop:'name',label:'Nazwa, np. Ferie zimowe'},{prop:'from',label:'Od',type:'date'},{prop:'to',label:'Do',type:'date'}], function(){ return { name:'', from:'', to:'' }; }],
      ['holidays', [{prop:'date',label:'Data',type:'date'},{prop:'name',label:'Nazwa'}], function(){ return { date:'', name:'' }; }],
      ['facts', [{string:true,label:'Ciekawostka'}], function(){ return ''; }],
      ['anagrams', [{prop:'answer',label:'Hasło'},{prop:'hint',label:'Podpowiedź'}], function(){ return { answer:'', hint:'' }; }],
      ['birthdays', [{prop:'name',label:'Imię (klasa)'},{prop:'date',label:'MM-DD',narrow:true}], function(){ return { name:'', date:'01-01' }; }],
      ['qrCodes', [{prop:'label',label:'Etykieta'},{prop:'url',label:'Adres https://'},{prop:'enabled',label:'Wł.',type:'checkbox'}], function(){ return { label:'', url:'https://', enabled:true }; }],
      ['photos', [{string:true,label:'Adres lub /uploads/…'}], function(){ return ''; }]
    ]);
  }

  // ── Widok: Ustawienia ────────────────────────────────────────────────────
  function viewUstawienia(){
    var urls = (meta.adminUrls || []).map(function(u){ return '<span class="pill">' + esc(u) + '</span>'; }).join('');
    var html = '<section><h2>Ważne daty (odliczanie)</h2><div class="grid2">'
      + field('Początek ferii zimowych', 'importantDates.winterBreakStart', 'date')
      + field('Początek matur', 'importantDates.maturaStart', 'date')
      + field('Koniec roku szkolnego', 'importantDates.schoolYearEnd', 'date')
      + field('Początek wakacji', 'importantDates.summerBreakStart', 'date') + '</div>'
      + field('Link do pełnego kalendarza (QR na slajdzie kalendarza, puste = bez QR)', 'calendarUrl', 'url') + '</section>'
      + '<section><h2>Pogoda</h2><div class="grid2">'
      + field('Nazwa miejsca', 'location.label') + field('Strefa czasowa', 'location.timezone')
      + field('Szerokość geograficzna', 'location.latitude', 'number', ' step="0.0001"') + field('Długość geograficzna', 'location.longitude', 'number', ' step="0.0001"') + '</div></section>'
      + '<section><h2>Noc</h2><div class="check" style="accent-color:var(--green)"><input id="th-auto" type="checkbox" data-bind="theme.auto" data-bool="1"' + (cfg.theme.auto ? ' checked' : '') + ' style="accent-color:var(--green)"><label for="th-auto">Przygaszaj ekran nocą (mniej światła i mniejsze ryzyko wypalenia).</label></div><div class="grid2">'
      + field('Przygaszony od godziny', 'theme.darkAfterHour', 'number', ' min="0" max="23"') + field('Jasny od godziny', 'theme.lightAfterHour', 'number', ' min="0" max="23"') + '</div></section>'
      + '<section><h2>Hasło administratora</h2><p class="note">Nowy hash bcrypt zapisuje się do pliku .env. Hasło nigdy nie jest przechowywane jawnie. Po zmianie inne sesje są wylogowane.</p>'
      + '<label class="f" for="curpw">Obecne hasło</label><input id="curpw" type="password" autocomplete="current-password">'
      + '<label class="f" for="newpw">Nowe hasło (min. 12 znaków)</label><input id="newpw" type="password" autocomplete="new-password">'
      + '<button type="button" class="btn solid" data-action="password" style="margin-top:16px">Zmień hasło</button></section>'
      + '<section><h2>Dostęp do panelu</h2><p class="note">Adresy panelu w sieci szkoły:</p><div>' + urls + '</div>'
      + '<p class="note">Nie wystawiaj panelu na publiczny internet. HTTP w sieci szkoły jest nieszyfrowany.</p></section>'
      + '<section><h2>Zaawansowane: cały config (JSON)</h2><p class="note">Wszystkie pola, m.in. lessonNames. „Wczytaj” podmienia formularze, a potem zapisz zmiany.</p>'
      + '<label class="sr" for="json">Config JSON</label><textarea id="json" class="code">' + esc(JSON.stringify(cfg, null, 2)) + '</textarea>'
      + '<button type="button" class="btn" data-action="json-apply" style="margin-top:10px">Wczytaj JSON</button></section>';
    return mount(html);
  }

  // ── Render ───────────────────────────────────────────────────────────────
  function render(){
    if (!cfg) return;
    var scrollY = window.scrollY;
    var keep = document.activeElement && document.activeElement.id;
    if (view === 'ekran') {
      app.innerHTML = shell(viewEkran());
      paintShot();
    } else {
      app.innerHTML = shell('');
      var builder = { dzwonki: viewDzwonki, tresci: viewTresci, ustawienia: viewUstawienia }[view];
      app.firstChild.appendChild(builder());
    }
    window.scrollTo(0, scrollY);
    if (keep) { var el = document.getElementById(keep); if (el && el.focus) el.focus(); }
  }

  // Podgląd: zrzut ekranu z kiosku co 2,5 s, tylko gdy karta jest widoczna.
  var shotUrl = null; var shotOk = false;
  function paintShot(){
    var img = document.getElementById('shot'); var ph = document.getElementById('shot-ph');
    if (!img) return;
    if (shotUrl && shotOk) { img.src = shotUrl; img.hidden = false; ph.hidden = true; }
  }
  function refreshShot(){
    if (view !== 'ekran' || document.hidden) return;
    fetch('/api/screen.jpg?t=' + Date.now(), { credentials:'same-origin' }).then(function(r){
      if (!r.ok) throw new Error(String(r.status));
      return r.blob();
    }).then(function(b){
      if (shotUrl) URL.revokeObjectURL(shotUrl);
      shotUrl = URL.createObjectURL(b); shotOk = true; paintShot();
    }).catch(function(){
      shotOk = false;
      var img = document.getElementById('shot'); var ph = document.getElementById('shot-ph');
      if (img) { img.hidden = true; ph.hidden = false; ph.textContent = 'Podgląd niedostępny. Sprawdź, czy aplikacja gazetki działa na komputerze przy ekranie.'; }
    });
  }
  function refreshScreen(){
    api('/api/screen').then(function(j){
      var before = JSON.stringify(screen);
      screen = j.screen;
      if (JSON.stringify(screen) === before) return;
      // bez pełnego przerysowania (nie gubimy wpisywanego tekstu): tylko sygnał i opis
      var sig = document.getElementById('sig');
      if (sig) {
        var online = screen && screen.ageSeconds <= 20;
        sig.innerHTML = '<span class="dot' + (online ? '' : ' off') + '"></span><span>' + esc(screen ? (online ? 'Ekran online · sygnał ' + screen.ageSeconds + ' s temu' : 'Ekran nie odpowiada od ' + screen.ageSeconds + ' s') : 'Czekam na sygnał z ekranu') + '</span>';
      }
      if (view === 'ekran' && !isTyping()) render();
    }).catch(function(){});
  }
  function isTyping(){ var a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && a.type !== 'checkbox'; }
  function loadNews(){ return api('/api/news').then(function(j){ news = j.news; }).catch(function(){ news = null; }); }
  function stopTimers(){ timers.forEach(clearInterval); timers = []; }
  function startTimers(){
    stopTimers();
    refreshScreen(); refreshShot();
    timers.push(setInterval(refreshScreen, 3000));
    timers.push(setInterval(refreshShot, 2500));
  }

  // ── Akcje (jeden handler kliknięć) ───────────────────────────────────────
  function screenCmd(body, okMsg){
    return api('/api/screen', { method:'POST', body: JSON.stringify(body) }).then(function(){ if (okMsg) toast(okMsg); setTimeout(refreshShot, 1300); setTimeout(refreshScreen, 400); }).catch(function(e){ if (e.message !== 'unauth') toast(e.message, true); });
  }
  function upload(inputId, done){
    var f = document.getElementById(inputId);
    if (!f || !f.files || !f.files[0]) { toast('Wybierz plik ze zdjęciem', true); return; }
    var fd = new FormData(); fd.append('photo', f.files[0]);
    fetch('/api/upload', { method:'POST', body: fd, credentials:'same-origin', headers:{ 'X-Requested-With':'gazetka' } })
      .then(function(r){ return r.json(); })
      .then(function(j){ if (j.url) done(j.url); else toast(j.error || 'Błąd wysyłania', true); })
      .catch(function(){ toast('Błąd wysyłania', true); });
  }
  var ACTIONS = {
    login: doLogin,
    logout: function(){ api('/api/logout', { method:'POST' }).then(renderLogin).catch(renderLogin); },
    save: function(){ commit('Zapisano. Ekran już pokazuje zmiany.'); },
    discard: function(){ cfg = clone(saved); setDirty(false); render(); },
    prev: function(){ screenCmd({ action:'prev' }); },
    next: function(){ screenCmd({ action:'next' }); },
    pause: function(){ var p = !!(screen && screen.paused); if (screen) screen.paused = !p; screenCmd({ action: p ? 'resume' : 'pause' }, p ? 'Rotacja wznowiona' : 'Ekran zatrzymany na tym slajdzie'); render(); },
    per: function(b){ cfg.story.intervalSeconds = +b.getAttribute('data-v'); commit('Slajd trwa teraz ' + cfg.story.intervalSeconds + ' s'); },
    show: function(b){ screenCmd({ action:'show', panel: b.getAttribute('data-id') }, 'Ekran przełączony'); },
    'panel-toggle': function(b){ var k = PANELS[b.getAttribute('data-id')][2]; cfg.tiles[k] = cfg.tiles[k] === false; commit(); },
    'panel-up': function(b){ var i = +b.getAttribute('data-i'); var o = cfg.panelOrder; if (i > 0) { var t = o[i]; o[i] = o[i - 1]; o[i - 1] = t; commit(); } },
    'panel-down': function(b){ var i = +b.getAttribute('data-i'); var o = cfg.panelOrder; if (i < o.length - 1) { var t = o[i]; o[i] = o[i + 1]; o[i + 1] = t; commit(); } },
    'bar-toggle': function(b){ var k = b.getAttribute('data-k'); cfg.statusBar[k] = !cfg.statusBar[k]; commit(); },
    'ann-publish': function(){
      var title = document.getElementById('ann-title').value.trim();
      var body = document.getElementById('ann-body').value.trim();
      var urgent = document.getElementById('ann-urgent').checked;
      if (!title) { annNote = 'Wpisz tytuł, zanim opublikujesz.'; render(); document.getElementById('ann-title').focus(); return; }
      cfg.announcements.unshift({ id: 'a' + Date.now(), text: body ? title + '\\n' + body : title, urgent: urgent });
      if (!urgent) cfg.tiles.announcements = true;
      annNote = (urgent ? 'Alarm włączony o ' : 'Na ekranie od ') + hhmm();
      commit(urgent ? 'Alarm na całym ekranie' : 'Ogłoszenie dodane').then(function(){ if (!urgent) screenCmd({ action:'show', panel:'ogloszenie' }); });
    },
    'alarm-off': function(){ cfg.announcements.forEach(function(a){ a.urgent = false; }); annNote = 'Alarm wyłączony o ' + hhmm(); commit('Alarm wyłączony'); },
    'ann-del': function(b){ cfg.announcements.splice(+b.getAttribute('data-i'), 1); commit('Ogłoszenie usunięte'); },
    'news-sync': function(){
      if (news) news.syncing = true; render();
      api('/api/news/sync', { method:'POST', body:'{}' }).then(function(j){ news = j.news; render(); toast(news && news.lastError ? 'Nie udało się pobrać' : 'Pobrano aktualności', !!(news && news.lastError)); })
        .catch(function(e){ if (news) news.syncing = false; render(); if (e.message !== 'unauth') toast(e.message, true); });
    },
    'news-toggle': function(b){ var id = +b.getAttribute('data-id'); var h = cfg.hiddenNews; var i = h.indexOf(id); if (i >= 0) h.splice(i, 1); else h.push(id); commit(); },
    'ig-upload': function(){ upload('ig-file', function(url){ cfg.instagram.photos.push(url); commit('Zdjęcie dodane'); }); },
    'ig-del': function(b){ cfg.instagram.photos.splice(+b.getAttribute('data-i'), 1); commit(); },
    'tt-add': function(){
      var u = document.getElementById('tt-url').value.trim();
      if (!/^https:\\/\\/(www\\.|vm\\.|vt\\.|m\\.)?tiktok\\.com\\//i.test(u)) { ttNote = { text:'To nie wygląda na link do TikToka.', cls:'bad' }; render(); return; }
      ttNote = { text:'Pobieram dane filmiku…', cls:'mut' }; render();
      api('/api/tiktok', { method:'POST', body: JSON.stringify({ url: u }) }).then(function(j){
        cfg = j.config; saved = clone(cfg); setDirty(false);
        ttNote = j.warning ? { text:'Dodano. ' + j.warning, cls:'warn' } : { text:'Dodano. Pojawi się w panelu TikTok przy następnym okrążeniu.', cls:'ok' };
        render();
      }).catch(function(e){ if (e.message !== 'unauth') { ttNote = { text: e.message, cls:'bad' }; render(); } });
    },
    'tt-del': function(b){ cfg.tiktok.videos.splice(+b.getAttribute('data-i'), 1); commit(); },
    day: function(b){ dzDay = b.getAttribute('data-v'); render(); },
    'photo-upload': function(){ upload('photo-file', function(url){ cfg.photos.push(url); commit('Zdjęcie dodane'); }); },
    password: function(){
      var cur = document.getElementById('curpw'); var nw = document.getElementById('newpw');
      if (nw.value.length < 12) { toast('Hasło musi mieć min. 12 znaków', true); return; }
      api('/api/password', { method:'POST', body: JSON.stringify({ currentPassword: cur.value, newPassword: nw.value }) })
        .then(function(){ cur.value = ''; nw.value = ''; toast('Hasło zmienione, inne sesje wylogowane'); })
        .catch(function(e){ if (e.message !== 'unauth') toast(e.message, true); });
    },
    'json-apply': function(){
      try { cfg = JSON.parse(document.getElementById('json').value); setDirty(true); render(); toast('Wczytano. Kliknij Zapisz, żeby zapisać.'); }
      catch (e) { toast('Błąd JSON: ' + e.message, true); }
    }
  };

  document.addEventListener('click', function(e){
    var nav = e.target.closest && e.target.closest('[data-nav]');
    if (nav) {
      var parts = nav.getAttribute('data-nav').split('#');
      e.preventDefault();
      if (view !== parts[0]) { view = parts[0]; render(); window.scrollTo(0, 0); }
      if (parts[1]) { var target = document.getElementById(parts[1]); if (target) target.scrollIntoView({ behavior:'smooth', block:'start' }); }
      return;
    }
    var b = e.target.closest && e.target.closest('[data-action]');
    if (b && !b.disabled && ACTIONS[b.getAttribute('data-action')]) ACTIONS[b.getAttribute('data-action')](b);
  });

  // Pola proste (data-bind): zmiana w cfg; z data-commit zapis od razu, inaczej pasek "Zapisz".
  function readBind(t){
    var path = t.getAttribute('data-bind');
    var v;
    if (t.getAttribute('data-bool')) v = t.checked;
    else if (t.getAttribute('data-num')) v = t.value === '' ? 0 : +t.value;
    else if (path === 'luckyNumber') v = t.value === '' ? null : (isNaN(+t.value) ? t.value : +t.value);
    else v = t.value;
    if (path.indexOf('wordOfDay.') === 0 && !cfg.wordOfDay) cfg.wordOfDay = { word:'', definition:'' };
    setPath(cfg, path, v);
  }
  document.addEventListener('input', function(e){
    var t = e.target; if (!t.getAttribute || !t.getAttribute('data-bind')) return;
    readBind(t);
    if (!t.getAttribute('data-commit')) setDirty(true);
  });
  document.addEventListener('change', function(e){
    var t = e.target; if (!t.getAttribute || !t.getAttribute('data-bind')) return;
    readBind(t);
    if (t.getAttribute('data-commit')) commit('Zapisano');
    else setDirty(true);
  });
  window.addEventListener('beforeunload', function(e){ if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  function boot(){
    Promise.all([ api('/api/me'), api('/api/config'), loadNews() ]).then(function(res){
      meta = res[0]; cfg = res[1].config; saved = clone(cfg);
      var h = (location.hash || '').slice(1);
      if (h === 'dzwonki' || h === 'tresci' || h === 'ustawienia') view = h;
      render(); startTimers();
    }).catch(function(e){ if (e.message !== 'unauth') renderLogin(); });
  }

  api('/api/me').then(function(m){ if (m && m.authenticated) boot(); else renderLogin(); }).catch(function(){ renderLogin(); });
})();
</script>
</body>
</html>`;
}
