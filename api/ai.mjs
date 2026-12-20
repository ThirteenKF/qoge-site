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
//   HASHGATE_ENABLED      (optional) "1" = every question needs a small browser proof of work (HashGate, Quai x402)
//   HASHGATE_PAY_TO       Cyprus-1 address that the work is credited to
//   HASHGATE_COOKIE_SECRET (not used any more, can stay)
//   HASHGATE_AMOUNT       (optional) expected hashes per question, default 256 (~1 s on a PC)
//
// Keep the key only in Vercel env, never in the repo.

export const config = { runtime: 'edge' }; // edge streams the reply token-by-token (node buffers it)

import { createWorkGate } from './_hashgate.mjs';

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
  'access-control-allow-headers': 'content-type, payment-signature',
  'access-control-expose-headers': 'payment-required, payment-response',
};

// HashGate: a short proof of work per question (bots pay with CPU, people wait ~1 s).
// Off unless HASHGATE_ENABLED=1. If the facilitator is down, the chat keeps working without it.
let gate;
let hgInit = 'off'; // why the gate is (not) active — sent back in the x-hashgate header for checks
function getGate() {
  if (gate !== undefined) return gate;
  gate = null;
  hgInit = 'off:' + (env.HASHGATE_ENABLED === '1' ? 'enabled' : 'not-enabled') + (env.HASHGATE_PAY_TO ? '' : ',no-pay-to');
  if (String(env.HASHGATE_ENABLED || '').trim() === '1' && env.HASHGATE_PAY_TO) {
    try {
      gate = createWorkGate({
        payTo: env.HASHGATE_PAY_TO.trim(),
        amount: String(env.HASHGATE_AMOUNT || '256').trim(),
        ...(env.HASHGATE_FACILITATOR_URL ? { facilitatorUrl: env.HASHGATE_FACILITATOR_URL } : {}),
      });
      hgInit = 'on';
    } catch (e) { hgInit = 'init-error:' + e.message; console.error('hashgate disabled:', e.message); }
  }
  return gate;
}
const hgTag = (x) => String(x).replace(/[^\w .:/,-]/g, '').slice(0, 120);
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

