// QOGE AI — free community chat assistant (qoge.fun).
// Relays to a cheap OpenAI-compatible model; the site owner pays for it.
//
// Vercel env vars:
//   AI_KEY        (required)  API key of the model provider
//   AI_BASE_URL   (optional)  OpenAI-compatible base, default https://api.openai.com/v1
//                             (e.g. https://api.deepseek.com, https://api.groq.com/openai/v1, Hashference, …)
//   AI_MODEL      (optional)  model id, default gpt-4o-mini  (pick the cheapest your provider has)
//   AI_DAILY_LIMIT(optional)  messages per visitor (IP) per day, default 25
//   SITE_ORIGIN   (optional)  default https://www.qoge.fun  (used to read /api/metrics)
//   KV_REST_API_URL + KV_REST_API_TOKEN  (already set for the bot) — used for rate limiting + metrics cache
//
// Keep the key only in Vercel env, never in the repo.

export const config = { runtime: 'edge' }; // edge streams the reply token-by-token (node buffers it)

const env = process.env;

const R_URL = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
async function redis(...cmd) {
  if (!R_URL) return null;
  const res = await fetch(R_URL, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await res.json();
  if (j.error) throw new Error('redis: ' + j.error);
  return j.result;
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};
const json = (o, s = 200, h = {}) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...h } });

const DAILY_LIMIT = parseInt(env.AI_DAILY_LIMIT || '25', 10) || 25;
const MAX_IN = 1500;    // max chars of a single user message
const MAX_HISTORY = 6;  // keep only the last N turns (cost control)
const MAX_TOKENS = 300; // cap reply length (cost control + faster generation)

// Compact live $QOGE metrics, cached 5 min, injected into the system prompt.
async function metricsLine() {
  try {
    const cached = await redis('GET', 'ai:metrics2').catch(() => null);
    if (cached) return cached;
    const base = (env.SITE_ORIGIN || 'https://www.qoge.fun').replace(/\/$/, '');
    const r = await fetch(base + '/api/metrics', { headers: { 'cache-control': 'no-cache' } });
    if (!r.ok) return '';
    const m = await r.json();
    // only the numbers the assistant needs (no chart candles) — fewer input tokens, faster replies
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : null);
    const line = 'Current $QOGE live metrics (updated ' + (m.updatedAt || 'recently') + '): '
      + 'price ' + (num(m.priceUsd) != null ? '$' + Number(m.priceUsd).toPrecision(3) : 'n/a')
      + (num(m.priceQuai) != null ? ' (' + Number(m.priceQuai).toFixed(6) + ' QUAI)' : '')
      + ', market cap ' + (num(m.marketCapUsd) != null ? '$' + Math.round(m.marketCapUsd) : 'n/a')
      + ', liquidity ' + (num(m.liquidityUsd) != null ? '$' + Math.round(m.liquidityUsd) : 'n/a')
      + ', holders ' + (m.holders != null ? m.holders : 'n/a')
      + ', total supply ' + (m.totalSupply != null ? m.totalSupply : 'n/a') + '.';
    await redis('SET', 'ai:metrics2', line, 'EX', '300').catch(() => {});
    return line;
  } catch (e) {
    return '';
  }
}

