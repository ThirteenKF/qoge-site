/* MARS-OS 98 — a tiny late-90s desktop inside the CRT monitor of the Tokenomics block on qoge.fun (#qmon).
   Windows (move / minimise / maximise / close), Start menu, taskbar, desktop icons, chart.exe (the page's
   live QOGE price chart = the template window .fh-win), SWAP.EXE (QUAI <-> QOGE through the Quainance router),
   LAUNCH.EXE (burn QOGE to fuel a rocket that never escapes Mars), Minesweeper, MarsAmp, Notepad, My Computer.
   Everything here is original: no third-party logos, skins or music. The page template re-renders
   its own markup, so this file only lives inside the empty #m98 box and re-mounts itself if it is wiped. */
(function () {
  'use strict';
  var RU = function () { try { var l = localStorage.getItem('qoge-lang'); if (l) return l === 'ru'; } catch (e) {} return /^ru/i.test(document.documentElement.lang || navigator.language || ''); };
  var TX = {
    ru: { start: 'Пуск', prog: 'Программы', games: 'Игры', docs: 'Документы', site: 'Сайт QOGE', run: 'chart.exe', off: 'Завершение работы…',
      pc: 'Мой компьютер', hub: 'График QOGE', amp: 'MarsAmp', ms: 'Сапёр', note: 'Блокнот', bin: 'Корзина', miner: 'Майнер Fuel', disk: 'Диск C: (MARS-BASE)',
      tap: 'Нажми, чтобы войти', exit: 'Выйти', d7: '7 дней',
      offT: 'Теперь питание компьютера можно отключить.', offS: 'Нажми, чтобы включить снова', binE: 'Корзина пуста. Здесь могли бы лежать rug-токены — проверяй их в Rug Radar.',
      file: 'Файл', edit: 'Правка', view: 'Вид', help: '?', lvl: ['Новичок', 'Любитель', 'Профессионал'], win: 'Победа!', obj: 'объектов: ', open: 'Открыть', loading: 'Загрузка…',
      scr: 'Скринер', rug: 'Rug Radar', res: 'Research', news: 'Новости', rigs: 'QOGE RIGS (NFT)', dc: 'Discord', x: 'X (Twitter)', tg: 'Telegram' },
    en: { start: 'Start', prog: 'Programs', games: 'Games', docs: 'Documents', site: 'QOGE site', run: 'chart.exe', off: 'Shut Down…',
      pc: 'My Computer', hub: 'QOGE chart', amp: 'MarsAmp', ms: 'Minesweeper', note: 'Notepad', bin: 'Recycle Bin', miner: 'Fuel miner', disk: 'Drive C: (MARS-BASE)',
      tap: 'Tap to enter', exit: 'Exit', d7: '7 days',
      offT: 'It is now safe to turn off your computer.', offS: 'Click to switch it on again', binE: 'The Recycle Bin is empty. Rug tokens would belong here: check them in Rug Radar.',
      file: 'File', edit: 'Edit', view: 'View', help: '?', lvl: ['Beginner', 'Intermediate', 'Expert'], win: 'You win!', obj: 'objects: ', open: 'Open', loading: 'Loading…',
      scr: 'Screener', rug: 'Rug Radar', res: 'Research', news: 'News', rigs: 'QOGE RIGS (NFT)', dc: 'Discord', x: 'X (Twitter)', tg: 'Telegram' }
  };
  function t(k) { return (RU() ? TX.ru : TX.en)[k]; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- original pixel-style icons (SVG) ----------
  var I = {
    pc: '<svg viewBox="0 0 32 32"><rect x="5" y="3" width="22" height="17" fill="#e8e0c8" stroke="#000"/><rect x="8" y="6" width="16" height="11" fill="#008080" stroke="#404040"/><rect x="9" y="7" width="6" height="2" fill="#7fffd4"/><rect x="10" y="20" width="12" height="3" fill="#cfc6ab" stroke="#000"/><rect x="4" y="23" width="24" height="6" fill="#e8e0c8" stroke="#000"/><rect x="22" y="25" width="3" height="1" fill="#3c3"/></svg>',
    cmd: '<svg viewBox="0 0 32 32"><rect x="3" y="5" width="26" height="22" fill="#000" stroke="#c0c0c0"/><rect x="3" y="5" width="26" height="4" fill="#000080"/><text x="6" y="20" font-family="monospace" font-size="8" fill="#ffb000">C:\\&gt;</text><rect x="19" y="17" width="5" height="3" fill="#ffb000"/></svg>',
    amp: '<svg viewBox="0 0 32 32"><rect x="2" y="7" width="28" height="18" rx="2" fill="#22232b" stroke="#9fa1b5"/><rect x="5" y="10" width="11" height="6" fill="#000"/><path d="M6 15h2v-3h2v3h2v-4h2v4" stroke="#0e0" fill="none"/><path d="M20 10l6 4-6 4z" fill="#e3b23c"/><rect x="5" y="19" width="22" height="3" fill="#5b5d6e"/></svg>',
    ms: '<svg viewBox="0 0 32 32"><circle cx="16" cy="17" r="8" fill="#000"/><path d="M16 5v24M4 17h24M8 9l16 16M24 9L8 25" stroke="#000" stroke-width="2"/><rect x="12" y="13" width="3" height="3" fill="#fff"/></svg>',
    note: '<svg viewBox="0 0 32 32"><rect x="6" y="3" width="20" height="26" fill="#fff" stroke="#000"/><rect x="6" y="3" width="20" height="4" fill="#4aa3df" stroke="#000"/><path d="M9 11h14M9 15h14M9 19h14M9 23h9" stroke="#808080"/></svg>',
    bin: '<svg viewBox="0 0 32 32"><path d="M8 9h16l-2 19H10z" fill="#c0c0c0" stroke="#000"/><rect x="6" y="6" width="20" height="3" fill="#dfdfdf" stroke="#000"/><path d="M12 12v13M16 12v13M20 12v13" stroke="#808080"/></svg>',
    disk: '<svg viewBox="0 0 32 32"><rect x="3" y="11" width="26" height="12" fill="#c0c0c0" stroke="#000"/><rect x="5" y="17" width="12" height="2" fill="#404040"/><rect x="24" y="17" width="3" height="2" fill="#0c0"/></svg>',
    web: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#1084d0" stroke="#000"/><path d="M4 16h24M16 4c-6 6-6 18 0 24M16 4c6 6 6 18 0 24M7 9c6 3 12 3 18 0M7 23c6-3 12-3 18 0" stroke="#bfe3ff" fill="none"/></svg>',
    folder: '<svg viewBox="0 0 32 32"><path d="M3 9h10l2 3h14v15H3z" fill="#f5d84a" stroke="#000"/><path d="M3 13h26" stroke="#b8961c"/></svg>',
    chat: '<svg viewBox="0 0 32 32"><path d="M4 6h24v15H14l-6 5v-5H4z" fill="#6b72ff" stroke="#000"/><circle cx="11" cy="13" r="2" fill="#fff"/><circle cx="21" cy="13" r="2" fill="#fff"/></svg>',
    off: '<svg viewBox="0 0 32 32"><rect x="4" y="6" width="24" height="17" fill="#e8e0c8" stroke="#000"/><rect x="7" y="9" width="18" height="11" fill="#000"/><circle cx="16" cy="14" r="4" fill="none" stroke="#ff8f00" stroke-width="2"/><path d="M16 9v5" stroke="#ff8f00" stroke-width="2"/></svg>',
    info: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#fff" stroke="#000080" stroke-width="2"/><text x="13" y="23" font-family="serif" font-weight="700" font-size="17" fill="#000080">i</text></svg>'
  };
  var FUEL_IMG = '<img src="assets/logo.jpg" alt="" style="border-radius:3px">';
  function ico(k) { return k === 'fuel' ? FUEL_IMG : I[k]; }

  // ---------- state ----------
  var S = { wins: {}, z: 10, active: null, menu: null, mounted: false };
  var scr = null, root = null, bar = null, tasksEl = null;
  function area() { var r = scr.getBoundingClientRect(); return { w: r.width, h: r.height - 30 }; }
  function small() { return area().w < 560; }

  // ---------- chart.exe window (the page template's .fh-win with the live price chart) ----------
  var hubCss = document.createElement('style'); hubCss.id = 'm98-hub'; document.head.appendChild(hubCss);
  function hubEl() { return scr && scr.querySelector('.fh-win'); }
  // ---------- phones: a monitor of normal shape with the main numbers; a tap flies into the screen ----------
  // While inside, <html> has the class m98-in and the picture tube covers the whole phone (see mars98.css).
  var IN = false, FLY = null, coverKey = '';
  function phone() { return innerWidth < 768; }
  function calm() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function tube() { return scr && scr.closest('.crt-tube'); }
  function coverHTML() {
    var M = window.QOGE_METRICS || {}, c = (M.candles || []).slice(-168).map(function (x) { return +x[1]; }).filter(function (v) { return v > 0; });
    var p = +M.priceQuai || c[c.length - 1] || 0; if (c.length && p) c.push(p);
    var ch = c.length > 1 ? (p / c[0] - 1) * 100 : null, W = 300, H = 100, svg = '';
    if (c.length > 1) {
      var lo = Math.min.apply(0, c), hi = Math.max.apply(0, c), k = hi > lo ? (H - 14) / (hi - lo) : 0;
      var pts = c.map(function (v, i) { return (i / (c.length - 1) * W).toFixed(1) + ' ' + (H - 7 - (v - lo) * k).toFixed(1); }).join('L');
      svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="M' + pts + 'L' + W + ' ' + H + 'L0 ' + H + 'Z" fill="rgba(91,209,106,.16)"/><path d="M' + pts + '" fill="none" stroke="#5bd16a" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
    }
    return '<span class="c-top"><b>$QOGE</b><i>chart.exe</i></span>' +
      '<span class="c-p">' + (p ? p.toPrecision(3).replace(/e.*/, '') + '<small>QUAI</small>' : '…') + '</span>' +
      (ch == null ? '' : '<span class="c-ch ' + (ch < 0 ? 'dn' : 'up') + '">' + (ch < 0 ? '▼ −' : '▲ +') + Math.abs(ch).toFixed(1) + '% · ' + t('d7') + '</span>') +
      '<span class="c-g">' + svg + '</span><span class="c-go">▶ ' + esc(t('tap')) + '</span>';
  }
  function cover() {
    if (!root || !phone()) return;
    var M = window.QOGE_METRICS || {}, k = (RU() ? 'r' : 'e') + M.updatedAt + M.priceQuai, c = root.querySelector('.m-cover');
    if (c && k === coverKey) return;
    if (!c) { c = el('button', 'm-cover'); c.type = 'button'; c.addEventListener('click', function (e) { e.stopPropagation(); enter(); }); root.appendChild(c); }
    coverKey = k; c.setAttribute('aria-label', '$QOGE: ' + t('tap')); c.innerHTML = coverHTML();
  }
  // a copy of the screen with its beige frame, scaled around the middle of the phone: the camera goes in (or out)
  function fly(r, into, done) {
    if (FLY) { FLY.remove(); FLY = null; }
    if (calm() || !r.width || !document.body.animate) { done(); return; }
    var f = FLY = el('div', 'm-fly'), c = el('div', 'm-cover', coverHTML()); f.appendChild(c); document.body.appendChild(f);
    f.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    var k = Math.max(BOX.w / r.width, BOX.h / r.height) * 1.12, dx = BOX.w / 2 - (r.left + r.width / 2), dy = BOX.top + BOX.h / 2 - (r.top + r.height / 2);
    var far = { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')' }, near = { transform: 'none' };
    var a = f.animate(into ? [near, far] : [far, near], { duration: into ? 480 : 380, easing: into ? 'cubic-bezier(.6,0,.8,.4)' : 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
    var end = function () {
      if (f.ended) return; f.ended = true; done();
      var o = f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: into ? 260 : 120, fill: 'forwards' }), rm = function () { f.remove(); if (FLY === f) FLY = null; };
      o.onfinish = rm; setTimeout(rm, 400);
    };
    a.onfinish = end; setTimeout(end, 700);
  }
  // The area the open screen covers, in px. Built-in wallet browsers can report a page height that is 0 or far taller than
  // the phone; "position:fixed + 100vh" is then empty or off screen, so the box is placed around the tapped monitor instead.
  var BOX = null, boxCss = document.createElement('style'); document.head.appendChild(boxCss);
  function setBox(r) {
    var pr = el('div'); pr.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;visibility:hidden;pointer-events:none'; document.body.appendChild(pr);
    var q = pr.getBoundingClientRect(); pr.remove();   // measured, because Blip's browser reports 100vh as 0
    var sh = screen.height || 740, h = Math.round(q.height) || innerHeight, odd = h > sh * 1.25 || h < 200, H = odd ? Math.round(sh * .78) : h;
    var top = odd ? Math.round(r.top + r.height / 2 - H / 2) : 0; if (odd) top = Math.max(0, h > H ? Math.min(h - H, top) : top);
    BOX = { odd: odd, top: top, w: Math.round(q.width) || innerWidth, h: H };
    boxCss.textContent = 'html.m98-in #qmon .crt-tube{top:' + top + 'px;left:0;width:' + BOX.w + 'px;height:' + H + 'px}';
  }
  function wallet() { try { return !!prov(); } catch (e) { return false; } }
  function replace() { Object.keys(S.wins).forEach(function (k) { place(S.wins[k]); }); }
  function setIn(v) { var y = v ? (S.pageY = window.scrollY) : S.pageY; IN = v; document.documentElement.classList.toggle('m98-in', v); if (!v) closeMenu(); replace();
    if (Math.abs(window.scrollY - y) > 2) window.scrollTo({ top: y, behavior: 'instant' }); }
  function enter(then) {
    var tb = tube(); if (IN || !phone() || !tb) { if (then) then(); return; }
    if (S.entering) { if (then) then(); return; }
    S.entering = true; setBox(tb.getBoundingClientRect());
    fly(tb.getBoundingClientRect(), true, function () {
      S.entering = false; setIn(true);
      if (!wallet()) try { history.pushState({ m98: 1 }, ''); } catch (e) {}   // the phone's Back button returns to the page
      if (then) then(); else { var h = S.wins.hub; if (h && (!h.open || h.min) && !S.active) openHub(); }
    });
  }
  function leave(fromBack) {
    if (!IN) return;
    if (!fromBack && history.state && history.state.m98) { history.back(); setTimeout(function () { leave(true); }, 350); return; }   // popstate finishes it
    setIn(false); var tb = tube(); if (!tb || !phone()) return;
    fly(tb.getBoundingClientRect(), false, function () {});
  }
  addEventListener('resize', function () { if (IN && BOX && !BOX.odd) { setBox({ top: 0, height: 0 }); replace(); } });
  addEventListener('popstate', function () { if (IN) leave(true); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && IN) leave(); });
  function applyHub() {
    var w = S.wins.hub; if (!w) return;
    var g = w.max || small() ? { x: 0, y: 0, w: area().w, h: area().h } : w;
    hubCss.textContent = '#qmon .crt-scr .fh-win{left:' + g.x + 'px !important;top:' + g.y + 'px !important;width:' + g.w + 'px !important;height:' + g.h + 'px !important;z-index:' + w.z + ' !important;display:' + (w.open && !w.min ? 'flex' : 'none') + ' !important}' +
      (S.active === 'hub' ? '' : '#qmon .crt-scr .fh-win .fh-tb{filter:grayscale(1) brightness(.92)}');
  }

  // ---------- generic window ----------
  function makeWin(id, o) {
    var w = S.wins[id];
    if (w && w.open) { w.min = false; focus(id); return w; }
    var A = area(), W = Math.min(o.w, A.w - 10), H = Math.min(o.h, A.h - 10);
    w = S.wins[id] = { id: id, title: o.title, icon: o.icon, open: true, min: false, max: !!o.max || small(), z: ++S.z,
      x: Math.max(4, Math.round((A.w - W) / 2 + (Object.keys(S.wins).length % 4) * 16 - 24)), y: Math.max(4, Math.round((A.h - H) / 2 + (Object.keys(S.wins).length % 4) * 14 - 20)), w: W, h: H, build: o.build, onClose: o.onClose, fixed: o.fixed };
    renderWin(w);
    focus(id);
    return w;
  }
  function renderWin(w) {
    if (w.id === 'hub') { applyHub(); return; }
    if (w.dom && w.dom.isConnected) w.dom.remove();
    var d = el('div', 'm-win m-out'); d.dataset.id = w.id;
    d.innerHTML = '<div class="m-tb">' + ico(w.icon) + '<span class="tt">' + esc(w.title) + '</span><button data-a="min" aria-label="min">_</button>' + (w.fixed ? '' : '<button data-a="max" aria-label="max">□</button>') + '<button class="x" data-a="close" aria-label="close">✕</button></div>';
    var body = el('div', 'm-body'); d.appendChild(body);
    root.appendChild(d); w.dom = d; w.body = body;
    if (w.build) w.build(body, w);
    place(w);
    d.addEventListener('pointerdown', function () { focus(w.id); });
    d.querySelector('.m-tb').addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; drag(e, w); });
    d.querySelector('.m-tb').addEventListener('dblclick', function (e) { if (!w.fixed && !e.target.closest('button')) { w.max = !w.max; place(w); } });
    d.querySelectorAll('.m-tb button').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); act(w.id, b.dataset.a); }); });
  }
  function place(w) {
    if (w.id === 'hub') { applyHub(); return; }
    if (!w.dom) return;
    var A = area(), m = w.max || (small() && !w.fixed);
    var s = w.dom.style;
    if (m) { s.left = '0px'; s.top = '0px'; s.width = A.w + 'px'; s.height = A.h + 'px'; }
    else { s.left = w.x + 'px'; s.top = w.y + 'px'; s.width = w.fixed ? 'auto' : w.w + 'px'; s.height = w.fixed ? 'auto' : w.h + 'px'; }
    s.zIndex = w.z; s.display = w.open && !w.min ? 'flex' : 'none';
    w.dom.classList.toggle('blur', S.active !== w.id);
  }
  function focus(id) {
    var w = S.wins[id]; if (!w) return;
    w.z = ++S.z; S.active = id; w.min = false;
    Object.keys(S.wins).forEach(function (k) { place(S.wins[k]); });
    tasks();
  }
  function act(id, a) {
    var w = S.wins[id]; if (!w) return;
    if (a === 'min') { w.min = true; S.active = null; }
    else if (a === 'max') { w.max = !w.max; }
    else if (a === 'close') { w.open = false; if (w.onClose) w.onClose(w); if (w.dom) { w.dom.remove(); w.dom = null; } if (id !== 'hub') delete S.wins[id]; S.active = null; }
    place(w); Object.keys(S.wins).forEach(function (k) { place(S.wins[k]); }); tasks();
  }
  function drag(e, w) {
    if (w.max || small()) return;
    focus(w.id);
    var sx = e.clientX, sy = e.clientY, ox = w.x, oy = w.y, A = area(), tb = e.currentTarget || e.target;
    try { tb.setPointerCapture(e.pointerId); } catch (x) {}
    function mv(ev) { w.x = Math.max(-w.w + 60, Math.min(A.w - 60, ox + ev.clientX - sx)); w.y = Math.max(0, Math.min(A.h - 20, oy + ev.clientY - sy)); place(w); }
    function up() { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }

  // ---------- taskbar ----------
  function tasks() {
    if (!tasksEl) return;
    tasksEl.innerHTML = '';
    Object.keys(S.wins).forEach(function (k) {
      var w = S.wins[k]; if (!w.open) return;
      var b = el('button', 'm-btn m-task' + (S.active === k && !w.min ? ' on' : ''), ico(w.icon) + '<span>' + esc(w.title) + '</span>');
      b.addEventListener('click', function () { if (S.active === k && !w.min) act(k, 'min'); else focus(k); });
      tasksEl.appendChild(b);
    });
  }

  // ---------- start menu ----------
  function link(href, ext) { return function () { if (ext) window.open(href, '_blank', 'noopener'); else location.href = href; }; }
  var DOCS = null;
  function loadDocs() { return Promise.resolve(DOCS_TXT); }
  function menuItems() {
    var docs = ['README.TXT', 'LAUNCH.TXT', 'SWAP.TXT', 'RISKS.TXT'];
    return [
      { t: t('prog'), i: 'folder', sub: [
        { t: t('games'), i: 'folder', sub: [{ t: 'LAUNCH.EXE', i: 'rocket', go: openLaunch }, { t: t('ms'), i: 'ms', go: openMs }] },
        { t: 'PASS.EXE', i: 'pass', go: openPass }, { t: 'MISSION.EXE', i: 'mission', go: openMission }, { t: 'SWAP.EXE', i: 'swap', go: openSwap },
        { t: t('amp'), i: 'amp', go: openAmp },
        { t: t('note'), i: 'note', go: function () { openNote('README.TXT'); } },
        { t: t('hub'), i: 'chart', go: openHub },
        { t: t('pc'), i: 'pc', go: openPc }
      ] },
      { t: t('docs'), i: 'folder', sub: docs.map(function (f) { return { t: f, i: 'note', go: function () { openNote(f); } }; }) },
      { t: t('site'), i: 'web', sub: [
        { t: t('scr'), i: 'web', go: link('screener/') }, { t: t('rug'), i: 'web', go: link('radar/') },
        { t: t('res'), i: 'web', go: link('research/') }, { t: t('news'), i: 'web', go: link('news/') },
        { t: t('rigs'), i: 'web', go: link('https://launchpad.bazarr.xyz/mint/0x0037d09dfd651bb52ce7543f26b0132ce3bb3308', true) },
        { t: t('dc'), i: 'chat', go: link('https://discord.gg/YgM6HKaQzG', true) }
      ] },
      '-',
      { t: t('off'), i: 'off', go: shutdown }
    ];
  }
  function closeMenu() { if (S.menu) { S.menu.remove(); S.menu = null; } var b = bar && bar.querySelector('.m-start'); if (b) b.classList.remove('on'); }
  function buildMenu(items, top) {
    var m = el('div', 'm-menu m-out');
    if (top) m.innerHTML = '<div class="side"><span><b>MARS</b>-OS 98</span></div>';
    var ul = el('ul'); m.appendChild(ul);
    items.forEach(function (it) {
      if (it === '-') { ul.appendChild(el('hr')); return; }
      var li = el('li', (it.sub ? 'sub' : '') + (top ? '' : ' sm'), ico(it.i) + '<span>' + esc(it.t) + '</span>');
      if (it.sub) {
        var open = function () { if (li.classList.contains('hov') && li.querySelector('.m-menu')) return;   // a tap fires mouseenter and click: do not rebuild what is already open
          ul.querySelectorAll(':scope>li').forEach(function (x) { x.classList.remove('hov'); var s = x.querySelector('.m-menu'); if (s) s.remove(); }); li.classList.add('hov'); var s = buildMenu(it.sub, false); li.appendChild(s); keepIn(s); };
        li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') open(); }); li.addEventListener('click', function (e) { if (e.target.closest('.m-menu') !== m && e.target.closest('li') !== li) return; e.stopPropagation(); open(); });
      } else li.addEventListener('click', function (e) { e.stopPropagation(); closeMenu(); it.go(); });
      ul.appendChild(li);
    });
    return m;
  }
  function keepIn(s) { // keep a submenu inside the screen
    var r = s.getBoundingClientRect(), R = scr.getBoundingClientRect();
    if (r.right > R.right) {
      if (r.left - 2 * r.width > R.left) { s.style.left = 'auto'; s.style.right = '100%'; }   // room on the left: open there
      else {   // phone: no room on either side, so lay it over the parent menu and leave a strip of the parent to go back
        var P = s.parentNode.getBoundingClientRect(); s.style.maxWidth = (R.width - 40) + 'px';
        s.style.left = (Math.max(R.left + 34, R.right - 4 - s.offsetWidth) - P.left) + 'px';
      }
      r = s.getBoundingClientRect();
    }
    if (r.bottom > R.bottom - 30) s.style.top = Math.max(-r.top + R.top, -(r.bottom - (R.bottom - 30)) - 3) + 'px';
  }
  function toggleMenu() {
    if (S.menu) { closeMenu(); return; }
    var m = buildMenu(menuItems(), true); root.appendChild(m); S.menu = m;
    m.style.left = '2px'; m.style.bottom = '30px';
    bar.querySelector('.m-start').classList.add('on');
  }

  // ---------- desktop ----------
  function icons() {
    var list = [
      { t: 'LAUNCH.EXE', i: 'rocket', go: openLaunch }, { t: 'PASS.EXE', i: 'pass', go: openPass }, { t: 'MISSION.EXE', i: 'mission', go: openMission }, { t: 'SWAP.EXE', i: 'swap', go: openSwap }, { t: t('hub'), i: 'chart', go: openHub },
      { t: t('pc'), i: 'pc', go: openPc }, { t: t('amp'), i: 'amp', go: openAmp }, { t: t('ms'), i: 'ms', go: openMs }, { t: 'README.TXT', i: 'note', go: function () { openNote('README.TXT'); } },
      { t: t('bin'), i: 'bin', go: openBin }
    ];
    var box = el('div', 'm-icons');
    list.forEach(function (it) {
      var d = el('div', 'm-ic', ico(it.i) + '<span>' + esc(it.t) + '</span>');
      d.addEventListener('click', function (e) { e.stopPropagation(); box.querySelectorAll('.sel').forEach(function (x) { x.classList.remove('sel'); }); d.classList.add('sel'); if (e.pointerType === 'touch' || small()) it.go(); });
      d.addEventListener('dblclick', function () { it.go(); });
      box.appendChild(d);
    });
    return box;
  }
  function clock() { var c = root && root.querySelector('.m-clock'); if (!c) return; var d = new Date(); c.textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); }

  function mount() {
    // Only touch the page after React has rendered it (rendered nodes carry data-dc-tpl). The template
    // engine reads the static markup as its source, so anything added before that would be copied into
    // React's own tree and later crash it. We also never empty #m98 itself: our desktop lives in a
    // child box that belongs to this script alone.
    scr = document.querySelector('#qmon .crt-scr[data-dc-tpl]'); if (!scr) return false;
    var host = scr.querySelector('#m98'); if (!host) return false;
    root = host.querySelector(':scope>.m98-root');
    if (!root) { root = el('div', 'm98-root'); host.appendChild(root); }
    root.innerHTML = '';
    root.appendChild(icons());
    bar = el('div', 'm-bar');
    bar.innerHTML = '<button class="m-btn m-start">' + FUEL_IMG + '<span>' + esc(t('start')) + '</span></button><div class="m-tasks"></div><div class="m-tray">' + FUEL_IMG + '<span class="m-clock"></span></div><button type="button" class="m-btn m-exit">✕ ' + esc(t('exit')) + '</button>';
    root.appendChild(bar); tasksEl = bar.querySelector('.m-tasks'); cover();
    bar.querySelector('.m-exit').addEventListener('click', function (e) { e.stopPropagation(); leave(); });
    bar.querySelector('.m-start').addEventListener('click', function (e) { e.stopPropagation(); toggleMenu(); });
    root.addEventListener('pointerdown', function (e) { if (S.menu && !e.target.closest('.m-menu') && !e.target.closest('.m-start')) closeMenu(); if (!e.target.closest('.m-ic')) root.querySelectorAll('.m-ic.sel').forEach(function (x) { x.classList.remove('sel'); }); });
    if (!S.wins.hub) { var A0 = area(); S.wins.hub = { id: 'hub', title: 'chart.exe', icon: 'chart', open: true, min: false, max: false, z: ++S.z, x: 92, y: 6, w: Math.max(300, A0.w - 98), h: Math.max(240, A0.h - 12) }; }
    S.active = S.active || 'hub';
    Object.keys(S.wins).forEach(function (k) { if (k !== 'hub' && S.wins[k].open) { renderWin(S.wins[k]); if (k === 'note') show(S.wins.note, S.wins.note.file || 'README.TXT'); } });
    applyHub(); tasks(); clock();
    S.mounted = true;
    // MarsAmp sits open in the bottom-right corner from the start (music still starts only on ▶)
    // default desktop: PASS.EXE bottom-left, MarsAmp bottom-right, LAUNCH.EXE in the middle on top
    if (!S.autoAmp && !small()) {
      S.autoAmp = 1;
      var A1 = area(), place = function (id, x, y) { var w0 = S.wins[id]; if (!w0) return; w0.x = Math.max(2, Math.min(Math.round(x), A1.w - 60)); w0.y = Math.max(2, Math.min(Math.round(y), A1.h - 40)); renderWin(w0); };
      openPass(); place('pass', A1.w * 0.015, A1.h * 0.57);
      openAmp(); var wa = S.wins.amp; if (wa) place('amp', A1.w - wa.w - 8, A1.h - wa.h - 8);
      openLaunch(); place('launch', A1.w * 0.265, A1.h * 0.27);
      focus('pass'); focus('amp'); focus('launch');
    }
    if (typeof PASS !== 'undefined' && PASS.uid && /[?&]pass=/.test(location.search) && !S.autoPass) { S.autoPass = 1; setTimeout(function () { var m = document.getElementById('qmon'); if (m) m.scrollIntoView({ block: 'center' }); enter(openPass); }, 700); }
    return true;
  }

  // Fuel Hub buttons and dragging (delegated: the template may re-create that window)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#qmon .fh-tb .b'); if (!b) return;
    var all = Array.prototype.slice.call(b.parentNode.querySelectorAll('.b')), i = all.indexOf(b);
    if (i === 2 && IN) { leave(); return; }   // phone: the cross of chart.exe goes back to the page
    act('hub', i === 0 ? 'min' : i === 1 ? 'max' : 'close');
  });
  document.addEventListener('pointerdown', function (e) {
    var w = e.target.closest && e.target.closest('#qmon .fh-win'); if (!w || !S.wins.hub) return;
    if (S.active !== 'hub') focus('hub');
    var tb = e.target.closest('.fh-tb'); if (!tb || e.target.closest('.b')) return;
    var h = S.wins.hub;
    if (h.max && !small()) { var A = area(); h.max = false; h.w = Math.min(820, A.w - 40); h.h = Math.min(560, A.h - 30); h.x = Math.max(0, e.clientX - scr.getBoundingClientRect().left - h.w / 2); h.y = 0; applyHub(); }
    drag(e, h);
  }, true);
  document.addEventListener('dblclick', function (e) { if (e.target.closest && e.target.closest('#qmon .fh-tb') && !e.target.closest('.b')) act('hub', 'max'); });

  function openHub() { var h = S.wins.hub; h.open = true; h.min = false; focus('hub'); }

  // ---------- My Computer ----------
  function openPc() {
    makeWin('pc', { title: t('pc'), icon: 'pc', w: 460, h: 300, build: function (b) {
      b.style.display = 'flex'; b.style.flexDirection = 'column'; b.style.background = '#c0c0c0';
      b.innerHTML = '<div class="m-mb"><span>' + t('file') + '</span><span>' + t('edit') + '</span><span>' + t('view') + '</span><span>' + t('help') + '</span></div>';
      var box = el('div', 'm-in'); box.style.cssText = 'flex:1;position:relative;min-height:0'; var ex = el('div', 'm-exp'); box.appendChild(ex); b.appendChild(box);
      var items = [
        { t: t('disk'), i: 'disk', go: function () { openNote('README.TXT'); } }, { t: 'LAUNCH.EXE', i: 'rocket', go: openLaunch }, { t: 'SWAP.EXE', i: 'swap', go: openSwap },
        { t: t('scr'), i: 'web', go: link('screener/') }, { t: t('rug'), i: 'web', go: link('radar/') }, { t: t('res'), i: 'folder', go: link('research/') },
        { t: t('news'), i: 'folder', go: link('news/') }, { t: t('rigs'), i: 'web', go: link('https://launchpad.bazarr.xyz/mint/0x0037d09dfd651bb52ce7543f26b0132ce3bb3308', true) },
        { t: t('dc'), i: 'chat', go: link('https://discord.gg/YgM6HKaQzG', true) }, { t: t('x'), i: 'chat', go: link('https://x.com/QOGEofficial', true) }, { t: t('tg'), i: 'chat', go: link('https://t.me/QOGEofficial', true) }
      ];
      items.forEach(function (it) {
        var d = el('div', 'm-ic', ico(it.i) + '<span>' + esc(it.t) + '</span>');
        d.addEventListener('click', function () { ex.querySelectorAll('.sel').forEach(function (x) { x.classList.remove('sel'); }); d.classList.add('sel'); if (small()) it.go(); });
        d.addEventListener('dblclick', it.go); ex.appendChild(d);
      });
      b.appendChild(el('div', 'm-status m-in', t('obj') + items.length));
    } });
  }

  // ---------- Recycle Bin ----------
  function openBin() {
    makeWin('bin', { title: t('bin'), icon: 'bin', w: 340, h: 160, fixed: true, build: function (b, w) {
      b.innerHTML = '<div class="m-msg"><p>' + I.info + '<span>' + esc(t('binE')) + '</span></p><button class="m-btn">OK</button></div>';
      b.querySelector('button').onclick = function () { act('bin', 'close'); };
      b.querySelector('svg').style.cssText = 'width:32px;height:32px;flex:none';
    } });
  }

  // ---------- Notepad (Fuel docs) ----------
  function openNote(file) {
    var w = makeWin('note', { title: file + ' - ' + t('note'), icon: 'note', w: 560, h: 380, build: function (b, w) {
      b.innerHTML = '<div class="m-note-wrap"><div class="m-mb"><span>' + t('file') + '</span><span>' + t('edit') + '</span><span>' + t('help') + '</span></div><div class="m-note-bar"><select></select></div><div class="m-in" style="flex:1;min-height:0;margin:0 2px 2px"><textarea class="m-note" readonly spellcheck="false"></textarea></div></div>';
      w.sel = b.querySelector('select'); w.ta = b.querySelector('textarea');
      w.sel.onchange = function () { show(w, w.sel.value); };
    } });
    show(w, file);
  }
  function show(w, file) {
    w.file = file; w.ta.value = t('loading');
    loadDocs().then(function (D) {
      var L = D[RU() ? 'ru' : 'en'] || D.en; w.sel.innerHTML = L.map(function (d) { return '<option' + (d.f === file ? ' selected' : '') + '>' + esc(d.f) + '</option>'; }).join('');
      var d = L.filter(function (x) { return x.f === file; })[0] || L[0];
      w.file = d.f; w.ta.value = d.t; w.title = d.f + ' - ' + t('note'); var tt = w.dom && w.dom.querySelector('.tt'); if (tt) tt.textContent = w.title; tasks();
    }).catch(function () { w.ta.value = '—'; });
  }

  // ---------- Minesweeper ----------
  var LV = [[9, 9, 10], [16, 16, 40], [16, 30, 99]];
  function openMs() {
    makeWin('ms', { title: t('ms'), icon: 'ms', w: 260, h: 340, fixed: true, build: function (b, w) { w.lv = w.lv || 0; msNew(b, w); }, onClose: function (w) { clearInterval(w.tmr); } });
  }
  function msNew(b, w) {
    clearInterval(w.tmr);
    var L = LV[w.lv], R = L[0], C = L[1], N = L[2];
    if (small() && C > 12) { C = 12; R = Math.min(R, 16); N = Math.min(N, 30); }
    var g = { R: R, C: C, N: N, mines: null, open: 0, flags: 0, over: false, t: 0, cells: [] };
    w.g = g;
    b.innerHTML = '';
    var box = el('div', 'm-ms');
    box.innerHTML = '<div class="m-lvl">' + t('lvl').map(function (n, i) { return '<button class="m-btn' + (i === w.lv ? ' on' : '') + '" data-l="' + i + '">' + n + '</button>'; }).join('') + '</div>' +
      '<div class="top m-in"><span class="m-lcd mines">000</span><button class="m-btn m-face">🙂</button><span class="m-lcd time">000</span></div><div class="m-in"><div class="m-grid"></div></div>';
    b.appendChild(box);
    box.querySelectorAll('[data-l]').forEach(function (x) { x.onclick = function () { w.lv = +x.dataset.l; msNew(b, w); place(w); }; });
    var grid = box.querySelector('.m-grid'), face = box.querySelector('.m-face');
    grid.style.gridTemplateColumns = 'repeat(' + C + ',20px)';
    face.onclick = function () { msNew(b, w); };
    function lcd(sel, v) { box.querySelector(sel).textContent = String(Math.max(-99, Math.min(999, v))).padStart(3, '0'); }
    lcd('.mines', N); lcd('.time', 0);
    for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) { (function (r, c) {
      var d = el('button', 'm-c'); d.dataset.r = r; d.dataset.c = c;
      var cell = { r: r, c: c, m: false, n: 0, o: false, f: false, d: d }; g.cells.push(cell);
      var lp = null;
      d.addEventListener('contextmenu', function (e) { e.preventDefault(); flag(cell); });
      d.addEventListener('pointerdown', function (e) { if (g.over) return; if (e.button === 0) face.textContent = '😮'; if (e.pointerType === 'touch') lp = setTimeout(function () { lp = 'done'; flag(cell); }, 420); });
      d.addEventListener('pointerup', function (e) { face.textContent = g.over ? face.textContent : '🙂'; if (lp === 'done') { lp = null; return; } clearTimeout(lp); lp = null; if (e.button === 0) openC(cell); });
      grid.appendChild(d);
    })(r, c); }
    function at(r, c) { return r < 0 || c < 0 || r >= R || c >= C ? null : g.cells[r * C + c]; }
    function nb(x) { var a = []; for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) { if (i || j) { var y = at(x.r + i, x.c + j); if (y) a.push(y); } } return a; }
    function plant(first) {
      var safe = [first].concat(nb(first)), pool = g.cells.filter(function (x) { return safe.indexOf(x) < 0; });
      for (var k = 0; k < N && pool.length; k++) { var i = Math.floor(Math.random() * pool.length); pool[i].m = true; pool.splice(i, 1); }
      g.cells.forEach(function (x) { x.n = nb(x).filter(function (y) { return y.m; }).length; });
      g.mines = true; g.t = 0; w.tmr = setInterval(function () { g.t++; lcd('.time', g.t); }, 1000);
    }
    function flag(x) { if (g.over || x.o) return; x.f = !x.f; g.flags += x.f ? 1 : -1; x.d.textContent = x.f ? '🚩' : ''; lcd('.mines', N - g.flags); }
    function openC(x) {
      if (g.over || x.f) return;
      if (!g.mines) plant(x);
      if (x.o) { // chord: open neighbours when the flags match
        var nf = nb(x).filter(function (y) { return y.f; }).length; if (x.n && nf === x.n) nb(x).forEach(function (y) { if (!y.o && !y.f) openC(y); }); return;
      }
      if (x.m) { boom(x); return; }
      var st = [x];
      while (st.length) { var y = st.pop(); if (y.o || y.f) continue; y.o = true; g.open++; y.d.className = 'm-c o' + (y.n ? ' n' + y.n : ''); y.d.textContent = y.n || ''; if (!y.n) nb(y).forEach(function (z) { if (!z.o && !z.m) st.push(z); }); }
      if (g.open === R * C - N) { g.over = true; clearInterval(w.tmr); face.textContent = '😎'; g.cells.forEach(function (z) { if (z.m && !z.f) { z.f = true; z.d.textContent = '🚩'; } }); lcd('.mines', 0); }
    }
    function boom(x) {
      g.over = true; clearInterval(w.tmr); face.textContent = '😵';
      g.cells.forEach(function (z) { if (z.m && !z.f) { z.d.className = 'm-c o'; z.d.textContent = '☄'; } if (!z.m && z.f) z.d.textContent = '❌'; });
      x.d.className = 'm-c o boom'; x.d.textContent = '☄';
    }
  }

  // ---------- MarsAmp: original chiptune, synthesised live (no audio files) ----------
  var NOTE = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  var CH = { m: [0, 3, 7], M: [0, 4, 7], s: [0, 5, 7], m7: [0, 3, 7, 10] };
  // each song: tempo, chord per bar [root midi, kind], lead motif (scale-step offsets per 8th, null = rest), drum pattern
  // MarsAmp plays audio files from assets/music (free licences; credits in the playlist). Music starts only on ▶.
  var SONGS = [
    { t: 'bertsz - Drum and bass', src: 'assets/music/drum-and-bass.ogg', kbps: 121, khz: 48, lic: 'CC0', url: 'https://opengameart.org/content/drum-and-bass' }
  ];
  var AMP = { el: null, ac: null, an: null, gain: null, cur: 0, playing: false, vol: 0.7, dur: {} };
  function ampInit() {
    if (AMP.el) return;
    AMP.el = new Audio(); AMP.el.preload = 'none'; AMP.el.crossOrigin = 'anonymous';
    AMP.el.addEventListener('ended', function () { if (AMP.rep === false && !AMP.shuf && AMP.cur === SONGS.length - 1) { ampStop(true); return; } AMP.playing = true; ampNext(AMP.shuf && SONGS.length > 1 ? 1 + Math.floor(Math.random() * (SONGS.length - 1)) : 1); });
    AMP.el.addEventListener('loadedmetadata', function () { AMP.dur[AMP.cur] = AMP.el.duration; ampUi(); });
    AMP.el.addEventListener('error', function () { AMP.playing = false; ampUi('err'); });
    try {
      var AC = window.AudioContext || window.webkitAudioContext; AMP.ac = new AC();
      var srcN = AMP.ac.createMediaElementSource(AMP.el); AMP.gain = AMP.ac.createGain(); AMP.an = AMP.ac.createAnalyser(); AMP.an.fftSize = 64;
      AMP.pan = AMP.ac.createStereoPanner ? AMP.ac.createStereoPanner() : null;
      srcN.connect(AMP.gain); if (AMP.pan) { AMP.gain.connect(AMP.pan); AMP.pan.connect(AMP.an); } else AMP.gain.connect(AMP.an); AMP.an.connect(AMP.ac.destination); AMP.gain.gain.value = AMP.vol;
    } catch (e) { AMP.ac = null; AMP.el.volume = AMP.vol; }
  }
  function ampLoad(i) { AMP.cur = (i + SONGS.length) % SONGS.length; AMP.el.src = SONGS[AMP.cur].src; }
  function ampPlay(i) {
    ampInit(); if (AMP.ac && AMP.ac.state === 'suspended') AMP.ac.resume();
    if (i != null && i !== AMP.cur) ampLoad(i); else if (!AMP.el.src) ampLoad(AMP.cur);
    AMP.el.play().then(function () { AMP.playing = true; ampUi(); }).catch(function () { AMP.playing = false; ampUi('err'); });
  }
  function ampStop(reset) { if (AMP.el) { AMP.el.pause(); if (reset) try { AMP.el.currentTime = 0; } catch (e) {} } AMP.playing = false; ampUi(); }
  function ampNext(d) { var was = AMP.playing; ampStop(true); ampInit(); ampLoad(AMP.cur + d); if (was || d === 1 && AMP.el.ended) ampPlay(); else ampUi(); }
  function mmss(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function ampUi(st) {
    var w = S.wins.amp; if (!w || !w.body) return;
    var b = w.body, so = SONGS[AMP.cur], d = AMP.dur[AMP.cur], sp = b.querySelector('.ma-ttl span'); if (!sp) return;
    sp.textContent = (st === 'err' ? '⚠ ' + (RU() ? 'файл не найден' : 'file not found') + ' — ' : '') + (AMP.cur + 1) + '. ' + so.t + (d ? ' (' + mmss(d) + ')' : '') + '  ***  ' + so.lic + '  ***  ';
    b.querySelectorAll('.pl div').forEach(function (x, i) { x.classList.toggle('cur', i === AMP.cur); });
    b.querySelector('.ma').classList.toggle('playing', !!AMP.playing);
    b.querySelector('.kb').textContent = so.kbps || 128; b.querySelector('.kh').textContent = so.khz || 44;
  }


  function openAmp() {
    makeWin('amp', { title: 'MarsAmp', icon: 'amp', w: 300, h: 236, fixed: true, build: function (b, w) {
      b.style.background = '#1a1210'; b.style.padding = '0';
      b.innerHTML = '<div class="ma">' +
        '<div class="ma-main"><div class="ma-brand"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M8 1c3 2.4 3.8 6 3.4 10H4.6C4.2 7 5 3.4 8 1z" fill="#f2d9b6"/><path d="M6 11h4l-2 4z" fill="#ff8a2a"/></svg>MARSAMP<span>v0.98</span></div>' +
          '<div class="ma-lcd"><div class="ma-left"><div class="ma-time">0:00</div><canvas width="76" height="22"></canvas></div>' +
          '<div class="ma-right"><div class="ma-ttl"><span></span></div><div class="ma-meta"><b class="kb">' + (SONGS[AMP.cur].kbps || 128) + '</b>kbps <b class="kh">' + (SONGS[AMP.cur].khz || 44) + '</b>kHz <i class="mo">MONO</i><i class="st">STEREO</i></div></div></div>' +
          '<input class="ma-seek" type="range" min="0" max="1000" value="0" aria-label="seek">' +
          '<div class="ma-row"><div class="ma-btns"><button data-a="prev" aria-label="previous">⏮</button><button data-a="play" aria-label="play">▶</button><button data-a="pause" aria-label="pause">❚❚</button><button data-a="stop" aria-label="stop">■</button><button data-a="next" aria-label="next">⏭</button></div>' +
          '<button class="ma-tg" data-a="shuf" aria-label="shuffle">SHUF</button><button class="ma-tg on" data-a="rep" aria-label="repeat">REP</button></div>' +
          '<div class="ma-row ma-sl"><label>VOL<input class="ma-vol" type="range" min="0" max="100" value="' + Math.round(AMP.vol * 100) + '"></label><label>BAL<input class="ma-bal" type="range" min="-100" max="100" value="0"></label></div></div>' +
        '<div class="ma-pl"><div class="ma-plh">PLAYLIST</div><div class="pl">' + SONGS.map(function (s, i) { return '<div data-i="' + i + '"><span>' + (i + 1) + '. ' + esc(s.t) + '</span><a href="' + s.url + '" target="_blank" rel="noopener" title="' + s.lic + '">' + s.lic + '</a></div>'; }).join('') + '</div></div></div>';
      var q = function (s) { return b.querySelector(s); };
      q('[data-a=prev]').onclick = function () { ampNext(-1); };
      q('[data-a=next]').onclick = function () { ampNext(1); };
      q('[data-a=stop]').onclick = function () { ampStop(true); };
      q('[data-a=play]').onclick = function () { ampPlay(); };
      q('[data-a=pause]').onclick = function () { if (AMP.playing) ampStop(false); else if (AMP.el && AMP.el.src) ampPlay(); };
      q('[data-a=shuf]').onclick = function () { AMP.shuf = !AMP.shuf; this.classList.toggle('on', AMP.shuf); };
      q('[data-a=rep]').onclick = function () { AMP.rep = AMP.rep === false; this.classList.toggle('on', AMP.rep !== false); };
      q('.ma-vol').oninput = function (e) { AMP.vol = e.target.value / 100; if (AMP.gain) AMP.gain.gain.value = AMP.vol; else if (AMP.el) AMP.el.volume = AMP.vol; };
      q('.ma-bal').oninput = function (e) { AMP.bal = e.target.value / 100; if (AMP.pan) AMP.pan.pan.value = AMP.bal; };
      q('.ma-seek').oninput = function (e) { if (AMP.el && AMP.el.duration) AMP.el.currentTime = AMP.el.duration * e.target.value / 1000; };
      b.querySelectorAll('.pl div').forEach(function (d) { d.ondblclick = d.onclick = function (e) { if (e.target.closest('a')) return; ampStop(true); ampPlay(+d.dataset.i); }; });
      ampUi(); ampDraw();
    }, onClose: function () { ampStop(true); } });
  }
  function ampDraw() {
    var w = S.wins.amp; if (!w || !w.body) return;
    requestAnimationFrame(ampDraw);
    var c = w.body.querySelector('canvas'); if (!c) return;
    var x = c.getContext('2d'), tm = w.body.querySelector('.ma-time'), sk = w.body.querySelector('.ma-seek');
    x.fillStyle = '#050302'; x.fillRect(0, 0, c.width, c.height);
    var n = 16, bw = c.width / n, a = null;
    if (AMP.an && AMP.playing) { a = new Uint8Array(AMP.an.frequencyBinCount); AMP.an.getByteFrequencyData(a); }
    for (var i = 0; i < n; i++) {
      var v = a ? a[i + 1] / 255 : 0, h = Math.max(1, Math.round(v * c.height));
      for (var y = 0; y < h; y += 2) { x.fillStyle = y > c.height * .7 ? '#ff5a2a' : y > c.height * .4 ? '#ffb347' : '#ffd98a'; x.fillRect(i * bw + .5, c.height - y - 1, bw - 1.5, 1); }
      AMP.pk = AMP.pk || []; AMP.pk[i] = Math.max(h, (AMP.pk[i] || 0) - .4); x.fillStyle = '#fff2d6'; x.fillRect(i * bw + .5, c.height - AMP.pk[i] - 2, bw - 1.5, 1);
    }
    var t = AMP.el ? AMP.el.currentTime : 0, d = AMP.el && AMP.el.duration;
    tm.textContent = mmss(t);
    if (d && document.activeElement !== sk) sk.value = Math.round(t / d * 1000);
  }

  // ---------- shutdown ----------
  function shutdown() {
    ampStop(true); if (IN) { leave(); return; }
    Object.keys(S.wins).forEach(function (k) { if (k !== 'hub') act(k, 'close'); });
    S.wins.hub.min = true; applyHub(); tasks();
    var o = el('div', 'm-off', '<b>' + esc(t('offT')) + '</b><span>' + esc(t('offS')) + '</span>');
    root.appendChild(o);
    o.addEventListener('click', function () { o.remove(); S.wins.hub.min = false; S.wins.hub.open = true; focus('hub'); if (window.__crtBoot) window.__crtBoot(); });
  }

  // =====================================================================================================
  // LAUNCH.EXE + SWAP.EXE — wallet, QUAI <-> QOGE swap, QOGE burn. Every transaction is signed by the
  // visitor in their own wallet (Pelagus or Blip); the site never holds keys or coins. Burned QOGE goes to
  // 0x000…dEaD, an address nobody controls. The rocket NEVER escapes Mars: it is a burn ritual, no prizes.
  // =====================================================================================================
  I.rocket = '<svg viewBox="0 0 32 32"><path d="M16 2c5 4 7 10 6 18h-12C9 12 11 6 16 2z" fill="#f2f2f2" stroke="#000"/><circle cx="16" cy="12" r="3" fill="#f5c542" stroke="#000"/><path d="M10 17l-5 6 5-1zM22 17l5 6-5-1z" fill="#d23a2a" stroke="#000"/><path d="M13 21h6l-3 8z" fill="#ff9b1a"/></svg>';
  I.swap = '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#fff" stroke="#000"/><path d="M8 12h14l-4-4M24 20H10l4 4" fill="none" stroke="#008000" stroke-width="2.5"/></svg>';
  I.chart = '<svg viewBox="0 0 32 32"><rect x="3" y="5" width="26" height="22" fill="#000" stroke="#c0c0c0"/><rect x="3" y="5" width="26" height="4" fill="#000080"/><path d="M6 23l5-5 4 3 5-8 6 4" fill="none" stroke="#5bd16a" stroke-width="2"/></svg>';
  Object.assign(TX.ru, { swap: 'Обмен QUAI ⇄ QOGE', launch: 'Запуск с Марса', wal: 'Кошелёк', con: 'Подключить кошелёк', noWal: 'Кошелёк не найден. Открой сайт в Pelagus (расширение) или в Blip.',
    bal: 'Баланс', buy: 'Купить QOGE', sell: 'Продать QOGE', pay: 'Отдаёшь', get: 'Получишь ≈', minG: 'Минимум (проскальзывание 3%)', imp: 'Влияние на цену', go: 'Обменять',
    max: 'Макс', sBad: 'Введи сумму', sLow: 'Не хватает на балансе', sApp: 'Шаг 1 из 2: разреши роутеру взять твои QOGE. Подтверди в кошельке…', sWait: 'Подтверди в кошельке…', sConf: 'Ждём подтверждения в сети…', ok: 'Готово',
    impHi: 'Пул маленький: такая сумма сильно сдвинет цену.', swNote: 'Обмен идёт напрямую в пул QOGE/WQUAI через роутер Quainance. Транзакцию подписываешь ты сам в своём кошельке.',
    toLaunch: '🚀 Сжечь в LAUNCH.EXE', fuelL: 'Топливо: сколько QOGE сжечь', test: 'Пробный запуск (бесплатно)', burnGo: '🔥 Жечь топливо',
    agree: 'Понимаю: QOGE уйдут на адрес 0x…dEaD и сгорят навсегда. Ракета никогда не улетает с Марса — это ритуал сжигания, призов нет.',
    mustAgree: 'Сначала поставь галочку.', bWait: 'Подтверди сжигание в кошельке…', bConf: 'Старт! Сеть подтверждает сжигание', bOk: 'Сожжено: ',
    best: 'Твой рекорд', mine: 'Ты сжёг', all: 'Всего на адресе сжигания', alt: 'Высота', vel: 'Скорость', esc: 'нужно 5,03 км/с', fuelP: 'Топливо',
    out: 'ТОПЛИВО КОНЧИЛОСЬ', apex: 'Высшая точка: ', km: 'км', back: 'Ракета вернулась на Марс.',
    fails: ['Не хватило совсем чуть-чуть…', 'Гравитация Марса: 1, Доги: 0', 'Нужно больше топлива!', 'Почти! Марс не отпускает.', 'Доги машет Земле из иллюминатора и летит обратно.', 'Ещё немного — и было бы на Землю…'],
    ready: 'Ракета на стартовой площадке. Залей топливо и жми запуск.', testN: 'Пробный запуск: бак почти пустой, ничего не сжигается.' });
  Object.assign(TX.en, { swap: 'Swap QUAI ⇄ QOGE', launch: 'Launch from Mars', wal: 'Wallet', con: 'Connect wallet', noWal: 'No wallet found. Open the site with Pelagus (extension) or in Blip.',
    bal: 'Balance', buy: 'Buy QOGE', sell: 'Sell QOGE', pay: 'You pay', get: 'You get ≈', minG: 'Minimum (3% slippage)', imp: 'Price impact', go: 'Swap',
    max: 'Max', sBad: 'Enter an amount', sLow: 'Not enough balance', sApp: 'Step 1 of 2: allow the router to take your QOGE. Confirm in your wallet…', sWait: 'Confirm in your wallet…', sConf: 'Waiting for the network…', ok: 'Done',
    impHi: 'The pool is small: this amount moves the price a lot.', swNote: 'The swap goes straight into the QOGE/WQUAI pool through the Quainance router. You sign the transaction yourself in your wallet.',
    toLaunch: '🚀 Burn it in LAUNCH.EXE', fuelL: 'Fuel: how much QOGE to burn', test: 'Test launch (free)', burnGo: '🔥 Burn fuel',
    agree: 'I understand: the QOGE goes to 0x…dEaD and is burned forever. The rocket never escapes Mars — this is a burn ritual, there are no prizes.',
    mustAgree: 'Tick the box first.', bWait: 'Confirm the burn in your wallet…', bConf: 'Liftoff! The network is confirming the burn', bOk: 'Burned: ',
    best: 'Your best', mine: 'You burned', all: 'Total in the burn address', alt: 'Altitude', vel: 'Speed', esc: 'need 5.03 km/s', fuelP: 'Fuel',
    out: 'OUT OF FUEL', apex: 'Highest point: ', km: 'km', back: 'The rocket fell back to Mars.',
    fails: ['So close…', 'Mars gravity: 1, Doge: 0', 'Need more fuel!', 'Almost! Mars will not let go.', 'Doge waves at Earth through the window and falls back.', 'A bit more and it would reach Earth…'],
    ready: 'The rocket is on the pad. Add fuel and press launch.', testN: 'Test launch: the tank is almost empty, nothing is burned.' });

  var CHN = { rpc: 'https://rpc.quai.network/cyprus1', scan: 'https://quaiscan.io', qoge: '0x0048848cA70eA1560577B4725A84b23B6bC589e2', wq: '0x006C3e2AaAE5DB1bCd11A1a097cE572312EADdBB',
    router: '0x002b6c6BD946D78307824A7a73DF2207d6B9928e', pair: '0x001dac18c8702f07d18b1bcdca45e85c6b8364a6', dead: '0x000000000000000000000000000000000000dEaD' };
  function rpc(m, p) { return fetch(CHN.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: m, params: p }) }).then(function (r) { return r.json(); }).then(function (j) { if (j.error) throw new Error(j.error.message || 'rpc'); return j.result; }); }
  function call(to, data) { return rpc('quai_call', [{ to: to, data: data }, 'latest']); }
  function pad(a) { return String(a).replace(/^0x/, '').toLowerCase().padStart(64, '0'); }
  function u(v) { return BigInt(v).toString(16).padStart(64, '0'); }
  function big(h) { return h && h !== '0x' ? BigInt(h) : 0n; }
  function word(r, i) { return BigInt('0x' + (r || '0x').slice(2 + i * 64, 2 + (i + 1) * 64) || '0'); }
  function fq(w, dp) { var n = Number(w) / 1e18; var l = RU() ? 'ru-RU' : 'en-US'; return n.toLocaleString(l, { maximumFractionDigits: dp == null ? (n >= 1000 ? 0 : n >= 1 ? 2 : 6) : dp }); }
  function parseAmt(x) { x = String(x || '').trim().replace(/\s/g, '').replace(',', '.'); if (!/^\d*\.?\d*$/.test(x) || x === '' || x === '.') return null; var p = x.split('.'), f = (p[1] || '').slice(0, 18).padEnd(18, '0'); var v = BigInt(p[0] || '0') * 10n ** 18n + BigInt(f); return v > 0n ? v : null; }
  function shortErr(e) { var m = (e && (e.shortMessage || e.reason || e.message)) || String(e); if (/reject|denied|cancel/i.test(m)) m = RU() ? 'Отменено в кошельке' : 'Cancelled in the wallet'; return m.length > 140 ? m.slice(0, 140) + '…' : m; }
  function txA(h) { return ' <a href="' + CHN.scan + '/tx/' + h + '" target="_blank" rel="noopener">tx ↗</a>'; }

  var WAL = { acct: null, quai: null, qoge: null, subs: [] };
  function prov() { var b = window.quai || window.ethereum; if (b && (b.isBlip || b._isSwiftBlip)) return b; return window.pelagus || null; }
  function walOn(fn) { WAL.subs.push(fn); }
  function walEmit() { WAL.subs = WAL.subs.filter(function (f) { try { return f() !== false; } catch (e) { return false; } }); }
  function connect() {
    var p = prov(); if (!p) return Promise.reject(new Error(t('noWal')));
    return p.request({ method: 'quai_requestAccounts' }).then(function (a) { WAL.acct = a && a[0] || null; if (!WAL.acct) throw new Error(t('noWal')); return refresh(); });
  }
  function refresh() {
    if (!WAL.acct) return Promise.resolve();
    return Promise.all([rpc('quai_getBalance', [WAL.acct, 'latest']), call(CHN.qoge, '0x70a08231' + pad(WAL.acct))]).then(function (r) { WAL.quai = big(r[0]); WAL.qoge = big(r[1]); walEmit(); }).catch(function () {});
  }
  function send(to, data, value) { return prov().request({ method: 'quai_sendTransaction', params: [{ from: WAL.acct, to: to, data: data, value: value || '0x0' }] }).then(function (h) { return typeof h === 'string' ? h : (h && h.hash) || ''; }); }
  // A burn is confirmed when the receipt arrives, or when the wallet's QOGE balance has dropped by the amount
  // (some wallets return a hash the node does not index the same way).
  function waitBurn(h, before, amt) {
    var end = Date.now() + 240000;
    return (function poll() {
      return Promise.all([
        h ? rpc('quai_getTransactionReceipt', [h]).catch(function () { return null; }) : Promise.resolve(null),
        before != null ? call(CHN.qoge, '0x70a08231' + pad(WAL.acct)).then(big).catch(function () { return null; }) : Promise.resolve(null)
      ]).then(function (x) {
        var r = x[0], bal = x[1];
        if (r) { if (r.status === '0x1' || r.status === 1) return r; throw new Error(RU() ? 'Транзакция не прошла' : 'Transaction failed'); }
        if (bal != null && bal <= before - amt) return { status: '0x1' };
        if (Date.now() > end) throw new Error(RU() ? 'Сеть долго не подтверждает. Проверь транзакцию в обозревателе.' : 'The network is slow. Check the transaction in the explorer.');
        return new Promise(function (ok) { setTimeout(ok, 1500); }).then(poll);
      });
    })();
  }
  function waitTx(h) {
    var end = Date.now() + 240000;
    return (function poll() {
      return rpc('quai_getTransactionReceipt', [h]).catch(function () { return null; }).then(function (r) {
        if (r) { if (r.status === '0x1' || r.status === 1) return r; throw new Error(RU() ? 'Транзакция не прошла' : 'Transaction failed'); }
        if (Date.now() > end) throw new Error(RU() ? 'Сеть долго не подтверждает. Проверь транзакцию в обозревателе.' : 'The network is slow. Check the transaction in the explorer.');
        return new Promise(function (ok) { setTimeout(ok, 1500); }).then(poll);
      });
    })();
  }
  function walBar(b, w) {
    var d = el('div', 'q-wal m-in');
    function draw() {
      if (!d.isConnected && w.body !== b) return false;
      d.innerHTML = WAL.acct
        ? '<span>' + I.pc.replace('<svg', '<svg width="14" height="14"') + ' ' + esc(WAL.acct.slice(0, 6) + '…' + WAL.acct.slice(-4)) + '</span><span class="q-bal">' + (WAL.quai != null ? fq(WAL.quai, 2) + ' QUAI · ' + fq(WAL.qoge, 0) + ' QOGE' : '…') + '</span>'
        : '<span>' + t('wal') + ': —</span><button class="m-btn" type="button">' + t('con') + '</button>';
      var bt = d.querySelector('button'); if (bt) bt.onclick = function () { connect().catch(function (e) { w.log(shortErr(e), 'bad'); }); };
    }
    walOn(draw); draw(); return d;
  }

  // ---------- SWAP.EXE ----------
  var SWP = { side: 'buy', q: null, n: 0 };
  function openSwap() {
    makeWin('swap', { title: 'SWAP.EXE — ' + t('swap'), icon: 'swap', w: 380, h: 400, build: function (b, w) {
      b.classList.add('q-app');
      b.innerHTML = '<div class="q-tabs"><button class="m-btn" data-s="buy">' + t('buy') + '</button><button class="m-btn" data-s="sell">' + t('sell') + '</button></div>' +
        '<label class="q-lb"><span class="q-pay"></span><span class="q-row"><input class="m-in q-inp" inputmode="decimal" autocomplete="off" placeholder="0"><b class="q-u"></b><button class="m-btn q-max" type="button">' + t('max') + '</button></span></label>' +
        '<div class="q-kv m-in"><div><span>' + t('get') + '</span><b class="q-out">—</b></div><div><span>' + t('minG') + '</span><b class="q-min">—</b></div><div><span>' + t('imp') + '</span><b class="q-imp">—</b></div></div>' +
        '<button class="m-btn q-go" type="button">' + t('go') + '</button><div class="q-log"></div><button class="m-btn q-tol" type="button" hidden>' + t('toLaunch') + '</button><p class="q-note">' + t('swNote') + '</p>';
      b.insertBefore(walBar(b, w), b.firstChild);
      var $ = function (s) { return b.querySelector(s); };
      w.log = function (h, c) { $('.q-log').className = 'q-log ' + (c || ''); $('.q-log').innerHTML = h; };
      function side(x) { SWP.side = x; b.querySelectorAll('[data-s]').forEach(function (k) { k.classList.toggle('on', k.dataset.s === x); }); $('.q-pay').textContent = t('pay'); $('.q-u').textContent = x === 'buy' ? 'QUAI' : 'QOGE'; quote(); }
      function path() { return SWP.side === 'buy' ? [CHN.wq, CHN.qoge] : [CHN.qoge, CHN.wq]; }
      function enc2() { var p = path(); return u(2) + pad(p[0]) + pad(p[1]); }
      function quote() {
        var amt = parseAmt($('.q-inp').value), id = ++SWP.n;
        if (!amt) { $('.q-out').textContent = $('.q-min').textContent = $('.q-imp').textContent = '—'; SWP.q = null; return; }
        Promise.all([call(CHN.router, '0xd06ca61f' + u(amt) + u(64) + enc2()), call(CHN.pair, '0x0902f1ac'), call(CHN.pair, '0x0dfe1681')]).then(function (r) {
          if (id !== SWP.n) return;
          var out = word(r[0], 3), r0 = word(r[1], 0), r1 = word(r[1], 1), t0 = '0x' + r[2].slice(-40).toLowerCase();
          var rq = t0 === CHN.wq.toLowerCase() ? r0 : r1, rt = t0 === CHN.wq.toLowerCase() ? r1 : r0;   // reserves: QUAI, QOGE
          var spot = SWP.side === 'buy' ? Number(rt) / Number(rq) : Number(rq) / Number(rt), got = Number(out) / Number(amt);
          var imp = Math.max(0, (1 - got / spot / 0.997) * 100);
          SWP.q = { amt: amt, out: out, min: out * 97n / 100n };
          var unit = SWP.side === 'buy' ? ' QOGE' : ' QUAI';
          $('.q-out').textContent = fq(out) + unit; $('.q-min').textContent = fq(SWP.q.min) + unit;
          $('.q-imp').textContent = imp.toFixed(imp < 1 ? 2 : 1) + '%'; $('.q-imp').className = 'q-imp' + (imp > 5 ? ' q-bad' : imp > 2 ? ' q-warn' : '');
          if (imp > 5) w.log(t('impHi'), 'warn'); else if (/warn/.test($('.q-log').className)) w.log('');
        }).catch(function () { if (id === SWP.n) $('.q-out').textContent = '—'; });
      }
      b.querySelectorAll('[data-s]').forEach(function (k) { k.onclick = function () { side(k.dataset.s); }; });
      var deb; $('.q-inp').oninput = function () { clearTimeout(deb); deb = setTimeout(quote, 300); };
      $('.q-max').onclick = function () {
        if (!WAL.acct) return;
        var v = SWP.side === 'buy' ? (WAL.quai > 2n * 10n ** 17n ? WAL.quai - 2n * 10n ** 17n : 0n) : WAL.qoge;   // keep 0.2 QUAI for gas
        $('.q-inp').value = (Number(v / 10n ** 12n) / 1e6).toString(); quote();
      };
      $('.q-tol').onclick = function () { openLaunch(); };
      $('.q-go').onclick = function () {
        var go = WAL.acct ? Promise.resolve() : connect();
        $('.q-go').disabled = true;
        go.then(function () {
          var amt = parseAmt($('.q-inp').value); if (!amt) throw new Error(t('sBad'));
          var dl = u(Math.floor(Date.now() / 1000) + 1200);
          return call(CHN.router, '0xd06ca61f' + u(amt) + u(64) + enc2()).then(function (r) {
            var min = word(r, 3) * 97n / 100n;
            if (SWP.side === 'buy') {
              if (WAL.quai != null && WAL.quai < amt) throw new Error(t('sLow'));
              w.log(t('sWait'), 'wait');
              return send(CHN.router, '0x7ff36ab5' + u(min) + u(128) + pad(WAL.acct) + dl + enc2(), '0x' + amt.toString(16));
            }
            if (WAL.qoge != null && WAL.qoge < amt) throw new Error(t('sLow'));
            return call(CHN.qoge, '0xdd62ed3e' + pad(WAL.acct) + pad(CHN.router)).then(function (al) {
              if (big(al) >= amt) return;
              w.log(t('sApp'), 'wait');
              return send(CHN.qoge, '0x095ea7b3' + pad(CHN.router) + u(amt)).then(function (h) { w.log(t('sConf') + txA(h), 'wait'); return waitTx(h); });
            }).then(function () { w.log(t('sWait'), 'wait'); return send(CHN.router, '0x18cbafe5' + u(amt) + u(min) + u(160) + pad(WAL.acct) + dl + enc2()); });
          });
        }).then(function (h) {
          if (!h) return;
          w.log(t('sConf') + txA(h), 'wait');
          return waitTx(h).then(function () { w.log(t('ok') + txA(h), 'ok'); if (SWP.side === 'buy') $('.q-tol').hidden = false; refresh(); quote(); });
        }).catch(function (e) { w.log(esc(shortErr(e)), 'bad'); }).then(function () { $('.q-go').disabled = false; });
      };
      side(SWP.side);
    } });
  }

  // ---------- LAUNCH.EXE ----------
  var VESC = 5.03, RM = 3390;   // Mars: escape velocity km/s, radius km
  function burnFrac(q) { return 0.993 * (1 - Math.exp(-Math.log10(1 + q / 200) / 1.25)); }   // share of escape speed; never reaches 1
  function apexKm(f) { return RM / (1 / (f * f) - 1); }   // energy conservation with real gravity falloff
  function stLoad() { try { return JSON.parse(localStorage.getItem('qoge-launch') || '{}') || {}; } catch (e) { return {}; } }
  function stSave(o) { try { localStorage.setItem('qoge-launch', JSON.stringify(o)); } catch (e) {} }
  function kmTxt(v) { return Math.round(v).toLocaleString(RU() ? 'ru-RU' : 'en-US') + ' ' + t('km'); }
  function openLaunch() {
    makeWin('launch', { title: 'LAUNCH.EXE — ' + t('launch'), icon: 'rocket', w: 640, h: 540, build: function (b, w) {
      b.classList.add('q-app', 'q-launch');
      b.innerHTML = '<div class="q-sky m-in"><canvas></canvas></div>' +
        '<div class="q-ctl"><label class="q-lb"><span>' + t('fuelL') + '</span><span class="q-row"><input class="m-in q-inp" inputmode="decimal" autocomplete="off" value="' + (LAUNCH_PRE || '10000') + '"><b>QOGE</b></span></label>' +
        '<div class="q-pre"><button class="m-btn" data-v="1000">1K</button><button class="m-btn" data-v="10000">10K</button><button class="m-btn" data-v="100000">100K</button><button class="m-btn" data-v="1000000">1M</button><button class="m-btn" data-v="max">' + t('max') + '</button></div>' +
        '<label class="q-agree"><input type="checkbox"> <span>' + t('agree') + '</span></label>' +
        '<div class="q-btns"><button class="m-btn q-go q-burn" type="button">' + t('burnGo') + '</button><button class="m-btn q-sw" type="button">⇄ SWAP.EXE</button></div>' +
        '<div class="q-log"></div><div class="q-stats m-in"></div></div>';
      b.querySelector('.q-ctl').insertBefore(walBar(b, w), b.querySelector('.q-ctl').firstChild);
      var $ = function (s) { return b.querySelector(s); };
      w.log = function (h, c) { $('.q-log').className = 'q-log ' + (c || ''); $('.q-log').innerHTML = h; };
      var st = stLoad(), deadBal = null;
      function stats() {
        $('.q-stats').innerHTML = '<div><span>' + t('best') + '</span><b>' + (st.best ? kmTxt(st.best) : '—') + '</b></div><div><span>' + t('mine') + '</span><b>' + (st.burned ? fq(BigInt(st.burned)) + ' QOGE' : '—') + '</b></div><div><span>' + t('all') + '</span><b>' + (deadBal != null ? fq(deadBal) + ' QOGE' : '…') + '</b></div>';
      }
      function loadDead() { call(CHN.qoge, '0x70a08231' + pad(CHN.dead)).then(function (r) { deadBal = big(r); stats(); }).catch(function () {}); }
      stats(); loadDead();
      b.querySelectorAll('[data-v]').forEach(function (k) { k.onclick = function () { if (k.dataset.v === 'max') { if (WAL.qoge != null) $('.q-inp').value = String(Number(WAL.qoge / 10n ** 12n) / 1e6); } else $('.q-inp').value = k.dataset.v; }; });
      $('.q-sw').onclick = function () { openSwap(); };
      LAUNCH_PRE = null;
      var G = sceneInit($('canvas'), w); G.best = st.best || 0;
      w.log(t('ready'));
      function busy(x) { $('.q-burn').disabled = x; }
      $('.q-burn').onclick = function () {
        if (G.running) return;
        var amt = parseAmt($('.q-inp').value); if (!amt) { w.log(t('sBad'), 'bad'); return; }
        if (!$('.q-agree input').checked) { w.log(t('mustAgree'), 'bad'); return; }
        busy(true); var before = null;
        (WAL.acct ? refresh() : connect()).then(function () {
          if (WAL.qoge != null && WAL.qoge < amt) throw new Error(t('sLow'));
          before = WAL.qoge;
          w.log(t('bWait'), 'wait');
          return passTag().then(function (tg) { return send(CHN.qoge, '0xa9059cbb' + pad(CHN.dead) + u(amt + tg)); });   // + tag in the last wei links Discord (QOGE Pass)
        }).then(function (h) {
          w.log(t('bConf') + txA(h), 'wait');
          // The rocket starts right after the wallet signs; the network confirms in the background.
          // The record and "you burned" count only once the burn is confirmed on chain.
          var landed = null, ok = null, finish = function () {
            if (ok && landed != null && landed > (st.best || 0)) { st.best = Math.round(landed); stSave(st); }
            G.best = st.best || 0; stats();
          };
          G.launch(Number(amt / 10n ** 18n), function (apex) { landed = apex; finish(); });
          return waitBurn(h, before, amt).then(function () {
            ok = true;
            st.burned = (BigInt(st.burned || 0) + amt).toString(); stSave(st); finish();
            w.log(t('bOk') + fq(amt) + ' QOGE' + txA(h), 'ok'); refresh(); loadDead(); passAfterBurn(); setTimeout(function () { var m = S.wins.mission; if (m && m.reload) m.reload(); }, 15000);
          }, function (e) { ok = false; throw e; });
        }).catch(function (e) { w.log(esc(shortErr(e)), 'bad'); }).then(function () { busy(false); });
      };
    }, onClose: function (w) { if (w.G) w.G.stop(); } });
  }

  window.__m98open = function (k) { if (!S.mounted || !root || !root.isConnected) return false; enter(k === 'swap' ? openSwap : k === 'pass' ? openPass : k === 'mission' ? openMission : openLaunch); return true; };

  // ---------- PASS.EXE: QOGE Pass = burn QOGE worth 30 USD in total (only QOGE / ≈ QUAI is shown, never dollars) ----------
  Object.assign(TX.ru, { pass: 'QOGE Pass', pH: 'QOGE PASS', pTxt: 'Сожги топливо, чтобы получить Pass — право голоса в будущих решениях спасательной миссии (DAO).',
    pPrice: 'Pass = ', pRate: 'курс меняется вместе с ценой QOGE', pBurned: 'Ты сжёг', pLeft: 'Осталось сжечь', pHave: '✓ Pass твой. Он закреплён за кошельком навсегда.',
    pConn: 'Подключи кошелёк, чтобы увидеть свой прогресс.', pGo: '🔥 Жечь топливо', pDcOk: 'Discord привязан: роль QOGE Pass выдаётся автоматически.',
    pDcNext: 'Discord: следующее сжигание из этого кошелька привяжет твой аккаунт.', pDcNo: 'Роль в Discord: напиши /pass в нашем Discord и открой свою ссылку.',
    pWait: 'Проверяем блокчейн…', pAll: 'Сжигания из любого места тоже считаются: сайт видит все переводы QOGE на 0x…dEaD.' });
  Object.assign(TX.en, { pass: 'QOGE Pass', pH: 'QOGE PASS', pTxt: 'Burn fuel to get the Pass — the right to vote in the future decisions of the rescue mission (DAO).',
    pPrice: 'Pass = ', pRate: 'the rate follows the QOGE price', pBurned: 'You burned', pLeft: 'Left to burn', pHave: '✓ The Pass is yours. It stays with the wallet forever.',
    pConn: 'Connect your wallet to see your progress.', pGo: '🔥 Burn fuel', pDcOk: 'Discord linked: the QOGE Pass role is given automatically.',
    pDcNext: 'Discord: the next burn from this wallet links your account.', pDcNo: 'Discord role: type /pass in our Discord and open your link.',
    pWait: 'Checking the blockchain…', pAll: 'Burns made anywhere count too: the site sees every QOGE transfer to 0x…dEaD.' });
  var PASS = { uid: null, tag: null, st: null };
  try { var pm = location.search.match(/[?&]pass=(\d{15,22})/); if (pm) localStorage.setItem('qoge-pass-uid', pm[1]); PASS.uid = localStorage.getItem('qoge-pass-uid'); } catch (e) {}
  function passTag() {
    if (!PASS.uid) return Promise.resolve(0n);
    if (PASS.tag != null) return Promise.resolve(PASS.tag);
    return fetch('/api/pass?action=tag&uid=' + PASS.uid).then(function (r) { return r.json(); }).then(function (j) { PASS.tag = BigInt(j.tag || 0); return PASS.tag; }).catch(function () { return 0n; });
  }
  function passStatus() {
    if (!WAL.acct) return Promise.resolve(null);
    return fetch('/api/pass?action=status&addr=' + WAL.acct).then(function (r) { return r.json(); }).then(function (j) { if (j && j.addr) { PASS.st = j; walEmit(); } return j; }).catch(function () { return null; });
  }
  function passAfterBurn() {   // the explorer needs a few seconds to index the burn
    var n = 0;
    (function again() { setTimeout(function () { fetch('/api/pass?action=scan', { method: 'POST' }).catch(function () {}).then(passStatus).then(function () { if (++n < 4 && !(PASS.st && PASS.st.has && PASS.st.discord)) again(); }); }, n ? 9000 : 5000); })();
  }
  function passBadge(on, uid) {
    var C = on ? '#ffb000' : '#5d6670', INK = '#141110', BG = '#0c1118', PCB = '#132029', CREAM = on ? '#f4f0ec' : '#9aa3ab', id = 'p' + (uid || Math.random().toString(36).slice(2, 7)), g = on ? ' filter="url(#gl' + id + ')"' : '';
    return '<svg viewBox="0 0 120 120" class="q-pbadge' + (on ? ' on' : '') + '" aria-hidden="true"><defs><filter id="gl' + id + '" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<radialGradient id="vg' + id + '" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="' + PCB + '"/><stop offset="1" stop-color="' + BG + '"/></radialGradient><clipPath id="cp' + id + '"><circle cx="60" cy="58" r="30"/></clipPath>' +
      '<path id="ta' + id + '" d="M60 60 m-44 0 a44 44 0 1 1 88 0"/><path id="tb' + id + '" d="M16 60 a44 44 0 0 0 88 0"/></defs>' +
      '<circle cx="60" cy="60" r="56" fill="url(#vg' + id + ')" stroke="' + INK + '" stroke-width="5"/><circle cx="60" cy="60" r="50.5" fill="none" stroke="' + C + '" stroke-width="1.6"' + g + '/>' +
      '<circle cx="60" cy="60" r="53" fill="none" stroke="' + C + '" stroke-width="3" stroke-dasharray="1 5.6" opacity=".55"/>' +
      '<text font-family="IBM Plex Mono,Consolas,monospace" font-size="7.2" font-weight="700" letter-spacing="1.6" fill="' + C + '"' + g + '><textPath href="#ta' + id + '" startOffset="50%" text-anchor="middle">QOGE · LAUNCH PASS</textPath></text>' +
      '<text font-family="IBM Plex Mono,Consolas,monospace" font-size="6.4" font-weight="700" letter-spacing="1.4" fill="' + C + '" opacity=".85"><textPath href="#tb' + id + '" startOffset="50%" text-anchor="middle">VOTE · RESCUE MISSION</textPath></text>' +
      '<path d="M13 60 l1.6-1.6 1.6 1.6-1.6 1.6z M104 60 l1.6-1.6 1.6 1.6-1.6 1.6z" fill="' + C + '"/>' +
      '<circle cx="60" cy="58" r="32" fill="#05080c" stroke="' + C + '" stroke-width="1.8"' + g + '/><g clip-path="url(#cp' + id + ')"' + (on ? '' : ' opacity=".55"') + '>' +
      '<circle cx="44" cy="40" r=".9" fill="' + CREAM + '"/><circle cx="76" cy="36" r="1.1" fill="' + CREAM + '"/><circle cx="40" cy="56" r=".7" fill="' + CREAM + '"/>' +
      '<circle cx="78" cy="42" r="3.4" fill="' + (on ? '#3b8fe0' : '#4a5560') + '"' + g + '/>' +
      '<ellipse cx="60" cy="98" rx="44" ry="20" fill="' + (on ? '#d9542f' : '#4a3a36') + '"/><ellipse cx="46" cy="82" rx="4" ry="1.2" fill="#000" opacity=".3"/><ellipse cx="72" cy="84" rx="5" ry="1.3" fill="#000" opacity=".3"/>' +
      '<path d="M44 79 V52 M48 79 V52 M44 56 L48 60 M48 56 L44 60 M44 64 L48 68 M48 64 L44 68 M44 72 L48 76 M48 72 L44 76 M48 58 H53" stroke="' + C + '" stroke-width="1" opacity=".85"/><rect x="52" y="78" width="16" height="3" fill="' + CREAM + '" opacity=".7"/>' +
      '<path d="M60 40 c5.2 4 6.6 11 6 19 h-12 c-.6-8 .8-15 6-19 z" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.2"/><path d="M60 40 c2.6 2 3.4 3.8 3.8 5.4 h-7.6 c.4-1.6 1.2-3.4 3.8-5.4 z" fill="' + (on ? '#ff4a4a' : '#6a5a5a') + '"/>' +
      '<circle cx="60" cy="51" r="2.6" fill="' + (on ? '#f5c542' : '#7a7a6a') + '" stroke="' + INK + '" stroke-width="1"/><path d="M54.4 55 l-4 6 4-1z M65.6 55 l4 6-4-1z" fill="' + (on ? '#ff4a4a' : '#6a5a5a') + '" stroke="' + INK + '" stroke-width=".8"/>' +
      (on ? '<path d="M56.5 59 h7 l-3.5 13 z" fill="#ffb020"' + g + '><animate attributeName="opacity" values="1;.55;1" dur=".5s" repeatCount="indefinite"/></path><path d="M58.2 59 h3.6 l-1.8 7 z" fill="#fff3b0"/>' : '') +
      '</g><rect x="41" y="92" width="38" height="12" rx="2.4" fill="#05080c" stroke="' + C + '" stroke-width="1.3"/>' +
      '<text x="60" y="101.2" text-anchor="middle" font-family="IBM Plex Mono,Consolas,monospace" font-weight="700" font-size="8.6" letter-spacing="1.6" fill="' + C + '"' + g + '>' + (on ? 'PASS' : 'LOCKED') + '</text>' +
      '<circle cx="86" cy="34" r="2.2" fill="' + (on ? '#3dff8f' : '#ff4a4a') + '"' + g + '><animate attributeName="opacity" values="1;.25;1" dur="1.2s" repeatCount="indefinite"/></circle></svg>';
  }
  I.pass = '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#0c1118" stroke="#000"/><circle cx="16" cy="16" r="11.5" fill="none" stroke="#ffb000" stroke-width="1.4"/><path d="M16 7c2.6 2 3.4 5.4 3 10h-6c-.4-4.6.4-8 3-10z" fill="#f2f2f2"/><path d="M8 23q8-5 16 0v3H8z" fill="#d9542f"/><path d="M14.5 17h3l-1.5 5z" fill="#ffb020"/></svg>';
  var PQ = null;
  function openPass() {
    makeWin('pass', { title: 'PASS.EXE — ' + t('pass'), icon: 'pass', w: 470, h: 560, build: function (b, w) {
      b.classList.add('q-app', 'q-passw');
      var $ = function (s) { return b.querySelector(s); };
      b.innerHTML = '<div class="q-pass-top"><div class="q-pass-b"></div><div class="q-pass-h">' + t('pH') + '</div><p class="q-pass-t">' + t('pTxt') + '</p></div>' +
        '<div class="q-pass-st m-in"></div><button class="m-btn q-go q-burn q-pgo" type="button">' + t('pGo') + '</button><button class="m-btn q-mopen" type="button">' + t('mOpen') + '</button><div class="q-pass-dc q-note"></div><p class="q-note">' + t('pAll') + '</p>';
      b.insertBefore(walBar(b, w), $('.q-pass-st'));
      w.log = function () {};
      function nf(v) { return Math.round(v).toLocaleString(RU() ? 'ru-RU' : 'en-US'); }
      function draw() {
        if (!b.isConnected && w.body !== b) return false;
        var s = PASS.st && WAL.acct && PASS.st.addr === WAL.acct.toLowerCase() ? PASS.st : null, on = !!(s && s.has);
        $('.q-pass-b').innerHTML = passBadge(on, 'w');
        var price = PQ ? '<div class="q-pass-pr"><b>' + t('pPrice') + nf(PQ.passQoge) + ' QOGE</b>' + (PQ.passQuai ? ' ≈ ' + nf(PQ.passQuai) + ' QUAI' : '') + '<br><span>' + t('pRate') + '</span></div>' : '';
        var body;
        if (!WAL.acct) body = '<div>' + t('pConn') + '</div>';
        else if (!s) body = '<div>' + t('pWait') + '</div>';
        else if (on) body = '<div class="q-ok">' + t('pHave') + '</div><div class="q-kv2"><span>' + t('pBurned') + '</span><b>' + nf(s.burned) + ' QOGE</b></div>';
        else body = '<div class="q-bar"><i style="width:' + Math.max(2, s.share * 100).toFixed(1) + '%"></i></div>' +
          '<div class="q-kv2"><span>' + t('pBurned') + '</span><b>' + nf(s.burned) + ' QOGE</b></div>' +
          '<div class="q-kv2"><span>' + t('pLeft') + '</span><b>' + nf(s.needQoge || 0) + ' QOGE' + (s.needQuai ? ' ≈ ' + nf(s.needQuai) + ' QUAI' : '') + '</b></div>';
        $('.q-pass-st').innerHTML = (on ? '' : price) + body;
        $('.q-pgo').hidden = on && (!PASS.uid || s.discord);
        $('.q-pass-dc').textContent = !PASS.uid ? t('pDcNo') : s && s.discord ? t('pDcOk') : t('pDcNext');
      }
      walOn(function () { if (draw() === false) return false; });
      fetch('/api/pass?action=quote').then(function (r) { return r.json(); }).then(function (j) { if (j && j.passQoge) { PQ = j; draw(); } }).catch(function () {});
      $('.q-mopen').onclick = function () { openMission(); };
      $('.q-pgo').onclick = function () { var s = PASS.st; LAUNCH_PRE = s && !s.has && s.needQoge ? String(s.needQoge) : (s && s.has ? '1' : null); openLaunch(); };
      draw(); if (WAL.acct) passStatus();
    } });
  }
  // ---------- MISSION.EXE: mission leaders board (everyone who burned fuel; Pass holders = mission leaders) ----------
  Object.assign(TX.ru, { mis: 'Руководители миссии', mH: 'РУКОВОДИТЕЛИ МИССИИ', mSub: 'Владельцы QOGE Pass решают судьбу спасательной миссии. Ниже все, кто жёг топливо.',
    mAddr: 'Адрес', mBurn: 'Сожжено', mSt: 'Статус', mLead: 'Pass', mWay: 'в пути', mYou: 'ты', mNone: 'Пока никто не сжёг топливо. Стань первым руководителем миссии.',
    mTot: function (l, b, q) { return 'Руководителей: ' + l + ' · сжигали: ' + b + ' · всего сожжено: ' + q + ' QOGE'; }, mOpen: '👥 Руководители миссии', mLoad: 'Загрузка…' });
  Object.assign(TX.en, { mis: 'Mission leaders', mH: 'MISSION LEADERS', mSub: 'QOGE Pass holders decide the fate of the rescue mission. Below is everyone who burned fuel.',
    mAddr: 'Address', mBurn: 'Burned', mSt: 'Status', mLead: 'Pass', mWay: 'on the way', mYou: 'you', mNone: 'Nobody has burned fuel yet. Be the first mission leader.',
    mTot: function (l, b, q) { return 'Leaders: ' + l + ' · burners: ' + b + ' · burned in total: ' + q + ' QOGE'; }, mOpen: '👥 Mission leaders', mLoad: 'Loading…' });
  I.mission = '<svg viewBox="0 0 32 32"><rect x="3" y="5" width="26" height="22" fill="#fff" stroke="#000"/><rect x="3" y="5" width="26" height="5" fill="#000080"/><circle cx="9" cy="15" r="2.2" fill="#ffb000" stroke="#000" stroke-width=".6"/><circle cx="9" cy="21" r="2.2" fill="#ffb000" stroke="#000" stroke-width=".6"/><path d="M13 15h12M13 21h9" stroke="#000" stroke-width="1.6"/></svg>';
  function openMission() {
    makeWin('mission', { title: 'MISSION.EXE — ' + t('mis'), icon: 'mission', w: 540, h: 480, build: function (b, w) {
      b.classList.add('q-app', 'q-misw');
      b.innerHTML = '<div class="q-mis-top"><div class="q-mis-b">' + passBadge(true, 'm') + '</div><div><div class="q-pass-h">' + t('mH') + '</div><p class="q-pass-t">' + t('mSub') + '</p></div></div>' +
        '<div class="q-mis-tot q-note">' + t('mLoad') + '</div><div class="q-mis-list m-in"><table><thead><tr><th>#</th><th>' + t('mAddr') + '</th><th class="r">' + t('mBurn') + '</th><th>' + t('mSt') + '</th></tr></thead><tbody></tbody></table></div>';
      var $ = function (s) { return b.querySelector(s); };
      function nf(v) { return Math.round(v).toLocaleString(RU() ? 'ru-RU' : 'en-US'); }
      function load() {
        fetch('/api/pass?action=board').then(function (r) { return r.json(); }).then(function (d) {
          if (!b.isConnected) return;
          var me = WAL.acct ? WAL.acct.toLowerCase() : '', rows = (d && d.rows) || [];
          $('.q-mis-tot').textContent = t('mTot')(d.leaders || 0, d.burners || 0, nf(d.total || 0));
          $('tbody').innerHTML = rows.length ? rows.map(function (r, i) {
            return '<tr class="' + (r.has ? 'lead' : '') + (r.a === me ? ' me' : '') + '"><td>' + (i + 1) + '</td><td><a href="' + CHN.scan + '/address/' + r.a + '" target="_blank" rel="noopener">' + esc(r.a.slice(0, 8) + '…' + r.a.slice(-6)) + '</a>' + (r.a === me ? ' <i>(' + t('mYou') + ')</i>' : '') + '</td>' +
              '<td class="r">' + nf(r.q) + ' QOGE</td><td>' + (r.has ? '<span class="q-mis-pass">★ ' + t('mLead') + '</span>' : '<span class="q-mis-way"><span class="q-bar sm"><i style="width:' + Math.max(3, r.share * 100).toFixed(0) + '%"></i></span>' + Math.round(r.share * 100) + '%</span>') + '</td></tr>';
          }).join('') : '<tr><td colspan="4" class="q-mis-none">' + t('mNone') + '</td></tr>';
        }).catch(function () { $('.q-mis-tot').textContent = '—'; });
      }
      load(); w.reload = load;
    } });
  }

  var LAUNCH_PRE = null;
  walOn(function () { if (WAL.acct && (!PASS.st || PASS.st.addr !== WAL.acct.toLowerCase()) && !PASS.busy) { PASS.busy = 1; passStatus().then(function () { PASS.busy = 0; }); } });

  // rocket scene: a canvas drawn every frame while the window is open
  function sceneInit(cv, w) {
    if (w.G) w.G.stop();
    var G = { running: false, alive: true, t0: 0, f: 0, apex: 0, phase: 'pad', msg: '', stars: [] };
    w.G = G;
    for (var i = 0; i < 90; i++) G.stars.push([Math.random(), Math.random(), Math.random() * 1.5 + .3]);
    var x = cv.getContext('2d'), W = 0, H = 0;
    function size() { var r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width) return false; if (W !== r.width || H !== r.height) { W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); } x.setTransform(d, 0, 0, d, 0, 0); return true; }
    // timeline (seconds): 0-1 ignition, 1-T1 burn, T1-T2 coast up, T2-T3 fall, then landing
    function curve(s) {
      var T1 = 1 + 2.6 * G.f + .6, T2 = T1 + 1.6 + 2 * G.f, T3 = T2 + 2.4;
      var alt, v, thrust = false, flip = false;
      if (s < 1) { alt = 0; v = 0; thrust = true; }
      else if (s < T1) { var k = (s - 1) / (T1 - 1); alt = G.apex * .45 * k * k; v = VESC * G.f * k; thrust = true; }
      else if (s < T2) { var k2 = (s - T1) / (T2 - T1); alt = G.apex * (.45 + .55 * (1 - (1 - k2) * (1 - k2))); v = VESC * G.f * (1 - k2); }
      else if (s < T3) { var k3 = (s - T2) / (T3 - T2); alt = G.apex * (1 - k3 * k3); v = VESC * G.f * k3; flip = true; }
      else { alt = 0; v = 0; flip = s - T3 < .2; }
      return { alt: Math.max(0, alt), v: v, thrust: thrust, flip: flip, done: s > T3 + 2.2, landed: s >= T3, T1: T1, out: s >= T1 && s < T1 + 1.4 };
    }
    G.launch = function (qoge, cb) { G.f = burnFrac(qoge); G.apex = apexKm(G.f); G.t0 = performance.now(); G.running = true; G.cb = cb; G.msg = ''; G.phase = 'fly'; };
    G.stop = function () { G.alive = false; };
    function rocket(cx, cy, s, ang, thrust, tm) {
      x.save(); x.translate(cx, cy); x.rotate(ang); x.scale(s, s);
      if (thrust) { var fl = 18 + Math.sin(tm * 40) * 5 + Math.random() * 4; var g = x.createLinearGradient(0, 14, 0, 14 + fl); g.addColorStop(0, '#fff6b0'); g.addColorStop(.4, '#ffb020'); g.addColorStop(1, 'rgba(255,60,0,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(-6, 14); x.lineTo(6, 14); x.lineTo(0, 14 + fl); x.closePath(); x.fill(); }
      x.fillStyle = '#d23a2a'; x.beginPath(); x.moveTo(-8, 6); x.lineTo(-15, 16); x.lineTo(-8, 13); x.closePath(); x.fill(); x.beginPath(); x.moveTo(8, 6); x.lineTo(15, 16); x.lineTo(8, 13); x.closePath(); x.fill();
      x.fillStyle = '#f2f2f2'; x.strokeStyle = '#222'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, -24); x.bezierCurveTo(10, -14, 10, 4, 8, 14); x.lineTo(-8, 14); x.bezierCurveTo(-10, 4, -10, -14, 0, -24); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = '#d23a2a'; x.beginPath(); x.moveTo(0, -24); x.bezierCurveTo(5, -19, 6, -16, 6.5, -14); x.lineTo(-6.5, -14); x.bezierCurveTo(-6, -16, -5, -19, 0, -24); x.fill();
      x.fillStyle = '#f5c542'; x.beginPath(); x.arc(0, -4, 4.2, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#7a4a1a'; x.beginPath(); x.arc(-1.2, -4.6, .9, 0, 7); x.arc(1.6, -4.6, .9, 0, 7); x.fill();
      x.restore();
    }
    function frame(now) {
      if (!G.alive || !w.open) return;
      requestAnimationFrame(frame);
      if (w.min || !size()) return;
      var MY = Math.max(H * .2, 92);
      var s = G.running ? (now - G.t0) / 1000 : 0, c = G.running ? curve(s) : { alt: 0, v: 0, thrust: false, landed: true };
      var a = c.alt, la = Math.log10(1 + a / 20) / Math.log10(1 + 120000 / 20);   // 0 on the ground .. 1 at ~120 000 km
      // sky: dusty butterscotch on the ground, black in space
      var sky = x.createLinearGradient(0, 0, 0, H), k = Math.min(1, la * 1.8);
      var mix = function (g, sp) { return 'rgb(' + g.map(function (v, i) { return Math.round(v * (1 - k) + sp[i] * k); }).join(',') + ')'; };
      sky.addColorStop(0, mix([27, 20, 48], [4, 4, 12])); sky.addColorStop(.55, mix([107, 58, 74], [6, 6, 16])); sky.addColorStop(1, mix([200, 116, 74], [10, 8, 18]));
      x.fillStyle = sky; x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff'; G.stars.forEach(function (p) { if (p[1] > .62 && k < .3) return; x.globalAlpha = Math.min(1, .25 + k * 1.1) * (.4 + .6 * Math.abs(Math.sin(now / 900 + p[0] * 20))); x.fillRect(p[0] * W, p[1] * H, p[2], p[2]); }); x.globalAlpha = 1;
      // Earth: a blue dot that grows a little near the top of the flight
      var er = 3 + 5 * la; x.fillStyle = '#3aa6d9'; x.globalAlpha = .35 + .65 * k; x.beginPath(); x.arc(W * .84, H * .16, er, 0, 7); x.fill(); x.fillStyle = '#fff'; x.globalAlpha *= .6; x.beginPath(); x.arc(W * .84 - er * .3, H * .16 - er * .3, er * .3, 0, 7); x.fill(); x.globalAlpha = 1;
      x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '10px Tahoma,Arial'; x.fillText(RU() ? 'Земля' : 'Earth', W * .84 + er + 4, H * .16 + 3);
      // Mars below: a huge disc that shrinks with altitude
      var R = W * 3 / (1 + a / 300), top = Math.max(H * .38 + 44, H - 34 - Math.min(H * .55, la * H * .9));
      var my = top + R, low = Math.max(0, 1 - a / 60);   // 1 at the pad, 0 above ~60 km
      if (low > 0) {
        // Martian sunsets are blue: a small pale sun with a blue glow just above the hills
        var sx = W * .76, sy = top - 26, sg = x.createRadialGradient(sx, sy, 0, sx, sy, 70);
        sg.addColorStop(0, 'rgba(232,244,255,' + low + ')'); sg.addColorStop(.25, 'rgba(143,196,255,' + (.8 * low) + ')'); sg.addColorStop(1, 'rgba(74,127,208,0)');
        x.fillStyle = sg; x.beginPath(); x.arc(sx, sy, 70, 0, 7); x.fill();
        x.fillStyle = 'rgba(244,250,255,' + low + ')'; x.beginPath(); x.arc(sx, sy, 6, 0, 7); x.fill();
        // far hills
        x.globalAlpha = low; x.fillStyle = '#7a3a26'; x.beginPath(); x.moveTo(0, top + 2);
        [[.1, -16], [.2, -8], [.3, -40], [.4, -12], [.53, -20], [.68, -4], [.84, -18], [1, -2]].forEach(function (h) { x.lineTo(W * h[0], top + h[1]); });
        x.lineTo(W, top + 30); x.lineTo(0, top + 30); x.closePath(); x.fill(); x.globalAlpha = 1;
      }
      var mg = x.createRadialGradient(W / 2, my - R * .2, R * .2, W / 2, my, R);
      mg.addColorStop(0, '#c8602e'); mg.addColorStop(1, '#8a2f17'); x.fillStyle = mg; x.beginPath(); x.arc(W / 2, my, R, 0, 7); x.fill();
      if (a < 40) {
        x.fillStyle = 'rgba(70,25,10,.35)'; for (var q = 0; q < 7; q++) { x.beginPath(); x.ellipse((q * 137 % 100) / 100 * W, top + 12 + (q % 3) * 7, 22 + q * 3, 4, 0, 0, 7); x.fill(); }
        x.fillStyle = '#3a2420'; x.fillRect(W / 2 - 34, top - 4, 68, 6);
        // launch tower: a lattice to the left of the pad
        var tx = W / 2 - 30, th = 78; x.strokeStyle = '#2b1a18'; x.lineWidth = 2; x.beginPath();
        x.moveTo(tx - 10, top - 4); x.lineTo(tx - 10, top - 4 - th); x.moveTo(tx, top - 4); x.lineTo(tx, top - 4 - th);
        for (var z = 0; z < th - 6; z += 13) { x.moveTo(tx - 10, top - 4 - z); x.lineTo(tx, top - 17 - z); x.moveTo(tx, top - 4 - z); x.lineTo(tx - 10, top - 17 - z); }
        if (!G.running || s < 1.2) { x.moveTo(tx, top - 4 - th * .72); x.lineTo(tx + 12, top - 4 - th * .72); x.moveTo(tx, top - 4 - th * .35); x.lineTo(tx + 12, top - 4 - th * .35); }
        x.stroke();
        // exhaust smoke at the pad
        var sm = G.running ? Math.min(1, s / 1.2) * Math.max(0, 1 - Math.max(0, s - 3) / 4) : .35;
        if (sm > 0) { x.fillStyle = 'rgba(233,220,203,' + (.85 * sm) + ')'; [[-22, 0, 26, 8], [20, 2, 24, 7], [0, -5, 18, 8], [-46, 4, 18, 5], [44, 5, 18, 5]].forEach(function (c2) { var gr = G.running ? 1 + Math.min(2, s * .6) : 1; x.beginPath(); x.ellipse(W / 2 + c2[0] * gr, top + c2[1], c2[2] * gr, c2[3] * gr, 0, 0, 7); x.fill(); }); }
      }
      // rocket position: rises from the pad to ~35% of the height, then stays while the world moves
      var ry = top - 28 - Math.min(1, a / 15) * (top - 28 - H * .38), ang = c.flip ? Math.PI : (G.running && !c.landed && !c.thrust && s > c.T1 + 1.6 && false ? 0 : 0);
      if (G.running && !c.landed && curve(s).flip) ang = Math.PI;
      var shake = c.thrust ? (Math.random() - .5) * 2 : 0;
      if (c.landed && G.running) { var ls = s - (c.T1 + 1.6 + 2 * G.f + 2.4); if (ls < 1.4) { x.fillStyle = 'rgba(180,90,50,' + (0.6 * (1 - ls / 1.4)) + ')'; x.beginPath(); x.ellipse(W / 2, top, 20 + ls * 60, 6 + ls * 14, 0, 0, 7); x.fill(); } }
      if (c.landed && G.running) { ang = .5; ry = top - 12; }
      rocket(W / 2 + shake, ry, Math.max(.8, Math.min(1.25, H / 260)), ang, c.thrust, now / 1000);
      // altitude scale on the right edge: log scale, the record is a gold mark
      var y0 = H - 40, y1 = 24, sc = function (km) { return y0 - (y0 - y1) * Math.log10(1 + km / 20) / Math.log10(1 + 120000 / 20); };
      x.strokeStyle = 'rgba(230,211,184,.45)'; x.lineWidth = 1; x.beginPath(); x.moveTo(W - 12, y1); x.lineTo(W - 12, y0); x.stroke();
      x.fillStyle = 'rgba(230,211,184,.8)'; x.font = '9px Tahoma,Arial'; x.textAlign = 'right';
      [[100, '100'], [1000, '1 000'], [10000, '10 000'], [100000, '100 000']].forEach(function (m) { var yy = sc(m[0]); x.fillRect(W - 16, yy, 8, 1); x.fillText(m[1] + ' ' + t('km'), W - 20, yy + 3); });
      if (G.best > 0) { var yb = sc(G.best); x.fillStyle = '#ffd27a'; x.fillRect(W - 20, yb - 1, 16, 2); x.fillText((RU() ? 'рекорд ' : 'best ') + kmTxt(G.best), W - 24, yb - 4); }
      x.fillStyle = '#5bd16a'; var ya = sc(a); x.beginPath(); x.moveTo(W - 13, ya); x.lineTo(W - 21, ya - 4); x.lineTo(W - 21, ya + 4); x.closePath(); x.fill(); x.textAlign = 'left';
      // HUD
      x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(8, 8, 172, 62); x.fillStyle = '#5bd16a'; x.font = 'bold 12px "IBM Plex Mono",Consolas,monospace';
      x.fillText(t('alt') + ': ' + kmTxt(a), 14, 24); x.fillText(t('vel') + ': ' + c.v.toFixed(2) + ' km/s', 14, 40);
      var fuel = G.running ? Math.max(0, 1 - Math.max(0, s - 1) / Math.max(.1, (c.T1 || 1) - 1)) : 1; x.fillStyle = '#a59e97'; x.font = '10px "IBM Plex Mono",Consolas,monospace'; x.fillText(t('esc'), 14, 54);
      x.fillStyle = '#333'; x.fillRect(14, 59, 156, 6); x.fillStyle = fuel > .25 ? '#ffb020' : '#ff4a2a'; x.fillRect(14, 59, 156 * fuel, 6);
      if (G.running && c.out) { x.fillStyle = Math.floor(now / 250) % 2 ? '#ff4a2a' : '#fff'; x.font = 'bold 16px Tahoma,Arial'; x.textAlign = 'center'; x.fillText(t('out'), W / 2, MY); x.textAlign = 'left'; }
      if (G.running && c.landed) {
        if (!G.msg) { var F = t('fails'); G.msg = F[Math.floor(Math.random() * F.length)]; }
        x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = 'bold 15px Tahoma,Arial'; x.fillText(G.msg, W / 2, MY);
        x.font = '12px Tahoma,Arial'; x.fillText(t('apex') + kmTxt(G.apex) + ' · ' + t('back'), W / 2, MY + 18); x.textAlign = 'left';
        if (c.done) { G.running = false; G.phase = 'pad'; var cb = G.cb; G.cb = null; if (cb) cb(G.apex); G.last = { msg: G.msg, apex: G.apex }; }
      }
      if (!G.running && G.last) { x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '12px Tahoma,Arial'; x.fillText(t('apex') + kmTxt(G.last.apex), W / 2, MY); x.textAlign = 'left'; }
    }
    requestAnimationFrame(frame);
    return G;
  }

  var DOCS_TXT = {
    en: [
      { f: 'README.TXT', t: 'MARS-OS 98 — the QOGE desktop\r\n\r\nchart.exe   live QOGE price (QUAI), 7 days, from Quainance.\r\nSWAP.EXE    buy or sell QOGE for QUAI right here, through the Quainance router.\r\nLAUNCH.EXE  burn QOGE as rocket fuel and try to escape Mars.\r\n\r\nYour wallet (Pelagus or Blip) signs every transaction. The site never sees your keys and never holds your coins.\r\n\r\nNot financial advice.' },
      { f: 'LAUNCH.TXT', t: 'LAUNCH.EXE — the rocket that never leaves\r\n\r\nDoge built a rocket to fly home to Earth. It needs 5.03 km/s to escape Mars. It never gets there: there is always a little fuel missing, and the rocket falls back.\r\n\r\nHow it works\r\n1. Connect your wallet.\r\n2. Choose how much QOGE to burn. More fuel = higher flight, but never escape.\r\n3. Tick the box and press "Burn fuel". Your wallet sends the QOGE to 0x000000000000000000000000000000000000dEaD.\r\n4. Nobody has the key to that address: the QOGE is gone forever. Anyone can check it on quaiscan.io.\r\n\r\nThere are no prizes, no winners and no money back. It is a burn ritual and a joke about our rocket.\r\nBurning reduces the QOGE supply forever. It does not promise any price.' },
      { f: 'SWAP.TXT', t: 'SWAP.EXE — QUAI <-> QOGE\r\n\r\nThe swap goes straight into the QOGE/WQUAI pool through the Quainance V2 router (0x002b6c6BD946D78307824A7a73DF2207d6B9928e).\r\nSlippage limit: 3%. Selling asks for one extra permission (approve) the first time.\r\n\r\nThe pool is small. Watch the "Price impact" line: above 5% you lose a noticeable part of the value.' },
      { f: 'RISKS.TXT', t: 'RISKS\r\n\r\n- QOGE is a memecoin. Its price can fall to zero.\r\n- The pool is small: big trades move the price a lot.\r\n- Burned QOGE can never be returned.\r\n- Always check what your wallet asks you to sign.\r\n- Never share your seed phrase or private key with anyone. Nobody from QOGE will ever ask for it.' }
    ],
    ru: [
      { f: 'README.TXT', t: 'MARS-OS 98 — рабочий стол QOGE\r\n\r\nchart.exe   живая цена QOGE (в QUAI) за 7 дней, с Quainance.\r\nSWAP.EXE    купить или продать QOGE за QUAI прямо здесь, через роутер Quainance.\r\nLAUNCH.EXE  сжечь QOGE как топливо ракеты и попробовать улететь с Марса.\r\n\r\nКаждую транзакцию подписывает твой кошелёк (Pelagus или Blip). Сайт не видит твои ключи и не держит твои монеты.\r\n\r\nНе финансовый совет.' },
      { f: 'LAUNCH.TXT', t: 'LAUNCH.EXE — ракета, которая не улетает\r\n\r\nДоги построил ракету, чтобы вернуться на Землю. Чтобы вырваться с Марса, нужно 5,03 км/с. Ракета туда не дотягивает никогда: топлива всегда чуть-чуть не хватает, и она падает обратно.\r\n\r\nКак это работает\r\n1. Подключи кошелёк.\r\n2. Выбери, сколько QOGE сжечь. Больше топлива — выше полёт, но вырваться не выйдет.\r\n3. Поставь галочку и нажми «Жечь топливо». Кошелёк отправит QOGE на адрес 0x000000000000000000000000000000000000dEaD.\r\n4. Ключа от этого адреса нет ни у кого: QOGE пропадают навсегда. Проверить может любой на quaiscan.io.\r\n\r\nПризов, победителей и возвратов нет. Это ритуал сжигания и шутка про нашу ракету.\r\nСжигание навсегда уменьшает предложение QOGE. Никаких обещаний про цену.' },
      { f: 'SWAP.TXT', t: 'SWAP.EXE — QUAI <-> QOGE\r\n\r\nОбмен идёт напрямую в пул QOGE/WQUAI через роутер Quainance V2 (0x002b6c6BD946D78307824A7a73DF2207d6B9928e).\r\nПроскальзывание: не больше 3%. При первой продаже кошелёк попросит одно разрешение (approve).\r\n\r\nПул маленький. Следи за строкой «Влияние на цену»: выше 5% ты теряешь заметную часть суммы.' },
      { f: 'RISKS.TXT', t: 'РИСКИ\r\n\r\n- QOGE — мемкоин. Цена может упасть до нуля.\r\n- Пул маленький: крупные сделки сильно двигают цену.\r\n- Сожжённые QOGE вернуть нельзя.\r\n- Всегда смотри, что кошелёк просит подписать.\r\n- Никому не давай сид-фразу и приватный ключ. Никто из QOGE никогда их не попросит.' }
    ]
  };

  // ---------- start / keep alive ----------
  var lang = RU();
  function relang() {
    closeMenu();
    var T = { pc: 'pc', bin: 'bin', ms: 'ms' };
    if (S.wins.swap) S.wins.swap.title = 'SWAP.EXE — ' + t('swap');
    if (S.wins.launch) S.wins.launch.title = 'LAUNCH.EXE — ' + t('launch');
    if (S.wins.pass) S.wins.pass.title = 'PASS.EXE — ' + t('pass');
    if (S.wins.mission) S.wins.mission.title = 'MISSION.EXE — ' + t('mis');
    Object.keys(T).forEach(function (k) { if (S.wins[k]) S.wins[k].title = t(T[k]); });
    if (S.wins.note) S.wins.note.title = (S.wins.note.file || 'README.TXT') + ' - ' + t('note');
    var off = root && root.querySelector('.m-off');
    mount();
    if (off) shutdown();
  }
  function alive() {
    var s = document.querySelector('#qmon .crt-scr[data-dc-tpl]');
    if (!s) return;
    if (RU() !== lang) { lang = RU(); if (root && root.isConnected) relang(); }
    if (!root || !root.isConnected || !root.querySelector('.m-bar') || s !== scr) mount();
    clock();
    if (IN && !phone()) leave(); cover();
    if (phone()) applyHub();
  }
  setInterval(alive, 1000);
  try { new MutationObserver(function () { setTimeout(alive, 50); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (e) {}
  addEventListener('resize', function () { Object.keys(S.wins).forEach(function (k) { place(S.wins[k]); }); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', alive); else alive();
})();