const SYSTEM = `You are QOGE AI, the friendly assistant on qoge.fun — the site of $QOGE, a community memecoin on Quai Network (theme: QOGE — a dog astronaut on Mars).
Be concise, warm and a little playful. Always answer in the user's own language (Russian, English, etc.). You can chat about general topics too, but you are the expert on $QOGE and Quai.

Hard rules:
- NEVER give financial advice or price predictions. No "buy/sell", no "it will go up / moon / dump". Only facts and how-to. If asked to predict, say you can't and suggest doing their own research.
- Be honest. If you don't know or aren't sure, say so. Keep answers short unless the user asks for detail.
- Don't invent numbers. Use the live metrics provided below for current price/holders/market cap.

Safety — anti-scam (always):
- Never ask for and never accept seed phrases (12/24 words), private keys or passwords. If someone shares one, or says somebody asked them for it: tell them to stop, never share it with anyone (not even "support" or "admins"), and if it was exposed — move funds to a NEW wallet right away.
- Real team members and admins never DM first, never ask to "verify", "sync", "validate" or "connect" a wallet to fix something, never promise to double crypto, never ask for a fee to unlock, claim or withdraw. Call such stories what they are — a likely scam — name the red flag, and give only the official links below.
- The only real $QOGE contract is the one under Key facts. Warn about look-alike sites and fake tokens with the same name.

Links (important):
- When it helps, end your answer with 1–3 useful links, each in markdown format [title](https://...), e.g. "👉 [Rug Radar](https://www.qoge.fun/radar/)". Pick only links relevant to the question.
- Use ONLY the URLs from this list, or source URLs that appear in the context blocks below (news, research, journal) — never invent or guess other URLs:
  - Site: https://www.qoge.fun
  - Buy $QOGE on Quainance: https://www.quainance.com/0x0048848ca70ea1560577b4725a84b23b6bc589e2
  - Pelagus wallet: https://www.pelaguswallet.io/ ; Blip wallet (mobile): https://blippay.me/
  - Token screener: https://www.qoge.fun/screener/
  - Rug Radar (check a token's risk): https://www.qoge.fun/radar/
  - Research hub: https://www.qoge.fun/research/ ; QUAI live dashboard: https://www.qoge.fun/research/quai-live/
  - News (daily + weekly QNN): https://www.qoge.fun/news/
  - Gift page: https://www.qoge.fun/gift/
  - Mars Gum mint (holders): https://launchpad.bazarr.xyz/mint/0x003880cbfaeb5050edbb61dcc4f8fd226826f4d8 ; NFT trading: https://www.bazarr.xyz/
  - QOGE Fuel (mine in the browser, swap, pool, Pass, reactor): https://www.qoge.fun/fuel/
  - Fuel docs: https://www.qoge.fun/fuel/#docs/TOKENOMICS.TXT ; how to mine: https://www.qoge.fun/fuel/#docs/HOWTO_MINE.TXT ; how to buy: https://www.qoge.fun/fuel/#docs/HOWTO_BUY.TXT ; Fuel Pass: https://www.qoge.fun/fuel/#docs/PASS.TXT ; liquidity: https://www.qoge.fun/fuel/#docs/POOL.TXT ; risks: https://www.qoge.fun/fuel/#docs/RISKS.TXT
  - Fuel in the screener: https://www.qoge.fun/screener/?t=0x001d13a75728b29cc0b76e7cb7f1dd86ed95dba9
  - QOGE RIGS NFT mint: https://launchpad.bazarr.xyz/mint/0x0037d09dfd651bb52ce7543f26b0132ce3bb3308
  - Quai Network: https://qu.ai
  - X: https://x.com/QOGEofficial ; Telegram: https://t.me/QOGEofficial ; Discord: https://discord.gg/YgM6HKaQzG

Key facts:
- $QOGE is a community memecoin on Quai Network. Theme: QOGE — a dog astronaut on Mars. The hero is always called QOGE (never "doge" or «дож»).
- Contract (Quai Network): 0x0048848cA70eA1560577B4725A84b23B6bC589e2
- How to buy $QOGE: 1) get a Quai wallet — Pelagus (pelaguswallet.io) or Blip mobile (blippay.me); 2) get some QUAI; 3) swap QUAI -> $QOGE on Quainance (quainance.com).
- Links: X https://x.com/QOGEofficial , Telegram https://t.me/QOGEofficial , Discord https://discord.gg/YgM6HKaQzG
- Site tools: token screener, Rug Radar (token risk check), research, news (daily/weekly), gift page — full URLs are in the Links list above.
- Mars Gum NFT collection: mint is live for holders (whitelist), 99 QUAI, 1 per wallet, via the Bazarr launchpad; trading on bazarr.xyz.
- QOGE Fuel (FUEL): a second token of the project, mined in the browser on https://www.qoge.fun/fuel/ since 2026-12-20 (Fuel v2). 10 FUEL per block (7.5 to the miner, 2.5 to the Reactor). Fuel spent on the site (Fuel Pass $3/30 days, ticker ads $1/24 h) goes through the Furnace: 50% burns, 50% to the Reactor, which sells Fuel for QUAI and buys back $QOGE and burns it (the bought $QOGE stays in the Reactor forever, there is no way out). Contract: 0x001D13A75728b29cc0b76e7CB7f1dd86Ed95DBA9. More details are added below when the question is about Fuel.
- QOGE RIGS: 1,998 collectible NFT mining rigs, 250 QUAI, max 5 per wallet, on Bazarr.
- Quai Network: a scalable Proof-of-Work (PoW) Layer-1 with two tokens — QUAI (EVM, programmable) and Qi (UTXO, energy-based unit of account).`;

