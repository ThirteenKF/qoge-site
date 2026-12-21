/* "Supported the mission" strip under the main page footer.
   Lives outside the React root (appended to <body> after <x-dc>), so it never touches the rendered page.
   Data: /api/rug?backers=1 (donations to the project wallet; the owner's own wallets are skipped).
   Language follows <html lang> (the page's EN/RU switch sets it). */
(function () {
  var WALLET = '0x006CE5e5F93b7Ec7ED066F30fB586CA073945e77';
  var TX = {
    en: { ask: 'Want to support the mission?', copy: 'Copy', ok: 'Copied', h: 'Supported the mission', none: 'No supporters yet.',
      sum: function (n, q) { return n + (n === 1 ? ' supporter' : ' supporters') + (q ? ' · ' + q + ' QUAI in total' : ''); }, thanks: 'Thank you 💛' },
    ru: { ask: 'Хотите поддержать миссию?', copy: 'Копировать', ok: 'Скопировано', h: 'Поддержали миссию', none: 'Пока никого.',
      sum: function (n, q) { return n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'человек' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'человека' : 'человек') + (q ? ' · всего ' + q + ' QUAI' : ''); }, thanks: 'Спасибо 💛' }
  };
  var data = null, box = null;
  function L() { return (document.documentElement.lang || 'en').slice(0, 2) === 'ru' ? 'ru' : 'en'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(v) {
    var l = L() === 'ru' ? 'ru-RU' : 'en-US';
    if (v >= 1e6) return (v / 1e6).toLocaleString(l, { maximumFractionDigits: 2 }) + (L() === 'ru' ? ' млн' : 'M');
    if (v >= 1e3) return Math.round(v).toLocaleString(l);
    return v.toLocaleString(l, { maximumFractionDigits: v < 1 ? 4 : 2 });
  }
  function date(t) { return new Date(t * 1000).toLocaleDateString(L() === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function css() {
    var s = document.createElement('style');
    s.textContent =
      '#qbk{background:#141110;border-top:1px solid #2a2523;padding:26px clamp(20px,4vw,56px);padding-right:clamp(112px,8vw,140px);font-family:"IBM Plex Mono",monospace;color:#8a827b;font-size:12px;letter-spacing:.04em}' +
      '#qbk .r1{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}' +
      '#qbk .ask{color:#f4f0ec;font-weight:600}' +
      '#qbk code{color:oklch(0.88 0.17 95);font:inherit;word-break:break-all}' +
      '#qbk button{font:600 11px "IBM Plex Mono",monospace;letter-spacing:.08em;text-transform:uppercase;background:none;color:#f4f0ec;border:1px solid #3a3330;border-radius:999px;padding:5px 12px;cursor:pointer}' +
      '#qbk button:hover{border-color:oklch(0.88 0.17 95);color:oklch(0.88 0.17 95)}' +
      '#qbk .h{margin:20px 0 4px;color:#f4f0ec;font-size:11px;letter-spacing:.14em;text-transform:uppercase;font-weight:600}' +
      '#qbk .sm{margin-bottom:12px}' +
      '#qbk .ls{display:flex;flex-wrap:wrap;gap:8px}' +
      '#qbk .b{display:flex;flex-direction:column;gap:3px;border:1px solid #2a2523;border-radius:10px;padding:9px 12px;min-width:150px;text-decoration:none;color:#8a827b;background:#1a1614;transition:border-color .15s}' +
      '#qbk .b:hover{border-color:oklch(0.88 0.17 95)}' +
      '#qbk .b b{color:#f4f0ec;font-weight:600}#qbk .b i{font-style:normal;color:oklch(0.88 0.17 95)}';
    document.head.appendChild(s);
  }
  function draw() {
    if (!box) return;
    var t = TX[L()], d = data;
    var h = '<div class="r1"><span class="ask">' + t.ask + '</span><span>QUAI · Quai Network:</span><code>' + WALLET + '</code><button type="button" id="qbkc">' + t.copy + '</button></div>';
    if (d && d.backers && d.backers.length) {
      h += '<div class="h">💛 ' + t.h + '</div><div class="sm">' + t.sum(d.count, d.quai ? fmt(d.quai) : '') + ' · ' + t.thanks + '</div><div class="ls">' +
        d.backers.slice(0, 40).map(function (b) {
          var parts = [];
          if (b.quai > 0) parts.push(fmt(b.quai) + ' QUAI');
          Object.keys(b.tokens || {}).forEach(function (k) { parts.push(fmt(b.tokens[k]) + ' ' + esc(k)); });
          return '<a class="b" href="https://quaiscan.io/address/' + esc(b.a) + '" target="_blank" rel="noopener nofollow"><b>' + esc(b.a.slice(0, 6) + '…' + b.a.slice(-4)) + '</b><i>' + parts.join(' + ') + '</i><span>' + date(b.last) + '</span></a>';
        }).join('') + '</div>';
    }
    box.innerHTML = h;
    var c = document.getElementById('qbkc');
    if (c) c.onclick = function () {
      var done = function () { c.textContent = t.ok; setTimeout(function () { c.textContent = TX[L()].copy; }, 1500); };
      (navigator.clipboard ? navigator.clipboard.writeText(WALLET) : Promise.reject()).then(done).catch(function () {
        var a = document.createElement('textarea'); a.value = WALLET; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) {} a.remove(); done();
      });
    };
  }
  function start() {
    if (box) return;
    css();
    box = document.createElement('section');
    box.id = 'qbk';
    box.setAttribute('aria-label', 'Supporters');
    var root = document.querySelector('x-dc');
    if (root && root.parentNode === document.body) document.body.insertBefore(box, root.nextSibling); else document.body.appendChild(box);
    draw();
    fetch('/api/rug?backers=1').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { if (d && d.backers) { data = d; draw(); } }).catch(function () {});
    try { new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (e) {}
  }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
