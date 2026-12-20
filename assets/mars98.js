/* MARS-OS 98 — a tiny late-90s desktop inside the Fuel hub CRT on qoge.fun.
   Windows (move / minimise / maximise / close), Start menu, taskbar, desktop icons,
   Minesweeper, MarsAmp (original chiptune made in the browser), Notepad with the Fuel docs, My Computer.
   Everything here is original: no third-party logos, skins or music. The page template re-renders
   its own markup, so this file only lives inside the empty #m98 box and re-mounts itself if it is wiped. */
(function () {
  'use strict';
  var RU = function () { try { var l = localStorage.getItem('qoge-lang'); if (l) return l === 'ru'; } catch (e) {} return /^ru/i.test(document.documentElement.lang || navigator.language || ''); };
  var TX = {
    ru: { start: 'Пуск', prog: 'Программы', games: 'Игры', docs: 'Документы', site: 'Сайт QOGE', run: 'Fuel Hub', off: 'Завершение работы…',
      pc: 'Мой компьютер', hub: 'Fuel Hub', amp: 'MarsAmp', ms: 'Сапёр', note: 'Блокнот', bin: 'Корзина', miner: 'Майнер Fuel', disk: 'Диск C: (MARS-BASE)',
      offT: 'Теперь питание компьютера можно отключить.', offS: 'Нажми, чтобы включить снова', binE: 'Корзина пуста. Здесь могли бы лежать rug-токены — проверяй их в Rug Radar.',
      file: 'Файл', edit: 'Правка', view: 'Вид', help: '?', lvl: ['Новичок', 'Любитель', 'Профессионал'], win: 'Победа!', obj: 'объектов: ', open: 'Открыть', loading: 'Загрузка…',
      scr: 'Скринер', rug: 'Rug Radar', res: 'Research', news: 'Новости', rigs: 'QOGE RIGS (NFT)', dc: 'Discord', x: 'X (Twitter)', tg: 'Telegram' },
    en: { start: 'Start', prog: 'Programs', games: 'Games', docs: 'Documents', site: 'QOGE site', run: 'Fuel Hub', off: 'Shut Down…',
      pc: 'My Computer', hub: 'Fuel Hub', amp: 'MarsAmp', ms: 'Minesweeper', note: 'Notepad', bin: 'Recycle Bin', miner: 'Fuel miner', disk: 'Drive C: (MARS-BASE)',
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
  var FUEL_IMG = '<img src="fuel/logo-64.png" alt="">';
  function ico(k) { return k === 'fuel' ? FUEL_IMG : I[k]; }

  // ---------- state ----------
  var S = { wins: {}, z: 10, active: null, menu: null, mounted: false };
  var scr = null, root = null, bar = null, tasksEl = null;
  function area() { var r = scr.getBoundingClientRect(); return { w: r.width, h: r.height - 30 }; }
  function small() { return area().w < 560; }

  // ---------- Fuel Hub window (the page template's cmd window) ----------
  var hubCss = document.createElement('style'); hubCss.id = 'm98-hub'; document.head.appendChild(hubCss);
  function hubEl() { return scr && scr.querySelector('.fh-win'); }
  function applyHub() {
    var w = S.wins.hub; if (!w) return;
    var g = w.max || small() ? { x: 0, y: 0, w: area().w, h: area().h } : w;
    hubCss.textContent = '.crt-scr .fh-win{left:' + g.x + 'px !important;top:' + g.y + 'px !important;width:' + g.w + 'px !important;height:' + g.h + 'px !important;z-index:' + w.z + ' !important;display:' + (w.open && !w.min ? 'flex' : 'none') + ' !important}' +
      (S.active === 'hub' ? '' : '.crt-scr .fh-win .fh-tb{filter:grayscale(1) brightness(.92)}');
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
  function loadDocs() {
    if (DOCS) return Promise.resolve(DOCS);
    return fetch('fuel/').then(function (r) { return r.text(); }).then(function (h) {
      var i = h.indexOf('var DOCS='); if (i < 0) throw new Error('no docs');
      i += 9; var d = 0, q = false, e = false, j = i;
      for (; j < h.length; j++) { var c = h[j]; if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{' || c === '[') d++; else if (c === '}' || c === ']') { d--; if (!d) { j++; break; } } }
      DOCS = JSON.parse(h.slice(i, j)); return DOCS;
    });
  }
  function menuItems() {
    var docs = ['README.TXT', 'TOKENOMICS.TXT', 'HOWTO_MINE.TXT', 'HOWTO_BUY.TXT', 'PASS.TXT', 'POOL.TXT', 'RISKS.TXT'];
    return [
      { t: t('prog'), i: 'folder', sub: [
        { t: t('games'), i: 'folder', sub: [{ t: t('ms'), i: 'ms', go: openMs }] },
        { t: t('amp'), i: 'amp', go: openAmp },
        { t: t('note'), i: 'note', go: function () { openNote('README.TXT'); } },
        { t: t('hub'), i: 'cmd', go: openHub },
        { t: t('pc'), i: 'pc', go: openPc }
      ] },
      { t: t('docs'), i: 'folder', sub: docs.map(function (f) { return { t: f, i: 'note', go: function () { openNote(f); } }; }) },
      { t: t('site'), i: 'web', sub: [
        { t: t('miner'), i: 'fuel', go: link('fuel/') }, { t: t('scr'), i: 'web', go: link('screener/') }, { t: t('rug'), i: 'web', go: link('radar/') },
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
        var open = function () { ul.querySelectorAll(':scope>li').forEach(function (x) { x.classList.remove('hov'); var s = x.querySelector('.m-menu'); if (s) s.remove(); }); li.classList.add('hov'); var s = buildMenu(it.sub, false); li.appendChild(s); keepIn(s); };
        li.addEventListener('mouseenter', open); li.addEventListener('click', function (e) { if (e.target.closest('.m-menu') !== m && e.target.closest('li') !== li) return; e.stopPropagation(); open(); });
      } else li.addEventListener('click', function (e) { e.stopPropagation(); closeMenu(); it.go(); });
      ul.appendChild(li);
    });
    return m;
  }
  function keepIn(s) { // keep a submenu inside the screen
    var r = s.getBoundingClientRect(), R = scr.getBoundingClientRect();
    if (r.right > R.right) { s.style.left = 'auto'; s.style.right = '100%'; }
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
      { t: t('pc'), i: 'pc', go: openPc }, { t: t('hub'), i: 'cmd', go: openHub }, { t: t('miner'), i: 'fuel', go: link('fuel/') },
      { t: t('amp'), i: 'amp', go: openAmp }, { t: t('ms'), i: 'ms', go: openMs }, { t: 'README.TXT', i: 'note', go: function () { openNote('README.TXT'); } },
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
    scr = document.querySelector('#fuelhub .crt-scr[data-dc-tpl]'); if (!scr) return false;
    var host = scr.querySelector('#m98'); if (!host) return false;
    root = host.querySelector(':scope>.m98-root');
    if (!root) { root = el('div', 'm98-root'); host.appendChild(root); }
    root.innerHTML = '';
    root.appendChild(icons());
    bar = el('div', 'm-bar');
    bar.innerHTML = '<button class="m-btn m-start">' + FUEL_IMG + '<span>' + esc(t('start')) + '</span></button><div class="m-tasks"></div><div class="m-tray">' + FUEL_IMG + '<span class="m-clock"></span></div>';
    root.appendChild(bar); tasksEl = bar.querySelector('.m-tasks');
    bar.querySelector('.m-start').addEventListener('click', function (e) { e.stopPropagation(); toggleMenu(); });
    root.addEventListener('pointerdown', function (e) { if (S.menu && !e.target.closest('.m-menu') && !e.target.closest('.m-start')) closeMenu(); if (!e.target.closest('.m-ic')) root.querySelectorAll('.m-ic.sel').forEach(function (x) { x.classList.remove('sel'); }); });
    if (!S.wins.hub) S.wins.hub = { id: 'hub', title: 'fuel-hub.bat', icon: 'cmd', open: true, min: false, max: true, z: ++S.z, x: 40, y: 20, w: 760, h: 520 };
    S.active = S.active || 'hub';
    Object.keys(S.wins).forEach(function (k) { if (k !== 'hub' && S.wins[k].open) { renderWin(S.wins[k]); if (k === 'note') show(S.wins.note, S.wins.note.file || 'README.TXT'); } });
    applyHub(); tasks(); clock();
    S.mounted = true;
    return true;
  }

  // Fuel Hub buttons and dragging (delegated: the template may re-create that window)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#fuelhub .fh-tb .b'); if (!b) return;
    var all = Array.prototype.slice.call(b.parentNode.querySelectorAll('.b')), i = all.indexOf(b);
    act('hub', i === 0 ? 'min' : i === 1 ? 'max' : 'close');
  });
  document.addEventListener('pointerdown', function (e) {
    var w = e.target.closest && e.target.closest('#fuelhub .fh-win'); if (!w || !S.wins.hub) return;
    if (S.active !== 'hub') focus('hub');
    var tb = e.target.closest('.fh-tb'); if (!tb || e.target.closest('.b')) return;
    var h = S.wins.hub;
    if (h.max && !small()) { var A = area(); h.max = false; h.w = Math.min(820, A.w - 40); h.h = Math.min(560, A.h - 30); h.x = Math.max(0, e.clientX - scr.getBoundingClientRect().left - h.w / 2); h.y = 0; applyHub(); }
    drag(e, h);
  }, true);
  document.addEventListener('dblclick', function (e) { if (e.target.closest && e.target.closest('#fuelhub .fh-tb') && !e.target.closest('.b')) act('hub', 'max'); });

  function openHub() { var h = S.wins.hub; h.open = true; h.min = false; focus('hub'); }

  // ---------- My Computer ----------
  function openPc() {
    makeWin('pc', { title: t('pc'), icon: 'pc', w: 460, h: 300, build: function (b) {
      b.style.display = 'flex'; b.style.flexDirection = 'column'; b.style.background = '#c0c0c0';
      b.innerHTML = '<div class="m-mb"><span>' + t('file') + '</span><span>' + t('edit') + '</span><span>' + t('view') + '</span><span>' + t('help') + '</span></div>';
      var box = el('div', 'm-in'); box.style.cssText = 'flex:1;position:relative;min-height:0'; var ex = el('div', 'm-exp'); box.appendChild(ex); b.appendChild(box);
      var items = [
        { t: t('disk'), i: 'disk', go: function () { openNote('README.TXT'); } }, { t: t('miner'), i: 'fuel', go: link('fuel/') },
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
    }).catch(function () { w.ta.value = 'qoge.fun/fuel → DOCS'; });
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
  var SONGS = [
    { t: 'QOGE - Mars Base Theme', bpm: 112, ch: [[57, 'm'], [53, 'M'], [48, 'M'], [55, 'M']], lead: [0, null, 2, 1, 0, null, 4, null, 2, null, 1, 0, 1, null, null, null], lv: 0.11, dr: 'x...h...s...h.x.', bars: 32 },
    { t: 'QOGE - Reactor Hum', bpm: 92, ch: [[50, 'm7'], [50, 'm7'], [55, 'M'], [53, 'M']], lead: [null, null, 4, null, 3, null, 2, null, null, null, 0, null, 2, null, null, null], lv: 0.08, dr: 'x.h.h.h.s.h.h.h.', bars: 24 },
    { t: 'QOGE - Dust Storm', bpm: 136, ch: [[52, 'm'], [48, 'M'], [50, 'M'], [47, 'm']], lead: [0, 0, 2, 0, 4, 0, 2, 1, 0, 0, 2, 0, 5, 4, 2, 1], lv: 0.09, dr: 'x.h.s.hxx.h.s.hh', bars: 40 },
    { t: 'QOGE - Liftoff (Day 365)', bpm: 120, ch: [[48, 'M'], [55, 'M'], [57, 'm'], [53, 'M']], lead: [4, null, 4, 5, 4, null, 2, null, 0, null, 2, 4, 5, null, 4, null], lv: 0.11, dr: 'x...s...x.x.s..h', bars: 32 }
  ];
  var AMP = { ac: null, out: null, an: null, cur: 0, playing: false, step: 0, next: 0, tmr: null, t0: 0, vol: 0.7, noise: null };
  function ampInit() {
    if (AMP.ac) return;
    var AC = window.AudioContext || window.webkitAudioContext; AMP.ac = new AC();
    AMP.out = AMP.ac.createGain(); AMP.out.gain.value = AMP.vol * 0.6;
    AMP.an = AMP.ac.createAnalyser(); AMP.an.fftSize = 64;
    AMP.out.connect(AMP.an); AMP.an.connect(AMP.ac.destination);
    var b = AMP.ac.createBuffer(1, AMP.ac.sampleRate * 0.5, AMP.ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AMP.noise = b;
  }
  function tone(type, f, t0, dur, vol) {
    var o = AMP.ac.createOscillator(), g = AMP.ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(AMP.out); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function drum(k, t0) {
    if (k === 'x') { var o = AMP.ac.createOscillator(), g = AMP.ac.createGain(); o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.12); g.gain.setValueAtTime(0.55, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16); o.connect(g); g.connect(AMP.out); o.start(t0); o.stop(t0 + 0.18); return; }
    var s = AMP.ac.createBufferSource(), f = AMP.ac.createBiquadFilter(), g2 = AMP.ac.createGain(); s.buffer = AMP.noise;
    f.type = k === 'h' ? 'highpass' : 'bandpass'; f.frequency.value = k === 'h' ? 7000 : 1800;
    var dur = k === 'h' ? 0.035 : 0.12; g2.gain.setValueAtTime(k === 'h' ? 0.12 : 0.3, t0); g2.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(f); f.connect(g2); g2.connect(AMP.out); s.start(t0); s.stop(t0 + dur + 0.02);
  }
  var SCALE = [0, 2, 3, 5, 7, 8, 10, 12, 14], SCALE_M = [0, 2, 4, 5, 7, 9, 11, 12, 14];
  function sched() {
    var so = SONGS[AMP.cur], sp = 60 / so.bpm / 4; // 16th
    while (AMP.next < AMP.ac.currentTime + 0.12) {
      var st = AMP.step, bar = Math.floor(st / 16), pos = st % 16, cb = so.ch[bar % so.ch.length], root = cb[0], tones = CH[cb[1]];
      if (bar >= so.bars) { ampNext(1); return; }
      var tt = AMP.next, sec = Math.floor(bar / 8) % 2;
      // bass: root on 1 and 3, octave pop on the off-beats in the second half
      if (pos % 4 === 0) tone('triangle', NOTE(root - 12), tt, sp * 3.2, 0.32);
      if (sec && pos % 4 === 2) tone('triangle', NOTE(root), tt, sp * 1.2, 0.16);
      // arpeggio
      if (bar >= 2) tone('square', NOTE(root + 12 + tones[pos % tones.length] + (pos % 8 > 3 ? 12 : 0)), tt, sp * 0.8, 0.03);
      // lead, 8th notes, from bar 4
      if (bar >= 4 && pos % 2 === 0) { var s = so.lead[(pos / 2 + (bar % 2) * 8) % so.lead.length]; if (s != null) { var sc = cb[1] === 'M' ? SCALE_M : SCALE; tone('square', NOTE(root + 12 + sc[s] + (sec ? 12 : 0)), tt, sp * 1.8, so.lv); } }
      // drums from bar 2
      var dk = so.dr[pos]; if (bar >= 2 && dk !== '.') drum(dk, tt);
      AMP.step++; AMP.next += sp;
    }
  }
  function ampPlay(i) {
    ampInit(); if (AMP.ac.state === 'suspended') AMP.ac.resume();
    if (i != null && i !== AMP.cur) { AMP.cur = i; AMP.step = 0; }
    if (AMP.playing) return;
    AMP.playing = true; AMP.next = AMP.ac.currentTime + 0.05; AMP.t0 = AMP.ac.currentTime - AMP.step * 60 / SONGS[AMP.cur].bpm / 4;
    AMP.tmr = setInterval(sched, 25); ampUi();
  }
  function ampStop(reset) { AMP.playing = false; clearInterval(AMP.tmr); if (reset) AMP.step = 0; ampUi(); }
  function ampNext(d) { var was = AMP.playing; ampStop(true); AMP.cur = (AMP.cur + d + SONGS.length) % SONGS.length; if (was) ampPlay(); else ampUi(); }
  function dur(so) { return so.bars * 16 * 60 / so.bpm / 4; }
  function mmss(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function ampUi() {
    var w = S.wins.amp; if (!w || !w.body) return;
    var b = w.body, so = SONGS[AMP.cur];
    b.querySelector('.ttl span').textContent = (AMP.cur + 1) + '. ' + so.t + ' (' + mmss(dur(so)) + ')  ***  ';
    b.querySelectorAll('.pl div').forEach(function (d, i) { d.classList.toggle('cur', i === AMP.cur); });
    b.querySelector('[data-a=play]').textContent = AMP.playing ? '❚❚' : '▶';
  }
  function openAmp() {
    makeWin('amp', { title: 'MarsAmp', icon: 'amp', w: 320, h: 260, fixed: true, build: function (b, w) {
      b.style.background = '#22232b';
      b.innerHTML = '<div class="m-amp"><div class="disp"><div class="time">0:00</div><div style="flex:1;min-width:0"><div class="ttl"><span></span></div><canvas width="200" height="30"></canvas><div class="info">CHIPTUNE · 44 kHz · STEREO</div></div></div>' +
        '<div class="ctl"><button data-a="prev">⏮</button><button data-a="play">▶</button><button data-a="stop">⏹</button><button data-a="next">⏭</button><input type="range" min="0" max="100" value="' + Math.round(AMP.vol * 100) + '" aria-label="volume"></div>' +
        '<div class="pl">' + SONGS.map(function (s, i) { return '<div data-i="' + i + '"><span>' + (i + 1) + '. ' + esc(s.t) + '</span><span>' + mmss(dur(s)) + '</span></div>'; }).join('') + '</div></div>';
      b.querySelector('[data-a=prev]').onclick = function () { ampNext(-1); };
      b.querySelector('[data-a=next]').onclick = function () { ampNext(1); };
      b.querySelector('[data-a=stop]').onclick = function () { ampStop(true); };
      b.querySelector('[data-a=play]').onclick = function () { if (AMP.playing) ampStop(false); else ampPlay(); };
      b.querySelector('input').oninput = function (e) { AMP.vol = e.target.value / 100; if (AMP.out) AMP.out.gain.value = AMP.vol * 0.6; };
      b.querySelectorAll('.pl div').forEach(function (d) { d.ondblclick = d.onclick = function () { ampStop(true); ampPlay(+d.dataset.i); }; });
      ampUi(); ampDraw();
    }, onClose: function () { ampStop(true); } });
  }
  function ampDraw() {
    var w = S.wins.amp; if (!w || !w.body) return;
    requestAnimationFrame(ampDraw);
    var c = w.body.querySelector('canvas'), x = c.getContext('2d'), tm = w.body.querySelector('.time');
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    if (AMP.an && AMP.playing) {
      var a = new Uint8Array(AMP.an.frequencyBinCount); AMP.an.getByteFrequencyData(a);
      var n = 19, bw = c.width / n;
      for (var i = 0; i < n; i++) { var v = a[i + 1] / 255, h = Math.round(v * c.height); for (var y = 0; y < h; y += 2) { x.fillStyle = y > c.height * .72 ? '#e33' : y > c.height * .45 ? '#e3d23c' : '#1fd31f'; x.fillRect(i * bw + 1, c.height - y - 2, bw - 2, 1); } }
      tm.textContent = mmss(AMP.ac.currentTime - AMP.t0);
    } else if (!AMP.playing && AMP.step === 0) tm.textContent = '0:00';
  }

  // ---------- shutdown ----------
  function shutdown() {
    ampStop(true);
    Object.keys(S.wins).forEach(function (k) { if (k !== 'hub') act(k, 'close'); });
    S.wins.hub.min = true; applyHub(); tasks();
    var o = el('div', 'm-off', '<b>' + esc(t('offT')) + '</b><span>' + esc(t('offS')) + '</span>');
    root.appendChild(o);
    o.addEventListener('click', function () { o.remove(); S.wins.hub.min = false; S.wins.hub.open = true; focus('hub'); if (window.__crtBoot) window.__crtBoot(); });
  }

  // ---------- start / keep alive ----------
  var lang = RU();
  function relang() {
    closeMenu();
    var T = { pc: 'pc', bin: 'bin', ms: 'ms' };
    Object.keys(T).forEach(function (k) { if (S.wins[k]) S.wins[k].title = t(T[k]); });
    if (S.wins.note) S.wins.note.title = (S.wins.note.file || 'README.TXT') + ' - ' + t('note');
    var off = root && root.querySelector('.m-off');
    mount();
    if (off) shutdown();
  }
  function alive() {
    var s = document.querySelector('#fuelhub .crt-scr[data-dc-tpl]');
    if (!s) return;
    if (RU() !== lang) { lang = RU(); if (root && root.isConnected) relang(); }
    if (!root || !root.isConnected || !root.querySelector('.m-bar') || s !== scr) mount();
    clock();
  }
  setInterval(alive, 1000);
  try { new MutationObserver(function () { setTimeout(alive, 50); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (e) {}
  addEventListener('resize', function () { Object.keys(S.wins).forEach(function (k) { place(S.wins[k]); }); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', alive); else alive();
})();