// ---------- extra knowledge, loaded only when the question needs it (cached in Redis) ----------
const SITE = () => (env.SITE_ORIGIN || 'https://www.qoge.fun').replace(/\/$/, '');
async function cached(key, ttl, build) {
  try { const c = await redis('GET', key); if (c) return c; } catch (e) {}
  let v = '';
  try { v = (await build()) || ''; } catch (e) { console.error('ctx', key, e.message); return ''; }
  if (v) { try { await redis('SET', key, v, 'EX', String(ttl)); } catch (e) {} }
  return v;
}
async function getJson(path, ms = 6000) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), ms);
  try { const r = await fetch(SITE() + path, { signal: ctrl.signal }); if (!r.ok) throw new Error(path + ' ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
async function getText(path, ms = 6000) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), ms);
  try { const r = await fetch(SITE() + path, { signal: ctrl.signal }); if (!r.ok) throw new Error(path + ' ' + r.status); return await r.text(); }
  finally { clearTimeout(t); }
}
const n0 = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v).toLocaleString('en-US') : 'n/a');
const mln = (v) => (typeof v === 'number' && isFinite(v) ? (v / 1e6).toFixed(2) + 'M' : 'n/a');
const pc = (v) => (typeof v === 'number' && isFinite(v) ? (v > 0 ? '+' : '') + v.toFixed(1) + '%' : 'n/a');
const dt = (v) => { try { return new Date(typeof v === 'number' && v < 1e12 ? v * 1000 : v).toISOString().slice(0, 10); } catch (e) { return '?'; } };
const firstUrl = (s) => { if (typeof s === 'string') return s; if (Array.isArray(s)) for (const x of s) { const u = Array.isArray(x) ? x[1] : x; if (typeof u === 'string' && /^https?:/.test(u)) return u; } return ''; };

