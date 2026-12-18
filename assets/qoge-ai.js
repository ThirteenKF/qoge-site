/* QOGE AI — floating chat widget. Self-contained, no dependencies.
   Add to a page with:  <script src="/assets/qoge-ai.js" defer></script>
   Talks to /api/ai (owner-funded, cheap model). */
(function () {
  if (window.__qogeAI) return;
  window.__qogeAI = true;

  var API = '/api/ai';
  // If the server asks for a proof of work (HTTP 402, HashGate), the browser solves it in the
  // background (~1 s, Web Worker) and repeats the request. The solver is loaded only when needed.
  var hgMod = null;
  function aiFetch(url, init) {
    return fetch(url, init).then(function (r) {
      if (r.status !== 402) return r;
      if (!hgMod) hgMod = import('/assets/hashgate-fetch.js');
      return hgMod.then(function (m) {
        return m.hashGateFetch(url, init, {
          maxPrice: { 'quai/scrypt-v1': 8192 },
          maxMilliseconds: 30000,
          // the first request was already sent: hand its 402 to the client instead of sending it again
          fetch: function (u, i) { return new Headers((i && i.headers) || {}).has('payment-signature') ? fetch(u, i) : Promise.resolve(r); },
        });
      }).catch(function (e) { console.warn('QOGE AI: proof of work failed', e); return r; });
    });
  }
  var LOGO = '/assets/logo.jpg';
  var history = [];          // {role, content}
  var busy = false;
  var opened = false;

  // UI language follows the site (localStorage 'qoge-lang') and switches live
  var STR = {
    en: {
      online: 'online', ph: 'Ask QOGE AI…', foot: 'QOGE AI · free for the community · Quai',
      greet: "Hi! I'm QOGE AI 🐕 Ask me about $QOGE, Quai, today's crypto news, our research — or how I'm doing here on Mars.",
      sugg: ['How to buy $QOGE?', "What's new today?", 'Price now', 'What is Quai?', "QOGE's log", 'How to mint Mars Gum?'],
      hidden: '🔒 (hidden — looks like a seed phrase or private key)',
      aopen: 'Open QOGE AI chat', aclose: 'Close', asend: 'Send',
      err: "Hmm, couldn't answer. Try again.", neterr: 'No connection to the server. Try again.'
    },
    ru: {
      online: 'онлайн', ph: 'Спросить QOGE AI…', foot: 'QOGE AI · бесплатно для комьюнити · Quai',
      greet: 'Привет! Я QOGE AI 🐕 Спроси про $QOGE, Quai, крипто-новости дня, наш ресёрч — или как у меня дела на Марсе.',
      sugg: ['Как купить $QOGE?', 'Что нового сегодня?', 'Цена сейчас', 'Что такое Quai?', 'Журнал QOGE', 'Как сминтить Mars Gum?'],
      hidden: '🔒 (скрыто — похоже на сид-фразу или приватный ключ)',
      aopen: 'Открыть чат с QOGE AI', aclose: 'Закрыть', asend: 'Отправить',
      err: 'Хм, не получилось ответить. Попробуй ещё раз.', neterr: 'Нет связи с сервером. Проверь интернет и попробуй снова.'
    }
  };
  function curLang() {
    try {
      var v = (localStorage.getItem('qoge-lang') || '').toLowerCase();
      if (v.indexOf('ru') === 0) return 'ru';
      if (v.indexOf('en') === 0) return 'en';
    } catch (e) {}
    return ((navigator.language || 'en').toLowerCase().indexOf('ru') === 0) ? 'ru' : 'en';
  }
  var LANG = curLang();
  function T() { return STR[LANG] || STR.en; }

  // Standard questions answered instantly, WITHOUT calling the AI (saves the slow/rate-limited
  // provider for real questions). Matched against the suggestion chips (exact text, either language).
  var CONTRACT = '0x0048848cA70eA1560577B4725A84b23B6bC589e2';
  var QNC = 'https://www.quainance.com/0x0048848ca70ea1560577b4725a84b23b6bc589e2';
  var FAQ = [
    { ru: 'Как купить $QOGE?', en: 'How to buy $QOGE?',
      aru: '**Как купить $QOGE:**\n1. Поставь кошелёк Quai — [Pelagus](https://www.pelaguswallet.io) или мобильный [Blip](https://blippay.me).\n2. Пополни немного QUAI.\n3. Свапни QUAI → $QOGE на [Quainance](' + QNC + ').\n\nКонтракт: ' + CONTRACT,
      aen: '**How to buy $QOGE:**\n1. Get a Quai wallet — [Pelagus](https://www.pelaguswallet.io) or [Blip](https://blippay.me) (mobile).\n2. Get some QUAI.\n3. Swap QUAI → $QOGE on [Quainance](' + QNC + ').\n\nContract: ' + CONTRACT },
    { ru: 'Что такое Quai?', en: 'What is Quai?',
      aru: 'Quai Network — масштабируемый PoW-блокчейн первого уровня с двумя токенами: **QUAI** (EVM, программируемый) и **Qi** (UTXO, «энергетическая» единица расчёта). $QOGE живёт на Quai. Подробнее: [qu.ai](https://qu.ai)',
      aen: 'Quai Network is a scalable Proof-of-Work Layer-1 with two tokens: **QUAI** (EVM, programmable) and **Qi** (UTXO, an energy-based unit of account). $QOGE lives on Quai. More: [qu.ai](https://qu.ai)' },
    { ru: 'Цена сейчас', en: 'Price now', live: true },
    { ru: 'Как сминтить Mars Gum?', en: 'How to mint Mars Gum?',
      aru: 'Минт **Mars Gum** открыт для холдеров (whitelist): **99 QUAI**, 1 на кошелёк, через [лаунчпад Bazarr](https://launchpad.bazarr.xyz/mint/0x003880cbfaeb5050edbb61dcc4f8fd226826f4d8). Торговля на [bazarr.xyz](https://www.bazarr.xyz).\nШаги: купи $QOGE → получи роль холдера в [Discord](https://discord.gg/eHVA8rJ2J) → подай адрес → сминть.',
      aen: '**Mars Gum** mint is live for holders (whitelist): **99 QUAI**, 1 per wallet, via the [Bazarr launchpad](https://launchpad.bazarr.xyz/mint/0x003880cbfaeb5050edbb61dcc4f8fd226826f4d8). Trading on [bazarr.xyz](https://www.bazarr.xyz).\nSteps: buy $QOGE → get the holder role in [Discord](https://discord.gg/eHVA8rJ2J) → submit your address → mint.' }
  ];
  function cannedFor(text) {
    var n = String(text).trim().toLowerCase();
    for (var i = 0; i < FAQ.length; i++) {
      if (n === FAQ[i].ru.toLowerCase() || n === FAQ[i].en.toLowerCase()) return FAQ[i];
    }
    return null;
  }
  function nfmt(v) { try { return Math.round(v).toLocaleString('en-US'); } catch (e) { return String(Math.round(v)); } }
  function priceAnswer(m) {
    var pu = (m.priceUsd >= 1 ? m.priceUsd.toFixed(4) : Number(m.priceUsd).toPrecision(3));
    var pq = Number(m.priceQuai).toFixed(6);
    if (LANG === 'ru') {
      return '💰 **$QOGE сейчас**\nЦена: $' + pu + ' (' + pq + ' QUAI)\nМаркет-кап: $' + nfmt(m.marketCapUsd)
        + '\nЛиквидность: $' + nfmt(m.liquidityUsd) + '\nХолдеры: ' + m.holders
        + '\n\n👉 [График и покупка на Quainance](' + QNC + ') · [Скринер](https://www.qoge.fun/screener/)';
    }
    return '💰 **$QOGE right now**\nPrice: $' + pu + ' (' + pq + ' QUAI)\nMarket cap: $' + nfmt(m.marketCapUsd)
      + '\nLiquidity: $' + nfmt(m.liquidityUsd) + '\nHolders: ' + m.holders
      + '\n\n👉 [Chart & buy on Quainance](' + QNC + ') · [Screener](https://www.qoge.fun/screener/)';
  }

  var css = ''
    + '.qai-launch{position:fixed;right:18px;bottom:18px;width:62px;height:62px;cursor:pointer;z-index:2147483000;transition:transform .15s}'
    + '.qai-launch:hover{transform:scale(1.06)}'
    + '.qai-launch .qai-face{width:100%;height:100%;border-radius:50%;overflow:hidden;border:2px solid #e8701f;background:#141110;box-shadow:0 6px 20px rgba(0,0,0,.45)}'
    + '.qai-launch .qai-face img{width:100%;height:100%;object-fit:cover;display:block}'
    + '.qai-launch .qai-badge{position:absolute;right:-3px;bottom:-3px;width:26px;height:26px;border-radius:50%;background:#e8701f;border:2px solid #141110;display:flex;align-items:center;justify-content:center;color:#2a1405;box-shadow:0 2px 6px rgba(0,0,0,.45)}'
    + '.qai-launch .qai-badge svg{width:15px;height:15px;display:block}'
    + '.qai-panel{position:fixed;right:18px;bottom:18px;width:380px;max-width:calc(100vw - 24px);height:72vh;max-height:620px;z-index:2147483001;'
    + 'display:none;flex-direction:column;background:#141110;border:1px solid #332c26;border-radius:16px;overflow:hidden;'
    + 'box-shadow:0 12px 40px rgba(0,0,0,.5);font-family:Archivo,system-ui,-apple-system,sans-serif}'
    + '.qai-panel.on{display:flex}'
    + '.qai-head{display:flex;align-items:center;gap:10px;padding:11px 13px;background:#1c1713;border-bottom:1px solid #332c26}'
    + '.qai-ava{width:34px;height:34px;border-radius:50%;overflow:hidden;border:1px solid #e8701f;flex:none}'
    + '.qai-ava img{width:100%;height:100%;object-fit:cover}'
    + '.qai-ttl{flex:1;min-width:0}'
    + '.qai-ttl b{color:#f2eadf;font-weight:700;font-size:15px}'
    + '.qai-beta{font-size:10px;letter-spacing:.04em;color:#e8701f;border:1px solid #5a3a1c;border-radius:6px;padding:1px 5px;margin-left:6px}'
    + '.qai-ttl small{display:block;color:#8fcf9f;font-size:11px}'
    + '.qai-x{color:#8a7d70;cursor:pointer;font-size:22px;line-height:1;padding:2px 4px}'
    + '.qai-x:hover{color:#f2eadf}'
    + '.qai-body{flex:1;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:14px;display:flex;flex-direction:column;gap:10px;background:#141110}'
    + '.qai-body::-webkit-scrollbar{width:7px}.qai-body::-webkit-scrollbar-thumb{background:#3a322b;border-radius:7px}'
    + '.qai-msg{max-width:86%;padding:9px 12px;font-size:13.5px;line-height:1.5;word-wrap:break-word}'
    + '.qai-u{align-self:flex-end;background:#e8701f;color:#2a1405;border-radius:12px 12px 2px 12px}'
    + '.qai-a{align-self:flex-start;background:#221d19;color:#e7ddd2;border:1px solid #332c26;border-radius:12px 12px 12px 2px}'
    + '.qai-a a{color:#f6a35a}'
    + '.qai-dots span{display:inline-block;width:6px;height:6px;margin:0 2px;border-radius:50%;background:#8a7d70;animation:qaiB 1s infinite}'
    + '.qai-dots span:nth-child(2){animation-delay:.2s}.qai-dots span:nth-child(3){animation-delay:.4s}'
    + '@keyframes qaiB{0%,60%,100%{opacity:.3}30%{opacity:1}}'
    + '.qai-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 6px}'
    + '.qai-chip{font-size:12px;color:#e7ddd2;background:#221d19;border:1px solid #3a322b;border-radius:14px;padding:5px 10px;cursor:pointer}'
    + '.qai-chip:hover{border-color:#e8701f;color:#f2eadf}'
    + '.qai-foot{padding:10px 12px;border-top:1px solid #332c26;background:#1c1713}'
    + '.qai-in{display:flex;align-items:flex-end;gap:8px;background:#141110;border:1px solid #3a322b;border-radius:10px;padding:6px 8px}'
    + '.qai-in textarea{flex:1;resize:none;border:0;outline:0;background:transparent;color:#f2eadf;font:400 13.5px Archivo,system-ui,sans-serif;max-height:90px;line-height:1.4}'
    + '.qai-in textarea::placeholder{color:#7d7064}'
    + '.qai-send{width:32px;height:32px;flex:none;border:0;border-radius:8px;background:#e8701f;color:#2a1405;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center}'
    + '.qai-send:disabled{opacity:.5;cursor:default}'
    + '.qai-note{margin-top:8px;color:#8a7d70;font-size:10.5px;text-align:center}'
    + '@media(max-width:480px){.qai-panel{right:8px;left:8px;bottom:8px;width:auto;height:80vh}.qai-launch{right:14px;bottom:14px;width:54px;height:54px}}';

  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  // plain text piece: escape, **bold**, and make bare https:// links clickable
  function fmtPlain(t) {
    t = esc(t);
    t = t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    t = t.replace(/https?:\/\/[^\s<]*[^\s<.,;:!?)\]'"»]/g, function (u) {
      return '<a href="' + u + '" target="_blank" rel="noopener">' + u.replace(/^https?:\/\/(www\.)?/, '') + '</a>';
    });
    return t;
  }
  // markdown links [text](https://…) become links; everything else goes through fmtPlain
  function fmt(s) {
    s = String(s);
    var re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, out = '', last = 0, m;
    while ((m = re.exec(s))) {
      out += fmtPlain(s.slice(last, m.index));
      out += '<a href="' + esc(m[2]) + '" target="_blank" rel="noopener">' + esc(m[1]).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>') + '</a>';
      last = re.lastIndex;
    }
    out += fmtPlain(s.slice(last));
    return out.replace(/\n/g, '<br>');
  }

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var launch = el('<div class="qai-launch" aria-label="Открыть чат с QOGE AI" role="button" tabindex="0">'
    + '<div class="qai-face"><img src="' + LOGO + '" alt=""></div>'
    + '<div class="qai-badge"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3v3.3a.7.7 0 0 0 1.12.56L13 18h7a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"></path></svg></div>'
    + '</div>');
  var panel = el(''
    + '<div class="qai-panel" role="dialog" aria-label="QOGE AI">'
    + '  <div class="qai-head">'
    + '    <div class="qai-ava"><img src="' + LOGO + '" alt=""></div>'
    + '    <div class="qai-ttl"><b>QOGE AI</b><span class="qai-beta">BETA</span><small>онлайн</small></div>'
    + '    <div class="qai-x" role="button" aria-label="Закрыть">×</div>'
    + '  </div>'
    + '  <div class="qai-body" id="qai-body"></div>'
    + '  <div class="qai-chips" id="qai-chips"></div>'
    + '  <div class="qai-foot">'
    + '    <div class="qai-in"><textarea id="qai-ta" rows="1" placeholder="Спросить QOGE AI…"></textarea>'
    + '      <button class="qai-send" id="qai-send" aria-label="Отправить">↑</button></div>'
    + '    <div class="qai-note">QOGE AI · бесплатно для комьюнити · Quai</div>'
    + '  </div>'
    + '</div>');
  document.body.appendChild(launch);
  document.body.appendChild(panel);

  var body = panel.querySelector('#qai-body');
  var chips = panel.querySelector('#qai-chips');
  var ta = panel.querySelector('#qai-ta');
  var sendBtn = panel.querySelector('#qai-send');

  function applyLang() {
    var t = T();
    ta.placeholder = t.ph;
    var small = panel.querySelector('.qai-ttl small'); if (small) small.textContent = t.online;
    var note = panel.querySelector('.qai-note'); if (note) note.textContent = t.foot;
    launch.setAttribute('aria-label', t.aopen);
    var x = panel.querySelector('.qai-x'); if (x) x.setAttribute('aria-label', t.aclose);
    sendBtn.setAttribute('aria-label', t.asend);
    if (!history.length) {
      renderChips();
      var g = body.querySelector('.qai-a'); if (g) g.innerHTML = fmt(t.greet);
    }
  }

  function addMsg(role, text) {
    var m = document.createElement('div');
    m.className = 'qai-msg ' + (role === 'user' ? 'qai-u' : 'qai-a');
    m.innerHTML = role === 'user' ? esc(text) : fmt(text);
    body.appendChild(m);
    body.scrollTop = body.scrollHeight;
    return m;
  }
  function typing(on) {
    var old = body.querySelector('.qai-typing');
    if (old) old.remove();
    if (on) {
      var t = document.createElement('div');
      t.className = 'qai-msg qai-a qai-typing';
      t.innerHTML = '<span class="qai-dots"><span></span><span></span><span></span></span>';
      body.appendChild(t);
      body.scrollTop = body.scrollHeight;
    }
  }
  function renderChips() {
    chips.innerHTML = '';
    if (history.length) return;
    T().sugg.forEach(function (q) {
      var c = document.createElement('div');
      c.className = 'qai-chip'; c.textContent = q;
      c.onclick = function () { send(q); };
      chips.appendChild(c);
    });
  }

  function open() {
    opened = true; panel.classList.add('on');
    if (!history.length && !body.children.length) {
      addMsg('assistant', T().greet);
    }
    renderChips();
    setTimeout(function () { ta.focus(); }, 50);
  }
  function close() { opened = false; panel.classList.remove('on'); }

  // (anti-scam) a seed phrase / private key never leaves the browser
  function secretKind(text) {
    var t = String(text || '').trim();
    var flat = t.toLowerCase().replace(/[\d.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
    var n = flat ? flat.split(' ').length : 0;
    if (/^([a-z]{3,8} ){11,23}[a-z]{3,8}$/.test(flat) && [12, 15, 18, 21, 24].indexOf(n) >= 0) return 'seed';
    if (/(seed|сид|мнемон|mnemonic|recovery|фраз)/i.test(t) && /(\b[a-z]{3,8}\b[\s,]+){11,}\b[a-z]{3,8}\b/.test(t.toLowerCase())) return 'seed';
    if (/(^|[^0-9a-fx])(0x)?[0-9a-f]{64}(?![0-9a-f])/i.test(t) && !/(tx|hash|хэш|хеш|транзакц|transaction)/i.test(t)) return 'key';
    return null;
  }
  function secretWarn(kind) {
    if (LANG === 'ru') return (kind === 'seed' ? '🛑 Похоже, ты прислал сид-фразу.' : '🛑 Похоже на приватный ключ.')
      + ' Я **не отправил** это никуда — оно осталось только на твоём экране.\nНикогда никому не показывай сид-фразу и приватный ключ — ни «поддержке», ни «админам», ни сайтам. Если это уже где-то засветилось — сразу создай **новый кошелёк** и переведи туда все средства.'
      + (kind === 'key' ? '\nЕсли это был хэш транзакции — напиши рядом «хэш транзакции», и я помогу.' : '');
    return (kind === 'seed' ? '🛑 That looks like a seed phrase.' : '🛑 That looks like a private key.')
      + ' I did **not send** it anywhere — it stayed on your screen only.\nNever share your seed phrase or private key with anyone — not "support", not "admins", not websites. If it may be exposed, create a **new wallet** right away and move all funds there.'
      + (kind === 'key' ? '\nIf it was a transaction hash, add the words "tx hash" and I will help.' : '');
  }

  // instant answer for a standard question — no AI call
  function answerCanned(entry) {
    busy = true; sendBtn.disabled = true; typing(true);
    function finish(ans) {
      typing(false);
      addMsg('assistant', ans);
      history.push({ role: 'assistant', content: ans });
      busy = false; sendBtn.disabled = false;
    }
    if (entry.live) {
      fetch('/api/metrics', { headers: { 'cache-control': 'no-cache' } })
        .then(function (r) { return r.json(); })
        .then(function (m) { setTimeout(function () { finish(priceAnswer(m)); }, 250); })
        .catch(function () { setTimeout(function () { finish(LANG === 'ru' ? 'Не удалось получить цену, попробуй ещё раз.' : "Couldn't load the price, try again."); }, 250); });
    } else {
      setTimeout(function () { finish(LANG === 'ru' ? entry.aru : entry.aen); }, 300);
    }
  }

  function send(text) {
    text = (text != null ? text : ta.value).trim();
    if (!text || busy) return;
    ta.value = ''; ta.style.height = 'auto';
    chips.innerHTML = '';
    var sk = secretKind(text);
    if (sk) { // never shown in the chat log, never added to history, never sent
      addMsg('user', T().hidden);
      typing(true);
      setTimeout(function () { typing(false); addMsg('assistant', secretWarn(sk)); }, 250);
      return;
    }
    addMsg('user', text);
    history.push({ role: 'user', content: text });
    var fq = cannedFor(text);
    if (fq) { answerCanned(fq); return; } // standard question — answer instantly, skip the AI
    busy = true; sendBtn.disabled = true; typing(true);
    aiFetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: history.slice(-6), lang: LANG }),
    }).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      if (ct.indexOf('application/json') >= 0 || !r.body || !r.body.getReader) {
        typing(false);
        return r.json().catch(function () { return {}; }).then(function (d) {
          addMsg('assistant', (d && d.reply) || T().err);
        });
      }
      // streaming text/plain. The server flushes zero-width keepalives while it waits for the model,
      // so keep the "typing…" dots until the first REAL character arrives, and strip the keepalives.
      var bubble = null;
      var reader = r.body.getReader();
      var dec = new TextDecoder();
      var acc = '';          // real text received so far
      var shown = 0;         // chars printed on screen
      var pos = 0;           // fractional typing position
      var doneReading = false;
      return new Promise(function (resolve) {
        var tw = setInterval(function () {
          if (acc.length && !bubble) { typing(false); bubble = addMsg('assistant', ''); }
          if (bubble && shown < acc.length) {
            // every answer types out in ~12 s (666 ticks × 18 ms); very short ones no slower than ~8 chars/s
            pos += Math.max(acc.length / 666, 0.15);
            shown = Math.min(acc.length, Math.max(shown, Math.floor(pos)));
            bubble.innerHTML = fmt(acc.slice(0, shown));
            body.scrollTop = body.scrollHeight;
          } else if (doneReading && shown >= acc.length) {
            clearInterval(tw);
            typing(false);
            if (!acc.trim()) { if (!bubble) bubble = addMsg('assistant', ''); bubble.innerHTML = fmt(T().err); }
            else history.push({ role: 'assistant', content: acc });
            resolve();
          }
        }, 18);
        (function pump() {
          reader.read().then(function (res) {
            if (res.done) { doneReading = true; return; }
            acc += dec.decode(res.value, { stream: true }).replace(/​/g, '');
            pump();
          }).catch(function () { doneReading = true; });
        })();
      });
    }).catch(function () {
      typing(false);
      addMsg('assistant', T().neterr);
    }).then(function () { busy = false; sendBtn.disabled = false; });
  }

  launch.onclick = function () { opened ? close() : open(); };
  launch.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launch.onclick(); } };
  panel.querySelector('.qai-x').onclick = close;
  sendBtn.onclick = function () { send(); };
  ta.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  });
  ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(90, ta.scrollHeight) + 'px'; });

  // apply the site language now, and follow it when the user switches languages
  applyLang();
  setInterval(function () { var l = curLang(); if (l !== LANG) { LANG = l; applyLang(); } }, 700);
  window.addEventListener('storage', function (e) { if (e.key === 'qoge-lang') { var l = curLang(); if (l !== LANG) { LANG = l; applyLang(); } } });
})();
