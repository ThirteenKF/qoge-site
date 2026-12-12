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

export const config = { runtime: 'nodejs' };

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
const MAX_TOKENS = 400; // cap reply length (cost control)

// Compact live $QOGE metrics, cached 5 min, injected into the system prompt.
async function metricsLine() {
  try {
    const cached = await redis('GET', 'ai:metrics').catch(() => null);
    if (cached) return cached;
    const base = (env.SITE_ORIGIN || 'https://www.qoge.fun').replace(/\/$/, '');
    const r = await fetch(base + '/api/metrics', { headers: { 'cache-control': 'no-cache' } });
    if (!r.ok) return '';
    const m = await r.json();
    const line = 'Current $QOGE live metrics (JSON): ' + JSON.stringify(m).slice(0, 700);
    await redis('SET', 'ai:metrics', line, 'EX', '300').catch(() => {});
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

Key facts:
- $QOGE is a community memecoin on Quai Network. Theme: a doge that colonized Mars.
- Contract (Quai Network): 0x0048848cA70eA1560577B4725A84b23B6bC589e2
- How to buy $QOGE: 1) get a Quai wallet — Pelagus (pelaguswallet.io) or Blip mobile (blippay.me); 2) get some QUAI; 3) swap QUAI -> $QOGE on Quainance (quainance.com).
- Links: X https://x.com/QOGEofficial , Telegram https://t.me/QOGEofficial , Discord https://discord.gg/eHVA8rJ2J
- Site tools: token screener at /screener , Rug Radar (token risk check) at /radar , research at /research , news (daily/weekly) at /news , a gift feature at /gift .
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
    // AI_MODEL can be a comma-separated list: try them in order, fall back if one is busy.
    const models = (env.AI_MODEL || 'gpt-4o-mini').split(',').map((s) => s.trim()).filter(Boolean);
    let lastStatus = 0, lastBody = '';
    for (let i = 0; i < models.length; i++) {
      const r = await fetch(base + '/chat/completions', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + env.AI_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: models[i],
          messages: [{ role: 'system', content: sys }, ...msgs],
          max_tokens: MAX_TOKENS,
          temperature: 0.6,
        }),
      });
      if (r.ok) {
        const data = await r.json();
        const reply = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || '').trim() || '…';
        return json({ ok: true, reply, model: models[i] });
      }
      lastStatus = r.status;
      lastBody = (await r.text().catch(() => '')).slice(0, 300);
      console.error('AI upstream', r.status, models[i], lastBody);
      if (r.status === 401 || r.status === 403) break; // auth problem — same for every model, no point retrying
      // otherwise (429 rate-limit, 5xx, model-specific 4xx) fall through to the next model
    }
    return json({ ok: false, error: 'upstream', status: lastStatus, reply: 'ИИ сейчас занят, попробуй через минуту.' }, 502);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: e.message, reply: 'Что-то пошло не так, попробуй ещё раз.' }, 500);
  }
}