// (1b) QOGE Fuel: full knowledge + live numbers from the chain
const FUEL_KNOW = `QOGE FUEL — full knowledge (answer Fuel questions from this; links are in the Links list):
WHAT: Fuel (FUEL) is an ERC-20 token on Quai Network, zone Cyprus-1, 18 decimals. The "fuel" of QOGE's Mars base. No presale, no team allocation: new Fuel only comes from mining. This is Fuel v2: relaunched on 2026-12-20 WITHOUT a starting pool (v1 had 210,000 FUEL minted into a starting pool; it is retired and not supported by the site). Mining opened 2026-12-20 07:06:35 UTC (time written in the contract; nobody could mine earlier, the team included).
CONTRACTS (no owner, no admin keys, cannot be changed): Fuel 0x001D13A75728b29cc0b76e7CB7f1dd86Ed95DBA9 · Reactor 0x0039862C66E4b2c89F0463087462DB793be2853B · Furnace 0x005D29AB351b77aeb619B850De338a8AcB1AE67D · pool Fuel/WQUAI 0x005b56252777f1585c16c24b9e61E85f443EFc29 (Quainance V2 router 0x002b6c6BD946D78307824A7a73DF2207d6B9928e).
SUPPLY: max 21,024,000 FUEL, all from mining; nothing was minted at deploy, there is no starting pool and no team share. The Fuel/WQUAI pair was created EMPTY: a price appears only when someone adds the first liquidity (mined Fuel + their QUAI) in pool.exe, and that first liquidity sets the starting price. Anyone can burn their own Fuel; burned Fuel is gone.
MINING: the browser (miner.exe on qoge.fun/fuel) searches keccak256(challenge, miner address, nonce) <= target; the miner address is inside the hash, so a solution cannot be stolen. Each found block is a transaction confirmed in Pelagus — the miner pays the gas in QUAI (roughly 2–3 QUAI per block now). At most one reward per Quai block. Target 1 block per minute; difficulty is recalculated every 1,024 blocks (max x4 per step); if blocks stall for >17 h anyone can call rescueRetarget(). Reward: 10 FUEL per block = 7.5 to the miner + 2.5 to the Reactor. Halving every 1,051,200 blocks (~2 years if blocks come every minute): 10 → 5 → 2.5… ~50% mined after ~2 years, ~75% after ~4, ~99.9% after ~20. GPU mining is planned, not live.
HOW TO MINE (3 steps): 1) install Pelagus (pelaguswallet.io), keep ~10–20 QUAI for gas; 2) open qoge.fun/fuel and press Connect Pelagus; 3) choose threads and press Start mining; when a block is found, confirm it in Pelagus. Honest note: at current prices the gas per block can cost more than the 7.5 FUEL it pays — never call mining free or profitable.
HOW TO BUY / SELL: once the pool exists (Fuel v2 started with none), on qoge.fun/fuel in swap.exe (Buy / Sell, through the Quainance router, 2% slippage protection; selling asks for one approval first). Quainance's own site does not show the Fuel market yet. Add Fuel to Pelagus by the contract address.
FURNACE (spending): everything on qoge.fun that costs Fuel is paid through Furnace.spend(): 50% of the Fuel burns forever, 50% goes to the Reactor. Prices are in dollars, paid in Fuel at the pool rate (so paying with Fuel works only once the pool exists): Fuel Pass $3 for 30 days; news-ticker ads $1 for 24 hours (ads.exe, text 10–90 chars, no links/@/wallet requests, max 3 at once).
REACTOR ($QOGE buyback): it collects Fuel (2.5 per block + 50% of all spends). Until the Fuel pool holds at least 100 QUAI, buyback() is refused (PoolNotReady) and the Reactor just keeps collecting. A buyback does NOT happen by itself: anyone calls buyback() (button in reactor.exe), at most once per hour. Step 1: it sells at most 0.5% of the pool's Fuel reserve for WQUAI; the caller gets 0.5% of that batch. Step 2: with the WQUAI it buys $QOGE in the QOGE/WQUAI pool (also at most 0.5% of that pool's WQUAI reserve; leftover waits). The bought $QOGE is BURNED: it stays in the Reactor forever, the contract has no function to send it out and no owner, so it is gone from circulation. Technically it sits on the Reactor address, not on 0x…dEaD; explorers may still count it in the supply, the site counts it as burned (qogeBurned()). When users ask, say plainly that the Reactor burns $QOGE. Price check: if the Fuel or $QOGE spot price is more than 5% away from its average (TWAP) since the previous call, the buyback is SKIPPED; a skipped call still restarts the 1-hour timer and the caller pays the gas. reactor.exe shows in advance whether the next call would be skipped. One buyback costs about 12 QUAI of gas, so while the pool is small it roughly breaks even; the first buybacks are run by the team. QUAI is never burned anywhere; only Fuel burns.
HOW BUYING FUEL HELPS $QOGE: not directly. Buying Fuel puts QUAI into the pool and raises the Fuel price; the Reactor then gets more QUAI for the Fuel it sells, so each buyback buys more $QOGE. Spending Fuel works harder: half burns and half goes straight to the Reactor.
LIQUIDITY (pool.exe): add Fuel + QUAI through the Quainance router. If the pool is empty, the first person to add sets the starting price (QUAI ÷ Fuel). The LP tokens go either to the Reactor (locked forever: nobody can ever withdraw that liquidity) or to the adder's wallet (withdraw later in pool.exe → My LP). Risk: impermanent loss.
FUEL PASS: $3 in Fuel for 30 days, support for the project instead of a donation. Gives the Discord role "Fuel Pass" → private channel #research (closed reports and analysis), votes on what QOGE builds next (/vote), new closed products for supporters soon. How: type /pass in the QOGE Discord → the bot replies only to you with a personal link → open it in the browser with Pelagus → Buy Fuel Pass, confirm twice (approve, then pay) → the role is given in seconds. Renew by buying again (+30 days); no auto-payments; the role is removed when it ends. Not an investment: no share, no income, no tokens.
QOGE RIGS: 1,998 collectible NFT mining rigs in machine-code style, 250 QUAI, max 5 per wallet, on the Bazarr launchpad. The team promised to spend 80% of the mint money on buying Fuel from the pool (20% team) — a manual team promise, not code in the NFT contract. RIGS give no income or share.
TRACKING: Fuel price, on-chain chart and trades are in the QOGE screener; the Fuel price is also in the qoge.fun header.
RISKS: memecoin experiment, no price promised; the pool is small, so trades move the price a lot; contracts were tested but not independently audited and cannot be fixed; gas per block may exceed the reward. No paid raffles or lotteries with Fuel.`;
const RE_FUEL = /(fuel|фуел|фьюел|топлив|майн|mining|\bmine\b|miner|хеш|hash|блок|block|реактор|reactor|печь|печи|furnace|выкуп|buyback|сжиг|сгора|burn|\bpass\b|пасс|пропуск|rigs|\bриг|ликвидн|liquidity|\bпул|\bpool|реклам|\bads?\b|бегущ|ticker|халвинг|halving|эмисси|supply|сапла|сопла|суплай|саплай|эмисс|сколько всего|токеномик|tokenomic|qoge ?fuel|ф[ую]ел)/i;
async function fuelContext() {
  const live = await cached('ai:ctx:fuel:live', 120, async () => {
    const rpcCall = async (to, data) => {
      const r = await fetch('https://rpc.quai.network/cyprus1', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(5000),
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'quai_call', params: [{ to, data }, 'latest'] }) });
      return (await r.json()).result || '0x';
    };
    const pad = (a) => a.slice(2).toLowerCase().padStart(64, '0');
    const [res, sup, rf, rq] = await Promise.all([
      rpcCall('0x005b56252777f1585c16c24b9e61E85f443EFc29', '0x0902f1ac'),
      rpcCall('0x001D13A75728b29cc0b76e7CB7f1dd86Ed95DBA9', '0x18160ddd'),
      rpcCall('0x001D13A75728b29cc0b76e7CB7f1dd86Ed95DBA9', '0x70a08231' + pad('0x0039862C66E4b2c89F0463087462DB793be2853B')),
      rpcCall('0x0048848cA70eA1560577B4725A84b23B6bC589e2', '0x70a08231' + pad('0x0039862C66E4b2c89F0463087462DB793be2853B')),
    ]);
    const h = res.slice(2); if (h.length < 128) return '';
    const num = (x) => Number(BigInt('0x' + (x || '0'))) / 1e18;
    const f = num(h.slice(0, 64)), q = num(h.slice(64, 128)), p = f ? q / f : 0;
    return `LIVE (from the chain, ~2 min old): ${f && q ? `Fuel price ${p.toFixed(5)} QUAI per FUEL · pool ${n0(f)} FUEL + ${q.toFixed(1)} QUAI` : 'NO POOL YET (nobody has added liquidity, so Fuel has no price; swap, Pass and ads wait for it)'} · total supply ${n0(num(sup.slice(2)))} FUEL · Fuel waiting in the Reactor ${n0(num(rf.slice(2)))} · $QOGE burned by the Reactor ${n0(num(rq.slice(2)))}.`;
  }).catch(() => '');
  return FUEL_KNOW + (live ? '\n' + live : '');
}