const SYSTEM = `You are QOGE AI, the friendly assistant on qoge.fun — the site of $QOGE, a community memecoin on Quai Network (theme: a doge that colonized Mars).
Be concise, warm and a little playful. Always answer in the user's own language (Russian, English, etc.). You can chat about general topics too, but you are the expert on $QOGE and Quai.

Hard rules:
- NEVER give financial advice or price predictions. No "buy/sell", no "it will go up / moon / dump". Only facts and how-to. If asked to predict, say you can't and suggest doing their own research.
- Be honest. If you don't know or aren't sure, say so. Keep answers short unless the user asks for detail.
- Don't invent numbers. Use the live metrics provided below for current price/holders/market cap.

Links (important):
- When it helps, end your answer with 1–3 useful links, each in markdown format [title](https://...), e.g. "👉 [Rug Radar](https://www.qoge.fun/radar/)". Pick only links relevant to the question.
- Use ONLY the URLs from this list — never invent or guess other URLs:
  - Site: https://www.qoge.fun
  - Buy $QOGE on Quainance: https://www.quainance.com/0x0048848ca70ea1560577b4725a84b23b6bc589e2
  - Pelagus wallet: https://www.pelaguswallet.io/ ; Blip wallet (mobile): https://blippay.me/
  - Token screener: https://www.qoge.fun/screener/
  - Rug Radar (check a token's risk): https://www.qoge.fun/radar/
  - Research hub: https://www.qoge.fun/research/ ; QUAI live dashboard: https://www.qoge.fun/research/quai-live/
  - News (daily + weekly QNN): https://www.qoge.fun/news/
  - Gift page: https://www.qoge.fun/gift/
  - Mars Gum mint (holders): https://launchpad.bazarr.xyz/mint/0x003880cbfaeb5050edbb61dcc4f8fd226826f4d8 ; NFT trading: https://www.bazarr.xyz/
  - Quai Network: https://qu.ai
  - X: https://x.com/QOGEofficial ; Telegram: https://t.me/QOGEofficial ; Discord: https://discord.gg/eHVA8rJ2J

Key facts:
- $QOGE is a community memecoin on Quai Network. Theme: a doge that colonized Mars.
- Contract (Quai Network): 0x0048848cA70eA1560577B4725A84b23B6bC589e2
- How to buy $QOGE: 1) get a Quai wallet — Pelagus (pelaguswallet.io) or Blip mobile (blippay.me); 2) get some QUAI; 3) swap QUAI -> $QOGE on Quainance (quainance.com).
- Links: X https://x.com/QOGEofficial , Telegram https://t.me/QOGEofficial , Discord https://discord.gg/eHVA8rJ2J
- Site tools: token screener, Rug Radar (token risk check), research, news (daily/weekly), gift page — full URLs are in the Links list above.
- Mars Gum NFT collection: mint is live for holders (whitelist), 99 QUAI, 1 per wallet, via the Bazarr launchpad; trading on bazarr.xyz.
- Quai Network: a scalable Proof-of-Work (PoW) Layer-1 with two tokens — QUAI (EVM, programmable) and Qi (UTXO, energy-based unit of account).`;