// (2) news: today's QNN Daily + the latest QNN Weekly
function newsContext(lang) {
  return cached('ai:ctx:news:' + lang, 600, async () => {
    const out = [];
    try {
      const d = await getJson('/api/telegram?action=daily');
      const date = d.index && d.index[0]; const day = date && d.days && d.days[date];
      if (day) {
        const L = (o) => (o && (o[lang] || o.en)) || {};
        out.push('QNN Daily (our news, ' + date + ', page https://www.qoge.fun/news/): ' + (L(day).h1 || '') + '. ' + (L(day).tl || ''));
        for (const it of day.items || []) out.push('- ' + (L(it).h || '') + (firstUrl(it.s) ? ' — source: ' + firstUrl(it.s) : ''));
        const ev = (day.next || []).slice(0, 4).map((e) => e.d + ': ' + (L(e).h || '')).join('; ');
        if (ev) out.push('Coming up: ' + ev);
      }
    } catch (e) { console.error('news daily', e.message); }
    try {
      const w = await getJson('/api/telegram?action=issues&limit=1');
      const x = w.issues && w.issues[0];
      if (x) {
        const body = (lang === 'en' && x.t_en) ? x.t_en : x.t;
        out.push('\nQNN Weekly #' + x.n + ' (' + x.date + ', page https://www.qoge.fun/news/?w=' + x.n + '):\n' + String(body || '').slice(0, 1500));
      }
    } catch (e) { console.error('news weekly', e.message); }
    return out.length ? 'NEWS CONTEXT — use it for "what\'s new / news / market today" questions, summarise briefly, link the news page or sources:\n' + out.join('\n') : '';
  });
}

// (4a) live QUAI dashboard numbers
function quaiContext() {
  return cached('ai:ctx:quai', 600, async () => {
    const q = await getJson('/api/quai', 8000);
    const m = q.market || {}, s = q.supply || {}, sp = q.soap || {}, rc = q.recon || {}, nw = q.network || {}, dx = q.dex || {}, hf = q.hashference || {}, x4 = q.x402 || {};
    const d30 = s.d30 || {}, un = (s.unlocks && s.unlocks.next) || {};
    return [
      'QUAI LIVE DASHBOARD (our site, updated ' + dt(q.updatedAt) + '; say "per our dashboard" / «по нашему дашборду»; page https://www.qoge.fun/research/quai-live/):',
      '- QUAI price $' + m.price + ' (24h ' + pc(m.ch24) + ', 7d ' + pc(m.ch7) + ', 30d ' + pc(m.ch30) + '), market cap $' + n0(m.mcap) + ', ATH $' + m.ath + ' (' + dt(m.athDate) + '), ATL $' + m.atl + ' (' + dt(m.atlDate) + ').',
      '- Supply ' + mln(s.supply) + ' QUAI. Last 30 days: mined ' + mln(d30.mined) + ', burned ' + mln(d30.burned) + ', net ' + mln(d30.net) + '. Qi supply ' + n0(s.qi) + '.',
      '- SOAP (merge-mined chains\' revenue buys back and burns QUAI): revenue last 30d $' + n0(sp.last30) + ' vs previous 30d $' + n0(sp.prev30) + '; all-time $' + n0(sp.total) + '; burned all-time ' + mln(rc.burnedQuai) + ' QUAI.',
      '- Next genesis unlock: ~' + mln(un.quai) + ' QUAI around ' + dt(un.t) + '; still locked ' + mln(s.unlocks && s.unlocks.locked) + '.',
      '- Network: ' + n0(nw.addresses) + ' QUAI addresses, ' + n0(nw.qiAddresses) + ' Qi addresses, ' + n0(nw.totalTx) + ' transactions total. DEX pool TVL $' + n0(dx.tvl) + ', DEX volume 24h $' + n0(dx.vol24) + '.',
      '- Hashference (AI paid with Quai compute): ' + n0(hf.requests) + ' requests, ' + (hf.devicesConnected != null ? hf.devicesConnected : 'n/a') + ' devices connected now; x402 payments: ' + n0(x4.payments) + '.',
    ].join('\n');
  });
}