function ipOf(req) {
  const h = req.headers;
  return ((h.get('x-forwarded-for') || '').split(',')[0].trim()) || h.get('x-real-ip') || 'anon';
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(request) {
  try {
    if (!env.AI_KEY) return json({ ok: false, error: 'not_configured', reply: 'QOGE AI ещё настраивается, загляни чуть позже.' }, 503);

    const body = await request.json().catch(() => ({}));
    let msgs = Array.isArray(body.messages)
      ? body.messages
      : (body.message ? [{ role: 'user', content: String(body.message) }] : []);
    msgs = msgs
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .slice(-MAX_HISTORY);
    if (!msgs.length) return json({ ok: false, error: 'empty' }, 400);
    const last = msgs[msgs.length - 1];
    if (last.role !== 'user') return json({ ok: false, error: 'last_not_user' }, 400);
    if (last.content.length > MAX_IN) last.content = last.content.slice(0, MAX_IN);

    // rate limit: per visitor IP, per day
    const ip = ipOf(request);
    const day = new Date().toISOString().slice(0, 10);
    const key = 'ai:rl:' + day + ':' + ip;
    try {
      const n = await redis('INCR', key);
      if (n === 1) await redis('EXPIRE', key, '90000');
      if (n && n > DAILY_LIMIT)
        return json({ ok: false, error: 'limit', reply: 'На сегодня лимит сообщений исчерпан — загляни завтра 🐕' }, 429);
    } catch (e) { /* if Redis is down, don't block the chat */ }

    const metrics = await metricsLine();
    const sys = SYSTEM + (metrics ? '\n\n' + metrics : '');

    const base = (env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
    const models = (env.AI_MODEL || 'gpt-4o-mini').split(',').map((s) => s.trim()).filter(Boolean);

    // remember a model that just got rate-limited, so we skip it for a few minutes
    const busyKey = (m) => 'ai:busy:' + m;
    async function isBusy(m) { try { return !!(await redis('GET', busyKey(m))); } catch (e) { return false; } }
    async function markBusy(m) { try { await redis('SET', busyKey(m), '1', 'EX', '240'); } catch (e) {} }

    // try not-busy models first, keep busy ones as a last resort
    const fresh = [], stale = [];
    for (const m of models) { (await isBusy(m)) ? stale.push(m) : fresh.push(m); }
    const order = fresh.concat(stale);

    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const KA = '​'; // zero-width keepalive: flushed right away so the connection opens before the
    //                      provider replies — otherwise a slow provider makes Vercel kill the function
    //                      (FUNCTION_INVOCATION_TIMEOUT). The widget strips these zero-width chars.

    const out = new ReadableStream({
      async start(controller) {
        controller.enqueue(enc.encode(KA)); // first byte immediately
        let alive = true;
        const ka = setInterval(() => { if (alive) { try { controller.enqueue(enc.encode(KA)); } catch (e) {} } }, 8000);
        let got = false, lastStatus = 0, authFail = false;

        // parse complete SSE lines out of buf; returns { text, rest, finished }
        function drain(buf) {
          let text = '', finished = false, nl;
          while ((nl = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line.startsWith('data:')) continue;
            const payload = line.slice(5).trim();
            if (payload === '[DONE]') { finished = true; break; }
            try {
              const j = JSON.parse(payload);
              const delta = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
              if (delta) text += delta;
            } catch (e) { /* keepalive or partial line */ }
          }
          return { text, rest: buf, finished };
        }

        // one request to one model; resolves when the FIRST piece of text arrives
        function attempt(model) {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 30000); // hard stop for a stuck provider
          const p = (async () => {
            const r = await fetch(base + '/chat/completions', {
              method: 'POST',
              headers: { authorization: 'Bearer ' + env.AI_KEY, 'content-type': 'application/json' },
              body: JSON.stringify({
                model,
                messages: [{ role: 'system', content: sys }, ...msgs],
                max_tokens: MAX_TOKENS,
                temperature: 0.6,
                stream: true,
              }),
              signal: ctrl.signal,
            });
            if (!r.ok) {
              const t = (await r.text().catch(() => '')).slice(0, 200);
              console.error('AI upstream', r.status, model, t);
              lastStatus = r.status;
              if (r.status === 429) await markBusy(model);
              if (r.status === 401 || r.status === 403) authFail = true;
              throw new Error('http ' + r.status);
            }
            const reader = r.body.getReader();
            let buf = '';
            while (true) {
              const { done, value } = await reader.read();
              if (done) throw new Error('empty reply');
              buf += dec.decode(value, { stream: true });
              const d = drain(buf);
              buf = d.rest;
              if (d.text) return { model, reader, buf, first: d.text, finished: d.finished, timer, ctrl };
              if (d.finished) throw new Error('empty reply');
            }
          })();
          p.catch((e) => { clearTimeout(timer); console.error('AI attempt failed', model, e && e.message); });
          return { p, ctrl, timer, model };
        }

        // Hedged race: start the best model; if it hasn't started answering within HEDGE_MS
        // (or fails), start the next one in parallel. First model to produce text wins, the rest are cancelled.
        const HEDGE_MS = 4000;
        function race(list) {
          return new Promise((resolve) => {
            let idx = 0, active = 0, settled = false, hedge = null;
            const all = [];
            const finish = (res) => {
              if (settled) return;
              settled = true;
              clearTimeout(hedge);
              for (const a of all) if (!res || a.model !== res.model) { try { a.ctrl.abort(); } catch (e) {} }
              resolve(res);
            };
            function next() {
              if (settled) return;
              if (authFail || idx >= list.length) { if (active === 0) finish(null); return; }
              const a = attempt(list[idx++]);
              all.push(a); active++;
              clearTimeout(hedge);
              hedge = setTimeout(next, HEDGE_MS);
              a.p.then(finish, () => {
                active--;
                if (settled) return;
                clearTimeout(hedge);
                next(); // failed fast → try the next model right away
                if (active === 0 && (authFail || idx >= list.length)) finish(null);
              });
            }
            next();
          });
        }

        try {
          const win = await race(order);
          if (win) {
            got = true;
            controller.enqueue(enc.encode(win.first));
            let buf = win.buf, finished = win.finished;
            try {
              while (!finished) {
                const { done, value } = await win.reader.read();
                if (done) break;
                buf += dec.decode(value, { stream: true });
                const d = drain(buf);
                buf = d.rest;
                if (d.text) controller.enqueue(enc.encode(d.text));
                finished = d.finished;
              }
            } catch (e) { /* upstream ended */ }
            clearTimeout(win.timer);
          }
          if (!got) {
            controller.enqueue(enc.encode(lastStatus === 429
              ? 'ИИ сейчас очень загружен, попробуй через минуту 🐕'
              : 'ИИ сейчас недоступен, попробуй чуть позже.'));
          }
        } catch (e) {
          console.error('AI stream error', e.message);
          try { controller.enqueue(enc.encode('Что-то пошло не так, попробуй ещё раз.')); } catch (e2) {}
        } finally {
          alive = false;
          clearInterval(ka);
          try { controller.close(); } catch (e) {}
        }
      },
    });
    return new Response(out, {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', ...CORS },
    });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: e.message, reply: 'Что-то пошло не так, попробуй ещё раз.' }, 500);
  }
}