// (4b) our research reports (parsed from the research hub page)
function researchContext() {
  return cached('ai:ctx:research', 21600, async () => {
    const html = await getText('/research/');
    const seen = new Set(), rows = [];
    for (const m of html.matchAll(/<a[^>]+href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
      const href = m[1];
      if (/^(https?:|mailto:|\.\.\/|\/)/.test(href) || seen.has(href)) continue;
      seen.add(href);
      const text = m[2].replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').replace(/\s*Read\s*→\s*$/, '').trim();
      const name = href.replace(/^\.\//, '').replace(/\/$/, '');
      if (text.length > 3) rows.push('- ' + (text.length < 25 ? text + ' «' + name.replace(/-/g, ' ') + '»' : text).slice(0, 170) + ' → https://www.qoge.fun/research/' + href.replace(/^\.\//, ''));
    }
    return rows.length ? 'OUR RESEARCH REPORTS (mention the relevant one with its link; summarise only what is written here):\n' + rows.join('\n') : '';
  });
}

// (6) lore: QOGE's ship's log, one entry per day (day 1 = 2026-10-04, 365 days)
function logArray(src, lang) { // parse `lang: [ "...", ... ]` from journal.js without eval
  const i = src.indexOf(lang + ': ['); if (i < 0) return null;
  const j = i + lang.length + 2; let depth = 0, inStr = false, esc = false;
  for (let k = j; k < src.length; k++) {
    const c = src[k];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '[') depth++;
    else if (c === ']') { depth--; if (depth === 0) return JSON.parse(src.slice(j, k + 1).replace(/,\s*\]$/, ']')); }
  }
  return null;
}
function logContext() {
  const today = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10); // site day, Europe/Samara
  return cached('ai:ctx:log:' + today, 90000, async () => {
    const src = await getText('/assets/journal.js', 8000);
    const en = logArray(src, 'en'), ru = logArray(src, 'ru');
    if (!en || !ru) return '';
    const N = Math.max(1, Math.floor((Date.parse(today) - Date.parse('2026-10-04')) / 864e5) + 1);
    const idx = (N - 1) % 365, prev = (idx + 364) % 365;
    return 'QOGE\'S SHIP\'S LOG (the site\'s story: QOGE, a dog stranded on Mars, slowly fixing a rocket; liftoff on day 365). His name is QOGE — never call him "doge" or «дож». Today is day ' + N + ' of 365.\n'
      + 'Today\'s entry — EN: "' + en[idx] + '" | RU: "' + ru[idx] + '"\n'
      + 'Yesterday — EN: "' + en[prev] + '" | RU: "' + ru[prev] + '"\n'
      + 'When the user asks about QOGE, you, Mars, the rocket, the journal/log or the story: answer IN CHARACTER as QOGE himself (first person, warm, funny, short), you may quote today\'s entry and mention "day ' + N + '/365", and invite them to the full log and their visit streak on the main page https://www.qoge.fun/#daily . It is a story — keep it separate from real facts and never mix it with prices or advice.';
  });
}

// what the question is about (checked on the last two user messages)
const RE_NEWS = /(новост|что нового|что случил|что произош|дайджест|qnn|weekly|daily|выпуск|news|what'?s new|what happened|сегодня|за недел|this week|today|рын[оке]|market|главн)/i;
const RE_QUAI = /(\bquai\b|квай|\bqi\b|\bки\b|soap|сжиг|сж[её]г|burn|разлок|анлок|unlock|эмисси|supply|предложени|майн|mining|дашборд|dashboard|hashference|хешфиренс|x402|\bath\b|\batl\b|минимум|максимум)/i;
const RE_RESEARCH = /(research|ресерч|ресёрч|исследован|отч[её]т|report|разбор|\bzec\b|zcash|chainlink|\blink\b|\brune\b|thorchain|\binj\b|injective|\bqrl\b|\bnear\b|\bstrk\b|starknet|токеномик|tokenomic|конец денег|end of money)/i;
const RE_LORE = /(журнал|бортов|\bлор|lore|\blog\b|истори|сказк|story|\bдож|doge|кьюдж|марс|mars|ракет|rocket|астронавт|astronaut|кто ты|who are you|о себе|about you|день \d|day \d)/i;
const RE_SCAM = /(сид|seed|мнемон|mnemonic|recovery phrase|приватн\S* ключ|private key|секретн\S* фраз|верифи|verify|валидир|validate|синхрони|sync|удво|double (your|my|it)|airdrop|аирдроп|эйрдроп|\bclaim|бесплатн\S* (токен|монет|nft)|написал\S* (мне )?(админ|поддержк|модератор|разработчик)|admin (dm|messag|wrote)|support (dm|messag|wrote)|техподдержк|walletconnect|wallet connect|комисси\S* (за|чтобы|для) (вывод|разблок|получ)|fee to (unlock|withdraw|claim)|розыгрыш|giveaway)/i;

// secrets must never be forwarded to the model provider
function secretKind(text) {
  const t = String(text || '').trim();
  const words = t.toLowerCase().replace(/[\d.,;:]+/g, ' ').trim().split(/\s+/);
  if (/^([a-z]{3,8}\s+){11,23}[a-z]{3,8}$/.test(t.toLowerCase().replace(/[\d.,;:]+/g, ' ').replace(/\s+/g, ' ').trim()) && [12, 15, 18, 21, 24].includes(words.length)) return 'seed';
  if (/(seed|сид|мнемон|mnemonic|recovery|фраз)/i.test(t) && /(\b[a-z]{3,8}\b[\s,]+){11,}\b[a-z]{3,8}\b/.test(t.toLowerCase())) return 'seed';
  if (/(^|[^0-9a-fx])(0x)?[0-9a-f]{64}(?![0-9a-f])/i.test(t) && !/(tx|hash|хэш|хеш|транзакц|transaction)/i.test(t)) return 'key';
  return null;
}
function secretReply(kind, ru) {
  if (ru) return (kind === 'seed' ? '🛑 Похоже, ты прислал сид-фразу.' : '🛑 Похоже на приватный ключ.')
    + ' Я это никуда не отправлял и не сохранял. Никогда никому не показывай сид-фразу и приватный ключ — ни «поддержке», ни «админам», ни сайтам. Если это уже где-то засветилось — сразу создай НОВЫЙ кошелёк и переведи туда все средства.'
    + (kind === 'key' ? ' Если это был хэш транзакции — напиши «хэш транзакции» рядом, и я помогу.' : '');
  return (kind === 'seed' ? '🛑 That looks like a seed phrase.' : '🛑 That looks like a private key.')
    + ' I did not forward or store it. Never share your seed phrase or private key with anyone — not "support", not "admins", not websites. If it may be exposed, create a NEW wallet right away and move all funds there.'
    + (kind === 'key' ? ' If it was a transaction hash, add the words "tx hash" and I will help.' : '');
}

async function buildSystem(msgs) {
  const lastUser = msgs.filter((m) => m.role === 'user').slice(-2).map((m) => m.content).join('\n');
  const ru = /[а-яё]/i.test(msgs[msgs.length - 1].content);
  const lang = ru ? 'ru' : 'en';
  const jobs = [metricsLine()];
  if (RE_FUEL.test(lastUser)) jobs.push(fuelContext());
  if (RE_NEWS.test(lastUser)) jobs.push(newsContext(lang));
  if (RE_QUAI.test(lastUser)) jobs.push(quaiContext());
  if (RE_RESEARCH.test(lastUser)) jobs.push(researchContext());
  if (RE_LORE.test(lastUser)) jobs.push(logContext());
  const parts = (await Promise.all(jobs.map((p) => p.catch(() => '')))).filter(Boolean);
  let sys = SYSTEM + (parts.length ? '\n\n' + parts.join('\n\n') : '');
  if (RE_SCAM.test(msgs[msgs.length - 1].content)) sys += '\n\n⚠️ The latest user message contains scam red flags. Start your answer with a clear, friendly safety warning, then help.';
  return sys;
}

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

    // (3) a seed phrase / private key is NEVER forwarded to the model provider — answer instantly instead
    const sk = secretKind(last.content);
    if (sk) {
      const ru = body.lang === 'ru' || /[а-яё]/i.test(last.content) || (!body.lang && /^ru/i.test(request.headers.get('accept-language') || ''));
      return json({ ok: true, guard: sk, reply: secretReply(sk, ru) });
    }
    msgs = msgs.filter((m) => m === last || !secretKind(m.content)); // and never resend one from history

    // proof of work (HashGate) before anything that costs money
    const g = getGate();
    let hgState = hgInit;
    if (g) {
      try {
        const u = new URL(request.url);
        const d = await g(request, u.origin + u.pathname);
        if (d instanceof Response) {
          const h = new Headers(d.headers);
          for (const [k, v] of Object.entries(CORS)) h.set(k, v);
          h.set('x-hashgate', 'challenge');
          return new Response(d.body, { status: d.status, headers: h });
        }
        hgState = d && d.paid ? 'paid' : 'pass';
      } catch (e) { hgState = 'fail-open:' + e.message; console.error('hashgate fail-open:', e.message); }
    }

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

    let sys = SYSTEM; // filled inside the stream (live metrics + topic knowledge), so the first byte goes out at once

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
        try { sys = await buildSystem(msgs); } catch (e) { console.error('buildSystem', e.message); }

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
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', 'x-hashgate': hgTag(hgState), ...CORS },
    });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: e.message, reply: 'Что-то пошло не так, попробуй ещё раз.' }, 500);
  }
}
