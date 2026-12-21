// Helper for the "QOGE Screener" (qoge.fun/screener): every ERC-20 token on Quai Network (Cyprus-1) in one list.
// Not a function of its own (leading underscore): served by api/rug.js as  GET /api/rug?list=1  (edge-cached 5 min)
//   -> { updatedAt, quaiUsd, qiUsd, stats, tokens:[…] }
//
// Sources (public, read-only, nothing is stored):
//   - official Quai explorer  explorer.qu.ai/api/tokens   : all ERC-20 tokens with holders, price, market cap,
//     24h change and the main pool (liquidity, venue, phase)
//   - official Quai explorer  explorer.qu.ai/api/stats/overview : QUAI price and the current block
//   - Quainance  /api/trade-zone/volumes : 24h volume, 24h sparkline and price change of every market
// The risk badge is a quick hint from liquidity, holders and copied tickers; the full check is Rug Radar (/radar/).

const EXP = 'https://explorer.qu.ai/api';
const QNC = 'https://www.quainance.com/api';
const UA = { accept: 'application/json', 'user-agent': 'qoge-site-screener/1.0 (+https://www.qoge.fun/screener/)' };
const lc = s => String(s || '').toLowerCase();

// Hand-checked originals. A token that copies one of these tickers from another address is marked as a copy.
export const VERIFIED = {
  '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb': { kind: 'wrapped', note: 'Wrapped QUAI' },
  '0x002b2596ecf05c93a31ff916e8b456df6c77c750': { kind: 'wrapped', note: 'Wrapped Qi' },
  '0x0049f7cbca3556c2dfae62aafa7015f99de1b8f5': { kind: 'bridged', note: 'USDT bridged to Quai' },
  '0x0048848ca70ea1560577b4725a84b23b6bc589e2': { kind: 'project', note: 'QOGE' },
  '0x001d13a75728b29cc0b76e7cb7f1dd86ed95dba9': { kind: 'project', note: 'QOGE Fuel' },
};
const GUARDED = { WQUAI: 1, QUAI: 1, WQI: 1, QI: 1, USDT: 1, QOGE: 1 };
// Charts for the network assets come from their main Quainance pools:
//   WQUAI = QUAI in USDT (USDT/WQUAI pool, inverted), USDT = QUAI per USDT (same pool), WQI = Qi in QUAI (legacy WQI/WQUAI pool).
const SYS_CHART = {
  '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb': { m: '0x0021f5cc862ebb0252ba209266f2fabbc7592e83', t: '0x0049f7cbca3556c2dfae62aafa7015f99de1b8f5', q: '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb', k: 'AMM', inv: 1, u: 'USDT' },
  '0x0049f7cbca3556c2dfae62aafa7015f99de1b8f5': { m: '0x0021f5cc862ebb0252ba209266f2fabbc7592e83', t: '0x0049f7cbca3556c2dfae62aafa7015f99de1b8f5', q: '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb', k: 'AMM', u: 'QUAI' },
  '0x002b2596ecf05c93a31ff916e8b456df6c77c750': { m: '0x001f91029df78af6d13cbffa8724f1b2718da3f1', t: '0x002b2596ecf05c93a31ff916e8b456df6c77c750', q: '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb', k: 'AMM', u: 'QUAI' },
};
const WQI_A = '0x002b2596ecf05c93a31ff916e8b456df6c77c750';

// QOGE Fuel trades in its own V2 pool (Quainance router), which the explorer and the Quainance site do not index yet.
// Price, liquidity and market cap are read straight from the pool on chain.
const FUEL = { a: '0x001d13a75728b29cc0b76e7cb7f1dd86ed95dba9', pool: '0x005b56252777f1585c16c24b9e61e85f443efc29', wq: '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb' };
const RPC = 'https://rpc.quai.network/cyprus1';
async function qcall(to, data, ms = 6000) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(ms),
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'quai_call', params: [{ to, data }, 'latest'] }) });
  const j = await r.json();
  if (!j.result || j.result === '0x') throw new Error('rpc ' + (j.error && j.error.message || 'empty'));
  return j.result;
}
// Fuel stays listed in the screener like every other Quai token (the Fuel page itself is hidden since 2026-12-21).
export const FUEL_ON = true;

export async function fuelPool(call = qcall) {
  const [res, sup] = await Promise.all([call(FUEL.pool, '0x0902f1ac'), call(FUEL.a, '0x18160ddd')]);
  const h = res.slice(2), r0 = BigInt('0x' + h.slice(0, 64)), r1 = BigInt('0x' + h.slice(64, 128));   // token0 = Fuel, token1 = WQUAI
  return { fuel: Number(r0) / 1e18, quai: Number(r1) / 1e18, supply: Number(BigInt(sup)) / 1e18 };
}
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// one reference point to turn block numbers into dates (QOGE creation: block 10104162 at 1789445523)
const REF_BLOCK = 10104162, REF_TS = 1789445523;

async function getJSON(url, ms = 8000) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(r.status + ' ' + url.split('?')[0]);
  return r.json();
}

// get(url) is injectable so the same code can be tested elsewhere
const supOf = x => { const v = x && Number(x.total_supply) / 10 ** (Number(x.decimals) || 18); return isFinite(v) && v > 0 ? Number(v.toPrecision(8)) : null; };
// Hard caps written in a contract that the explorer cannot see
const MAXSUP = { '0x001d13a75728b29cc0b76e7cb7f1dd86ed95dba9': 21024000 };   // Fuel v2: 21,024,000 from mining, nothing else
export async function build(get = getJSON, pool = fuelPool) {
  const errors = [];
  // Every ERC-20 on Quai: read the explorer's token list page by page (200 per page, 4 pages at a time)
  // until a page comes back short. Capped at 30 pages (6,000 tokens) to stay inside the function time.
  async function allTokenPages() {
    const out = [];
    for (let o = 0; o < 6000; o += 800) {
      const batch = await Promise.all([0, 200, 400, 600].map(d => get(`${EXP}/tokens?limit=200&offset=${o + d}&type=ERC20&sortBy=HOLDER_COUNT&order=DESC`)
        .catch(e => { errors.push('tokens ' + (o + d) + ': ' + e.message); return null; })));
      out.push(...batch);
      if (batch.some(l => !l || !Array.isArray(l.items) || l.items.length < 200)) break;
    }
    return out;
  }
  const [lists, stats, vol] = await Promise.all([
    allTokenPages(),
    get(`${EXP}/stats/overview`, 5000).catch(e => { errors.push('stats: ' + e.message); return null; }),
    get(`${QNC}/trade-zone/volumes?interval=900`, 8000).catch(e => { errors.push('volumes: ' + e.message); return null; }),
  ]);
  const fp = FUEL_ON ? await pool().catch(e => { errors.push('fuel pool: ' + e.message); return null; }) : null;
  const items = [];
  const seen = new Set();
  for (const l of lists) for (const x of (l && l.items) || []) { const a = lc(x.contract_address); if (!seen.has(a)) { seen.add(a); items.push(x); } }
  if (!items.length) throw new Error('no_tokens');

  const wqi = items.find(x => lc(x.contract_address) === '0x002b2596ecf05c93a31ff916e8b456df6c77c750');
  const quaiUsd = stats && Number(stats.quaiPrice) > 0 ? Number(stats.quaiPrice) : null;
  const qiUsd = stats && Number(stats.qiPrice) > 0 ? Number(stats.qiPrice) : wqi && Number(wqi.price_usd) > 0 ? Number(wqi.price_usd) : null;
  const head = stats && stats.head ? Number(stats.head.height) : null;
  const headTs = stats && stats.head && stats.head.timestamp ? Date.parse(stats.head.timestamp) / 1000 : Date.now() / 1000;
  const secPerBlock = head && head > REF_BLOCK ? (headTs - REF_TS) / (head - REF_BLOCK) : 5.1;
  const blockTime = b => b ? Math.round(headTs - (head ? (head - b) * secPerBlock : 0)) : null;

  // markets from Quainance: index by market (pool) address and by token
  const vd = vol && (vol.data || vol);
  const byMarket = {}, byToken = {};
  for (const m of (vd && vd.marketVolumes) || []) {
    const quoteUsd = lc(m.quoteToken) === '0x002b2596ecf05c93a31ff916e8b456df6c77c750' ? qiUsd : quaiUsd;
    const v = Number(m.quoteVolume24h || 0) / 1e18;
    const rec = { m: lc(m.marketAddress), q: lc(m.quoteToken), k: m.kind === 'CURVE' ? 'CURVE' : 'AMM',
      v: quoteUsd ? v * quoteUsd : null, pc: m.priceChange24hPercent != null ? Number(m.priceChange24hPercent) : null,
      sp: (m.sparkline24h || []).map(p => p[1]), last: m.latestBuyTimestamp || null };
    byMarket[lc(m.marketAddress)] = rec;
    const t = lc(m.token);
    (byToken[t] = byToken[t] || []).push(rec);
  }

  const out = [];
  for (const x of items) {
    const a = lc(x.contract_address);
    const isWquai = a === '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb';
    const price = x.price_usd != null ? Number(x.price_usd) : isWquai ? quaiUsd : lc(x.contract_address) === WQI_A ? qiUsd : null;   // wrapped QUAI = QUAI, wrapped Qi = Qi
    const mk = x.market || null;
    const hold = Number(x.holder_count) || 0;
    if (price == null && hold < 1) continue;           // empty contracts only; every token with a holder is listed (new launches too)
    if (/-V2$/i.test(x.symbol || '') || /\bLP\b/.test(x.name || '')) continue;   // pool shares (UNI-V2, QNCE-V2), not tokens
    const ver = VERIFIED[a] ? 1 : 0;
    const copy = !ver && GUARDED[norm(x.symbol)] ? 1 : 0;
    const mv = (mk && byMarket[lc(mk.marketAddress)]) || null;
    const vAll = (byToken[a] || []).reduce((s, r) => s + (r.v || 0), 0);
    const liq = mk && mk.liquidityUsd != null ? Number(mk.liquidityUsd) : null;
    // 24h change. The explorer gives it in dollars, so a token without a single trade "falls" exactly as much as QUAI.
    // We show it only when the token really traded in 24h (or for wrapped QUAI / Qi, which ARE the QUAI / Qi price).
    const traded24 = (byToken[a] || []).some(r => r.v > 0);
    const kind = ver ? VERIFIED[a].kind : null;
    const usdCh = x.market_cap_growth_24h != null ? Number(x.market_cap_growth_24h) : null;
    const ch = kind === 'wrapped' ? usdCh : kind === 'bridged' ? null : traded24 ? usdCh : null;
    const pairCh = traded24 && mv && mv.pc != null ? Math.round(mv.pc * 100) / 100 : null;   // change against its pair (QUAI / Qi)
    // quick risk hint
    const why = [];
    if (copy) why.push('copy');
    if (price == null) why.push('nomarket');
    else if (mk && mk.phase && mk.phase !== 'amm') why.push('curve');
    else if (liq != null && liq < 300) why.push('liq_tiny');
    else if (liq != null && liq < 2000) why.push('liq_small');
    else if (liq == null) why.push('liq_unknown');       // priced by an old pool we cannot measure
    if (hold < 30) why.push('few_holders');
    // wrapped / bridged system tokens are fine. A verified project token (QOGE too) gets the same rules as everyone:
    // "verified" only means "this is the original contract", not "low risk".
    const sys = ver && VERIFIED[a].kind !== 'project';
    if (sys) why.length = 0;
    const r = sys ? 'ok' : copy || why.includes('liq_tiny') ? 'bad' : why.some(w => w === 'liq_small' || w === 'liq_unknown' || w === 'few_holders' || w === 'nomarket') ? 'warn'
      : why.includes('curve') ? 'info' : 'ok';
    // which market to draw: system pool, the explorer's Quainance pool, or the busiest Quainance-indexed market of the token
    let chart = SYS_CHART[a] || null;
    if (!chart && mk && mk.source === 'quainance' && mk.marketAddress && mk.quoteAddress)
      chart = { m: lc(mk.marketAddress), t: a, q: lc(mk.quoteAddress), k: mk.phase === 'amm' ? 'AMM' : 'CURVE', u: lc(mk.quoteAddress) === WQI_A ? 'Qi' : 'QUAI' };
    if (!chart && byToken[a]) {
      const best = byToken[a].slice().sort((x, y) => (y.v || 0) - (x.v || 0))[0];
      if (best && best.m) chart = { m: best.m, t: a, q: best.q, k: best.k, u: best.q === WQI_A ? 'Qi' : 'QUAI' };
    }
    out.push({
      c: chart,
      a, s: String(x.symbol || '').slice(0, 16), n: String(x.name || '').slice(0, 40), h: hold,
      p: price, mc: x.market_cap_usd != null ? Number(x.market_cap_usd) : null, ch,
      l: liq, v: vAll || (mv && mv.v) || 0, q: mk ? mk.quoteSymbol || null : null,
      ph: mk ? mk.phase || null : null, src: mk ? mk.source || null : null, m: mk ? lc(mk.marketAddress) || null : null,
      qt: mk ? lc(mk.quoteAddress) || null : null,
      pc: pairCh, cl: kind === 'wrapped' ? usdCh : pairCh,   // list column: change against its pair (matches the 24h line)
      sp: traded24 && mv ? mv.sp : null, last: mv ? mv.last : null, tr: traded24 ? 1 : 0,
      t24: Number(x.transfers_24h) || 0, b: Number(x.created_at_block) || null, ts: blockTime(Number(x.created_at_block)),
      cr: lc(x.creator_address) || null, icon: x.icon_url ? 'https://explorer.qu.ai' + x.icon_url : null,
      ver, vk: ver ? VERIFIED[a].kind : null, copy, r, why,
      sup: supOf(x),
    });
  }
  // QOGE Fuel: on-chain pool numbers (added even when the explorer skips it for having few holders)
  if (FUEL_ON && fp && fp.fuel > 0 && quaiUsd) {
    const ex = items.find(x => lc(x.contract_address) === FUEL.a) || {};
    const p = fp.quai / fp.fuel * quaiUsd, l = Math.round(2 * fp.quai * quaiUsd);
    const hold = Number(ex.holder_count) || 0;
    const why = l < 300 ? ['liq_tiny'] : l < 2000 ? ['liq_small'] : [];
    if (hold && hold < 30) why.push('few_holders');
    const rec = {
      c: { m: FUEL.pool, t: FUEL.a, q: FUEL.wq, k: 'FUEL', u: 'QUAI' }, a: FUEL.a, s: 'FUEL', n: 'QOGE Fuel', h: hold, p, mc: Math.round(p * fp.supply), ch: null,
      l, v: 0, q: 'WQUAI', ph: 'amm', src: 'qoge', m: FUEL.pool, qt: FUEL.wq, pc: null, cl: null, sp: null, last: null, tr: 0,
      t24: Number(ex.transfers_24h) || 0, b: Number(ex.created_at_block) || null, ts: ex.created_at_block ? blockTime(Number(ex.created_at_block)) : Date.parse('2026-12-20T07:06:35Z') / 1000,
      cr: lc(ex.creator_address) || null, icon: 'https://www.qoge.fun/fuel/logo-64.png',
      ver: 1, vk: 'project', copy: 0, r: why.includes('liq_tiny') ? 'bad' : why.length ? 'warn' : 'ok', why,
      pool: { fuel: Math.round(fp.fuel), quai: Math.round(fp.quai * 100) / 100 }, sup: fp.supply || supOf(ex),
    };
    const k = out.findIndex(t => t.a === FUEL.a);
    if (k >= 0) out[k] = { ...out[k], ...rec, h: rec.h || out[k].h }; else out.push(rec);
  }
  for (const hid of ['0x0063269abdc50e2d838606df54460dd4156beac2', ...(FUEL_ON ? [] : [FUEL.a])]) { const i1 = out.findIndex(t => t.a === hid); if (i1 >= 0) out.splice(i1, 1); }   // Fuel v1 retired; Fuel v2 hidden while FUEL_ON is false   // Fuel v1 was replaced by v2 on 2026-12-20
  out.sort((x, y) => (y.l || 0) - (x.l || 0) || y.h - x.h);
  const now = Date.now() / 1000;
  const traded = out.filter(t => t.p != null);
  const res = {
    updatedAt: new Date().toISOString(), quaiUsd, qiUsd, errors,
    stats: {
      tokens: items.length, listed: out.length, traded: traded.length,
      liquidity: Math.round(traded.reduce((s, t) => s + (t.l || 0), 0)),
      volume24h: Math.round(traded.reduce((s, t) => s + (t.v || 0), 0) * 100) / 100,
      new7d: out.filter(t => t.ts && now - t.ts < 7 * 86400).length,
      active24h: out.filter(t => t.tr).length,
    },
    tokens: out,
  };
  res.stats.pulse = pulseOf(res.stats, out);
  return res;
}

// Market pulse 0..100 for the Screener header: how busy Quai trading is right now. It is our own simple index:
//   30% breadth (share of tokens traded in 24h that went up against their pair), 25% how many tokens traded in 24h
//   (20 or more = full), 30% turnover (24h volume / pool liquidity, 20% or more = full), 15% launches (10+ new in 7 days = full).
export function pulseOf(st, toks) {
  const moved = toks.filter(t => t.tr && t.cl != null), up = moved.filter(t => t.cl > 0.05).length;
  const breadth = (up + 2.5) / (moved.length + 5);   // smoothed toward 50%, so one or two trades do not swing it
  const act = Math.min(1, (st.active24h || 0) / 20);
  const turn = st.liquidity > 0 ? Math.min(1, st.volume24h / st.liquidity / 0.2) : 0;
  const launch = Math.min(1, (st.new7d || 0) / 10);
  return Math.round(100 * (0.3 * breadth + 0.25 * act + 0.3 * turn + 0.15 * launch));
}

// Price history of one market from Quainance (only periods with trades). Prices are in the quote token (QUAI or Qi).
//   GET /api/rug?chart=<token>&m=<market>&q=<quote>&k=AMM|CURVE&i=<seconds>
export const INTERVALS = [900, 3600, 14400, 86400];
export async function candles({ token, market, quote, kind, interval, count = 300 }, get = getJSON) {
  if (kind === 'FUEL') return fuelCandles({ interval, count });
  const now = Math.floor(Date.now() / 1000);
  const j = await get(`${QNC}/trade-zone/history?marketAddress=${market}&token=${token}&quoteToken=${quote}&kind=${kind}&interval=${interval}&before=${now}&count=${count}`, 8000);
  const list = (j && j.payload && j.payload.data && j.payload.data.candles) || [];
  const c = list.map(x => [Number(x.timestamp), Number(x.openPriceQuoteE12) / 1e12, Number(x.highPriceQuoteE12) / 1e12,
    Number(x.lowPriceQuoteE12) / 1e12, Number(x.closePriceQuoteE12) / 1e12, Math.round(Number(x.quoteVolume || 0) / 1e14) / 1e4])
    .filter(x => x[0] > 0 && x[4] > 0).sort((x, y) => x[0] - y[0]);
  return { token, market, quote, kind, interval, candles: c };
}

// 30-day mini charts for the list: 4-hour closes (181 points), forward-filled over hours without trades.
//   GET /api/rug?sparks=<token,token,…> (max 40)  -> { days, sp: { token: [30 closes] | null }, lt: { token: last trade day } }   (edge-cached 1 h)
// The token list is rebuilt from the explorer at most once per 2 min per warm function instance.
// ---------- Redis (Upstash REST): ready-made mini charts per token + the last good token list ----------
const ENV = (typeof process !== 'undefined' && process.env) || {};
const R_URL = (ENV.KV_REST_API_URL || ENV.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const R_TOK = ENV.KV_REST_API_TOKEN || ENV.UPSTASH_REDIS_REST_TOKEN || '';
async function rcmd(cmd, ms = 2500) {
  if (!R_URL || !R_TOK) return null;
  try {
    const r = await fetch(R_URL, { method: 'POST', headers: { authorization: 'Bearer ' + R_TOK, 'content-type': 'application/json' }, body: JSON.stringify(cmd), signal: AbortSignal.timeout(ms) });
    const j = await r.json(); return j.result ?? null;
  } catch (e) { return null; }
}
async function rpipe(cmds) {
  if (!R_URL || !R_TOK || !cmds.length) return;
  try { await fetch(R_URL + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + R_TOK, 'content-type': 'application/json' }, body: JSON.stringify(cmds), signal: AbortSignal.timeout(3000) }); } catch (e) {}
}
// last good ?list=1 answer: { t: ms, v: list }
export async function listFromCache() { const v = await rcmd(['GET', 'scr:list']); try { return v ? JSON.parse(v) : null; } catch (e) { return null; } }
export async function listToCache(v) { if (v && Array.isArray(v.tokens)) { await rcmd(['SET', 'scr:list', JSON.stringify({ t: Date.now(), v }), 'EX', '172800'], 4000); await histAdd(v); } }

// History of the header numbers (one point per ~5 min, kept 31 days) for the Screener's market chart and 24h changes.
// Point = [unix s, liquidity $, volume 24h $, tokens listed, QUAI $, pulse]. Redis sorted set scr:hist, score = time.
async function histAdd(v) {
  const s = v.stats || {}, t = Math.floor(Date.now() / 1000);
  if (!s.liquidity) return;
  if ((await rcmd(['SET', 'scr:hist:lock', '1', 'NX', 'EX', '270'])) !== 'OK') return;
  const pt = [t, s.liquidity, s.volume24h || 0, s.listed || 0, v.quaiUsd ? Math.round(v.quaiUsd * 1e7) / 1e7 : null, s.pulse ?? null];
  await rpipe([['ZADD', 'scr:hist', String(t), JSON.stringify(pt)], ['ZREMRANGEBYSCORE', 'scr:hist', '0', String(t - 31 * 86400)]]);
}
//   GET /api/rug?hist=1 -> { d1: 5-min points of the last 24 h, d7: hourly points of 7 days, d30: 4-hourly points of 30 days }
export async function histGet() {
  const now = Math.floor(Date.now() / 1000);
  const raw = await rcmd(['ZRANGEBYSCORE', 'scr:hist', String(now - 30 * 86400), '+inf'], 4000) || [];
  const pts = raw.map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean).sort((a, b) => a[0] - b[0]);
  const thin = (from, step) => { const m = new Map(); for (const p of pts) if (p[0] >= from) m.set(Math.floor(p[0] / step), p); return [...m.values()]; };
  return { now, d1: pts.filter(p => p[0] >= now - 86400), d7: thin(now - 7 * 86400, 3600), d30: thin(now - 30 * 86400, 14400) };
}

let LIST_MEMO = null;
async function listCached(get, listUrl) {
  if (LIST_MEMO && Date.now() - LIST_MEMO.t < 120000) return LIST_MEMO.v;
  let v = null;
  if (listUrl) v = await get(listUrl, 6000).catch(() => null);   // our own CDN-cached ?list=1: ~0.3 s instead of ~3.5 s
  if (!v || !Array.isArray(v.tokens)) v = await build(get);
  LIST_MEMO = { t: Date.now(), v };
  return v;
}
export async function sparks(tokens, get = getJSON, listUrl = null) {
  const list = await listCached(get, listUrl);
  const by = {}; for (const t of list.tokens) by[t.a] = t;
  const day = 86400, STEP = 14400, end = Math.floor(Date.now() / 1000 / STEP) * STEP, start = end - 30 * day;
  const out = {}, lt = {}, fail = [], queue = tokens.filter(a => by[a] && by[a].c);
  for (const a of tokens) out[a] = null;
  // ready-made charts from Redis: one per token and 4-hour bucket, so ANY batch is assembled from the cache
  const key = a => 'scr:sp:' + end + ':' + a;
  const hit = queue.length ? await rcmd(['MGET', ...queue.map(key)]) : null;
  const todo = [], done = [];
  queue.forEach((a, j) => {
    const v = Array.isArray(hit) ? hit[j] : null;
    if (v) { try { const o = JSON.parse(v); out[a] = o.s || null; if (o.lt) lt[a] = o.lt; return; } catch (e) {} }
    todo.push(a);
  });
  let i = 0;
  async function worker() {
    while (i < todo.length) {
      const a = todo[i++], c = by[a].c;
      try {
        const q = { token: c.t, market: c.m, quote: c.q, kind: c.k, interval: STEP, count: 200 };
        const r = await candles(q, get).catch(() => new Promise(ok => setTimeout(ok, 400)).then(() => candles(q, get)));
        let cs = r.candles; if (!cs.length) { done.push(a); continue; }
        lt[a] = cs[cs.length - 1][0];
        if (c.inv) cs = cs.map(x => [x[0], 1 / x[1], 1 / x[3], 1 / x[2], 1 / x[4], x[5]]);
        const series = []; let k = 0, last = null;
        while (k < cs.length && cs[k][0] < start) { last = cs[k][4]; k++; }
        for (let d = start; d <= end; d += STEP) {
          while (k < cs.length && cs[k][0] <= d) { last = cs[k][4]; k++; }
          series.push(last);
        }
        const first = series.findIndex(v => v != null);
        out[a] = first < 0 ? null : series.map(v => v == null ? null : Number(v.toPrecision(4)));
        done.push(a);
      } catch (e) { fail.push(a); }
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, todo.length) }, worker));
  // keep what we just built until the next 4-hour bucket (+1 h of slack)
  await rpipe(done.map(a => ['SET', key(a), JSON.stringify({ s: out[a], lt: lt[a] || null }), 'EX', String(STEP + 3600)]));
  return { days: 30, step: STEP, start, sp: out, lt, fail, cached: queue.length - todo.length };
}

// Token page extras: recent trades, holders, price changes.
//   GET /api/rug?info=<token>&m=<market>&t=<chartToken>&q=<quote>&k=AMM|CURVE[&inv=1]   (edge-cached 2 min)
// Trades = transfers in/out of the market contract, matched by tx: token leaves the pool + quote enters = buy, etc.
const BURN = new Set(['0x0000000000000000000000000000000000000000', '0x000000000000000000000000000000000000dead']);
// Addresses that hold tokens forever (contracts with no way to send them out). They count as burned-like: out of circulation.
// Per token: the Fuel reactors keep $QOGE forever (they do sell their Fuel, so Fuel held there is NOT locked).
const LOCKED_BY = {
  '0x0048848ca70ea1560577b4725a84b23b6bc589e2': new Map([['0x0011bb45a9e31d06bf2c842e3ae29905aee02d62', 'Fuel Reactor v1'], ['0x0039862c66e4b2c89f0463087462db793be2853b', 'Fuel Reactor v2']]),
};
// Links checked by hand (shown as verified). Everything else comes from the token's own metadata.
const LINKS = {
  '0x0048848ca70ea1560577b4725a84b23b6bc589e2': { web: 'https://www.qoge.fun', x: 'https://x.com/QOGEofficial', tg: 'https://t.me/QOGEofficial', dc: 'https://discord.gg/YgM6HKaQzG' },
  '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb': { web: 'https://qu.ai', x: 'https://x.com/QuaiNetwork' },
  '0x002b2596ecf05c93a31ff916e8b456df6c77c750': { web: 'https://qu.ai', x: 'https://x.com/QuaiNetwork' },
};
// ---- Social links from the token itself: explorer website/description, the name, and the contractURI JSON (IPFS) ----
const SOC = [
  ['x', /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?!i\/|intent|share|home|search)([A-Za-z0-9_]{1,15})\/?(?:[?#].*)?$/i, h => 'https://x.com/' + h],
  ['tg', /^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/(\+?[A-Za-z0-9_\/-]{3,64})\/?(?:[?#].*)?$/i, h => 'https://t.me/' + h],
  ['dc', /^(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord\.com\/invite)\/([A-Za-z0-9-]{2,32})\/?(?:[?#].*)?$/i, h => 'https://discord.gg/' + h],
  ['gh', /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]{1,64}(?:\/[A-Za-z0-9_.-]{1,100})?)\/?(?:[?#].*)?$/i, h => 'https://github.com/' + h],
];
function normLink(v, hint) {
  if (typeof v !== 'string') return null;
  let x = v.trim(); if (!x || x.length > 200) return null;
  for (const [k, re, mk] of SOC) { const m = x.match(re); if (m) return [k, mk(m[1])]; }
  if (hint === 'x' && /^@?[A-Za-z0-9_]{1,15}$/.test(x)) return ['x', 'https://x.com/' + x.replace(/^@/, '')];
  if (hint === 'tg' && /^@?[A-Za-z0-9_]{4,32}$/.test(x)) return ['tg', 'https://t.me/' + x.replace(/^@/, '')];
  if (/^https?:\/\/[^\s"'<>]+$/i.test(x) || (hint === 'web' && /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s"'<>]*)?$/i.test(x))) {
    const u = /^https?:/i.test(x) ? x : 'https://' + x;
    try { const p = new URL(u); if (!/^https?:$/.test(p.protocol)) return null; if (/ipfs|nft-media|quaiscan|explorer\.qu\.ai/i.test(p.hostname)) return null; return ['web', p.href]; } catch (e) { return null; }
  }
  return null;
}
function linksFrom(obj, out = {}, depth = 0) {
  if (!obj || depth > 3) return out;
  const hintOf = k => /^(twitter|x|x_handle|twitter_handle)$/i.test(k) ? 'x' : /^(telegram|tg)$/i.test(k) ? 'tg' : /^(discord)$/i.test(k) ? 'dc' : /^(github)$/i.test(k) ? 'gh' : /^(website|web|site|url|external_link|external_url|homepage)$/i.test(k) ? 'web' : null;
  if (Array.isArray(obj)) { for (const v of obj) { if (typeof v === 'string') { const n = normLink(v); if (n && !out[n[0]]) out[n[0]] = n[1]; } else linksFrom(v, out, depth + 1); } return out; }
  if (typeof obj === 'object') for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string') { const h = hintOf(k); if (h || /link|social|url/i.test(k)) { const n = normLink(v, h); if (n && !out[n[0]]) out[n[0]] = n[1]; } }
    else if (v && typeof v === 'object') linksFrom(v, out, depth + 1);
  }
  return out;
}
function linksInText(t, out = {}) {
  for (const m of String(t || '').matchAll(/(?:https?:\/\/)?(?:www\.)?(?:x\.com|twitter\.com|t\.me|discord\.gg|github\.com)\/[^\s"'<>)\]]+|https?:\/\/[^\s"'<>)\]]+|\b(?:[a-z0-9-]+\.)+(?:com|io|xyz|fun|ai|app|net|org|finance|money|meme|site|online)\b/gi)) {
    const n = normLink(m[0].replace(/[.,;]+$/, ''), 'web'); if (n && !out[n[0]]) out[n[0]] = n[1];
  }
  return out;
}
const IPFS_GW = ['https://ipfs.io/ipfs/', 'https://w3s.link/ipfs/', 'https://gateway.pinata.cloud/ipfs/', 'https://dweb.link/ipfs/'];
async function metaJSON(uri) {
  if (!uri || typeof uri !== 'string') return null;
  if (uri.startsWith('data:application/json')) { try { const b = uri.split(',')[1] || ''; return JSON.parse(uri.includes(';base64,') ? atob(b) : decodeURIComponent(b)); } catch (e) { return null; } }
  const urls = uri.startsWith('ipfs://') ? IPFS_GW.map(g => g + uri.slice(7).replace(/^ipfs\//, '')) : /^https:\/\//.test(uri) ? [uri] : [];
  for (const u of urls) {
    try { const r = await fetch(u, { signal: AbortSignal.timeout(3500), headers: { accept: 'application/json' } }); if (!r.ok) continue;
      const t = await r.text(); if (t.length > 200000) continue; return JSON.parse(t); } catch (e) {}
  }
  return null;
}
// Collected links are cached in Redis for 7 days (1 day when nothing was found).
async function tokenLinks(a, tt) {
  const key = 'scr:links2:' + a;
  try { const c = await rcmd(['GET', key], 1500); if (c) return JSON.parse(c); } catch (e) {}
  const out = {};
  // 1) Quainance: links the token's creator added on its Trade Zone page ("Add token links")
  try {
    const r = await fetch(`${QNC}/admin/token-socials?token=${a}`, { signal: AbortSignal.timeout(3500), headers: { accept: 'application/json' } });
    if (r.ok) { const j = await r.json(); const L = j && j.record && j.record.links;
      if (L && typeof L === 'object') { for (const [k, v] of Object.entries(L)) { const n = normLink(v, /twitter|^x$/i.test(k) ? 'x' : /telegram/i.test(k) ? 'tg' : /discord/i.test(k) ? 'dc' : /github/i.test(k) ? 'gh' : 'web'); if (n && !out[n[0]]) out[n[0]] = n[1]; }
        if (Object.keys(out).length) out._src = 'quainance'; } }
  } catch (e) {}
  // 2) the token itself: explorer website / description, the name, the contractURI JSON
  if (tt) { if (tt.website) { const n = normLink(tt.website, 'web'); if (n) out[n[0]] = n[1]; } linksInText(tt.description, out); linksInText(String(tt.name || '').match(/\[([^\]]+)\]/)?.[1], out);
    const j = await metaJSON(tt.contract_uri).catch(() => null);
    if (j) { linksFrom(j, out); linksInText(j.description, out); out._d = typeof j.description === 'string' ? j.description.slice(0, 280) : undefined; } }
  try { await rcmd(['SET', key, JSON.stringify(out), 'EX', String(Object.keys(out).some(k => k[0] !== '_') ? 7 * 86400 : 86400)], 1500); } catch (e) {}
  return out;
}
export async function info({ a, m, t, q, k, inv }, get = getJSON) {
  const LOCKED = LOCKED_BY[lc(a)] || new Map();
  const [tok, tr, hc] = await Promise.all([
    get(`${EXP}/token/${a}`, 8000).catch(() => null),
    m ? get(`${EXP}/address/${m}/token-transfers?limit=100`, 8000).catch(() => null) : null,
    m ? candles({ token: t, market: m, quote: q, kind: k, interval: 3600, count: 200 }, get).then(r => r.candles)
      .catch(() => candles({ token: t, market: m, quote: q, kind: k, interval: 3600, count: 120 }, get).then(r => r.candles)).catch(() => null) : null,
  ]);
  const out = { a, holders: null, trades: null, ch: null, stats: null };
  const dec = tok && tok.token && Number(tok.token.decimals) || 18;
  const pool = lc(tok && tok.marketStats && tok.marketStats.market && tok.marketStats.market.marketAddress) || lc(m);
  const creator = lc(tok && tok.token && tok.token.creator_address);
  if (tok && Array.isArray(tok.holders)) {
    const list = tok.holders.map(h => {
      const ad = lc(h.address);
      const tag = ad === pool || ad === lc(m) ? 'pool' : BURN.has(ad) ? 'burn' : LOCKED.has(ad) ? 'lock' : ad === creator ? 'creator' : '';
      return [ad, Number(h.percentage) || 0, tag];
    });
    const people = list.filter(h => h[2] !== 'pool' && h[2] !== 'burn' && h[2] !== 'lock');
    out.holders = {
      n: tok.token.holder_count, top: list.slice(0, 10),
      top10: Math.round(people.slice(0, 10).reduce((s, h) => s + h[1], 0) * 10) / 10,
      max: people.length ? people[0][1] : null,
      pool: list.filter(h => h[2] === 'pool').reduce((s, h) => s + h[1], 0) || null,
      burn: list.filter(h => h[2] === 'burn').reduce((s, h) => s + h[1], 0) || null,
      creator: (list.find(h => h[2] === 'creator') || [])[1] ?? null,
    };
  }
  if (tok && tok.token) {
    // Supply: total from the contract; burned = 0x0 / dEaD; locked = contracts that can never move tokens out.
    // Circulating is an ESTIMATE (total − burned − locked); team wallets or vesting cannot be told apart on chain.
    const tt = tok.token, total = Number(tt.total_supply) / 10 ** dec;
    const all = Array.isArray(tok.holders) ? tok.holders : [];
    const sumOf = f => total * all.filter(h => f(lc(h.address))).reduce((x, h) => x + (Number(h.percentage) || 0), 0) / 100;   // explorer % of total supply
    const burned = sumOf(ad => BURN.has(ad)), locked = sumOf(ad => LOCKED.has(ad)), inPool = pool ? sumOf(ad => ad === pool || ad === lc(m)) : 0;
    const big = all.length && all.length >= (Number(tt.holder_count) || 0);   // the explorer sent every holder: sums are complete
    out.supply = isFinite(total) && total > 0 ? {
      total, burned, locked, pool: inPool, circ: Math.max(0, total - burned - locked), complete: !!big, max: MAXSUP[lc(a)] || null,
      lockNames: all.filter(h => LOCKED.has(lc(h.address))).map(h => LOCKED.get(lc(h.address))),
    } : null;
    out.meta = {
      dec, creator: creator || null, block: tt.created_at_block ? Number(tt.created_at_block) : null, tx: tt.created_at_tx || null,
      links: null, verified: !!LINKS[lc(a)], desc: tt.description || null,
    };
    const found = LINKS[lc(a)] ? {} : await tokenLinks(lc(a), tt).catch(() => ({}));
    const L = Object.assign({}, found, LINKS[lc(a)] || {});
    if (L._d && !out.meta.desc) out.meta.desc = L._d;
    if (L._src) out.meta.src = L._src;
    delete L._d; delete L._src; out.meta.links = Object.keys(L).length ? L : null;
  }
  if (tr && Array.isArray(tr.items) && m) {
    const ML = lc(m), T = lc(t), Q = lc(q), by = new Map();
    for (const x of tr.items) {
      const ta = lc(x.token_address); if (ta !== T && ta !== Q) continue;
      const h = x.tx_hash; if (!by.has(h)) by.set(h, { ts: Math.floor(Date.parse(x.timestamp) / 1000), h, tIn: 0, tOut: 0, qIn: 0, qOut: 0, w: null });
      const r = by.get(h), v = Number(x.value) / 10 ** (Number(x.token_decimals) || 18), from = lc(x.from_addr), to = lc(x.to_addr);
      if (ta === T) { if (to === ML) { r.tIn += v; r.w = r.w || from; } if (from === ML) { r.tOut += v; r.w = to; } }
      else { if (to === ML) r.qIn += v; if (from === ML) r.qOut += v; }
    }
    let rows = [];
    for (const r of by.values()) {
      let side = null;
      if (r.tOut > 0 && r.qIn > 0) side = 'b'; else if (r.tIn > 0 && r.qOut > 0) side = 's';
      else if (r.tIn > 0 && r.qIn > 0) side = 'add'; else if (r.tOut > 0 && r.qOut > 0) side = 'rem';
      else if (r.tOut > 0) side = 'b'; else if (r.tIn > 0) side = 's';   // curve markets pay in native QUAI (not a token transfer)
      if (!side) continue;
      let amt = side === 'b' || side === 'rem' ? r.tOut : r.tIn, qv = side === 'b' || side === 'add' ? r.qIn : r.qOut;
      // inv: the chart token is the quote of the page token (WQUAI in the USDT/WQUAI pool) -> swap roles
      if (inv) { if (side === 'b') side = 's'; else if (side === 's') side = 'b'; const z = amt; amt = qv; qv = z; }
      rows.push([r.ts, side, Number(amt.toPrecision(6)), qv ? Number(qv.toPrecision(6)) : null, r.w, r.h]);
    }
    rows.sort((x, y) => y[0] - x[0]);
    out.trades = rows.slice(0, 40);
    const now = Date.now() / 1000, d1 = rows.filter(r => now - r[0] < 86400 && (r[1] === 'b' || r[1] === 's'));
    out.stats = { b24: d1.filter(r => r[1] === 'b').length, s24: d1.filter(r => r[1] === 's').length,
      makers24: new Set(d1.map(r => r[4])).size, rem30: rows.filter(r => r[1] === 'rem' && now - r[0] < 30 * 86400).length,
      more: !!tr.hasMore };
  }
  if (hc && hc.length) {
    let cs = hc; if (inv) cs = cs.map(x => [x[0], 1 / x[1], 1 / x[3], 1 / x[2], 1 / x[4], x[5]]);
    const now = Date.now() / 1000, last = cs[cs.length - 1][4];
    const at = s => { let v = null; for (const c of cs) { if (c[0] <= now - s) v = c[4]; else break; } return v; };
    const f = s => { const p = at(s); return p ? Math.round((last / p - 1) * 1000) / 10 : null; };
    out.ch = { h1: f(3600), h6: f(6 * 3600), h24: f(86400), d7: f(7 * 86400) };
    // no candle older than the window = the token is younger than that; changes stay null
  }
  return out;
}


// ---------- QOGE Fuel price history straight from the chain ----------
// The Fuel/WQUAI pool is not indexed by Quainance yet, so its candles are built from the pool's own Sync events
// (reserves after every swap / liquidity change). Points are kept in Redis (scr:fuel:pts) and topped up
// incrementally, so each call reads only the new blocks.
const SYNC = '0x1c411e9a96e071241c2f21f7726b17ae89e3cab4c78be50e062b03a9fffbbad1';
const FUEL_KEY = 'scr:fuel2:pts';   // v2 pool (the v1 points lived in scr:fuel:pts)
async function rpc(method, params, ms = 8000) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(ms),
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error('rpc ' + method + ': ' + (j.error.message || 'error'));
  return j.result;
}
function findTs(o, d = 0) {   // the block timestamp lives in different places in Quai block JSON
  if (!o || typeof o !== 'object' || d > 3) return null;
  if (o.timestamp != null) { const v = Number(o.timestamp); if (v > 0) return v; }
  for (const k of ['woHeader', 'header', 'wo', 'woBody']) { const v = findTs(o[k], d + 1); if (v) return v; }
  return null;
}
const hex = n => '0x' + Number(n).toString(16);
export async function fuelPoints(call = rpc, cache = { get: async () => rcmd(['GET', FUEL_KEY]), set: async v => rcmd(['SET', FUEL_KEY, v, 'EX', '2592000']) }) {
  let st = null; try { st = JSON.parse((await cache.get()) || 'null'); } catch (e) {}
  if (!st || !Array.isArray(st.p)) st = { b: 0, p: [] };
  const head = Number(await call('quai_blockNumber', []));
  let from = st.b ? st.b + 1 : Math.max(0, head - 60000);   // first run: the last ~60k blocks (pool is younger)
  const logs = [], t0 = Date.now();
  // try the whole range at once; if the node refuses, split it. Stop after ~5 s and continue on the next call
  // (Vercel functions have a short time limit), progress is saved in Redis.
  let step = Math.max(1, head - from + 1), rounds = 0;
  while (from <= head && rounds < 60 && Date.now() - t0 < 5000) {
    const to = Math.min(head, from + step - 1);
    try {
      const l = await call('quai_getLogs', [{ address: FUEL.pool, topics: [SYNC], fromBlock: hex(from), toBlock: hex(to) }]);
      for (const x of l || []) logs.push(x);
      from = to + 1; rounds++;
    } catch (e) { if (step > 200) { step = Math.ceil(step / 4); continue; } throw e; }
  }
  // last Sync per block = the price at the end of that block
  const byBlock = new Map();
  for (const x of logs) {
    const d = String(x.data || '').slice(2); if (d.length < 128) continue;
    const r0 = Number(BigInt('0x' + d.slice(0, 64))) / 1e18, r1 = Number(BigInt('0x' + d.slice(64, 128))) / 1e18;
    if (r0 > 0 && r1 > 0) byBlock.set(Number(x.blockNumber), r1 / r0);   // token0 = Fuel, token1 = WQUAI: QUAI per Fuel
  }
  const blocks = [...byBlock.keys()].sort((a, b) => a - b).slice(-400);
  const ts = {};
  let k = 0;
  async function w() { while (k < blocks.length && Date.now() - t0 < 8000) { const b = blocks[k++]; try { ts[b] = findTs(await call('quai_getBlockByNumber', [hex(b), false], 4000)); } catch (e) {} } }
  await Promise.all([w(), w(), w(), w(), w(), w()]);
  let scannedOk = from - 1;
  for (const b of blocks) { if (ts[b]) st.p.push([ts[b], byBlock.get(b), b]); else { scannedOk = Math.min(scannedOk, b - 1); } }
  const seen = new Set(); st.p = st.p.filter(x => !seen.has(x[2]) && seen.add(x[2]));
  st.p.sort((a, b) => a[0] - b[0]); if (st.p.length > 20000) st.p = st.p.slice(-20000);
  st.b = Math.max(st.b || 0, scannedOk);
  await cache.set(JSON.stringify(st));
  return st.p;
}
export async function fuelCandles({ interval, count = 300 }, points = fuelPoints) {
  const pts = await points();
  const by = new Map();
  for (const [t, p] of pts) {
    const b = Math.floor(t / interval) * interval, c = by.get(b);
    if (!c) by.set(b, [b, p, p, p, p, 0]); else { c[2] = Math.max(c[2], p); c[3] = Math.min(c[3], p); c[4] = p; }
  }
  const candles = [...by.values()].sort((a, b) => a[0] - b[0]).slice(-count);
  return { token: FUEL.a, market: FUEL.pool, quote: FUEL.wq, kind: 'FUEL', interval, candles };
}

// ---------- Fuel dashboard events (fuelscan.exe on qoge.fun/fuel) ----------
// Scans the logs of the Fuel contracts once, then only the new blocks; progress and a compact summary live in Redis.
//   GET /api/rug?fuel=stats  ->  { head, blockTime, miners, minedLast24h, buybacks, skips, spends, swaps, retargets, … }
const FX = {
  fuel: '0x001d13a75728b29cc0b76e7cb7f1dd86ed95dba9', reactor: '0x0039862c66e4b2c89f0463087462db793be2853b',
  furnace: '0x005d29ab351b77aeb619b850de338a8acb1ae67d', pool: '0x005b56252777f1585c16c24b9e61e85f443efc29',
  MINED: '0x79fa442e5808074b7607cbc4ec9b33d02347838fcd0651e9b59bed9e0e517060', RETARGET: '0xc05ae6a03ac9ff37cc73bf782e9e4b79a5710b9e2151660207c867a5b2cf142a',
  SPENT: '0xe8591e9373e8c4801ffc5bb031277889e3e771aee8c55961028bfc65728c9ba9', BUY: '0x76d4b41d76d578e50c93ec772050faa2f9ebad9555476f02d532f1144e7260ee',
  SKIP: '0xb5f25efd8ca4d50461828b20887216e10923b5586f0f4cfe3ad2626256a3395c', SWAP: '0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822',
};
const FX_KEY = 'scr:fuel2:ev';
const wd = (d, i) => BigInt('0x' + (d.slice(2 + i * 64, 2 + (i + 1) * 64) || '0'));
const f18 = v => Number(v) / 1e18;
const tAddr = t => '0x' + String(t || '').slice(-40).toLowerCase();
export async function fuelEvents(call = rpc, cache = { get: async () => rcmd(['GET', FX_KEY]), set: async v => rcmd(['SET', FX_KEY, v, 'EX', '2592000'], 4000) }) {
  let st = null; try { st = JSON.parse((await cache.get()) || 'null'); } catch (e) {}
  if (!st || st.v !== 2) st = { v: 2, b: 0, miners: {}, mb: [], buy: [], skip: [], spent: [], swap: [], ret: [], ts: {}, n: { mined: 0, buy: 0, skip: 0, spent: 0, swap: 0 } };
  const t0 = Date.now(), head = Number(await call('quai_blockNumber', []));
  let from = st.b ? st.b + 1 : Math.max(0, head - 120000);
  const filters = [
    { address: FX.fuel, topics: [FX.MINED] }, { address: FX.fuel, topics: [FX.RETARGET] }, { address: FX.reactor }, { address: FX.furnace, topics: [FX.SPENT] }, { address: FX.pool, topics: [FX.SWAP] },
  ];
  let step = Math.max(1, head - from + 1), rounds = 0;
  while (from <= head && rounds < 40 && Date.now() - t0 < 6000) {
    const to = Math.min(head, from + step - 1);
    try {
      const all = [];
      for (const f of filters) { const l = await call('quai_getLogs', [{ ...f, fromBlock: hex(from), toBlock: hex(to) }]); for (const x of l || []) all.push(x); }
      for (const x of all) {
        const t = x.topics || [], d = String(x.data || '0x'), b = Number(x.blockNumber), tx = x.transactionHash;
        if (t[0] === FX.MINED) {
          const m = tAddr(t[1]); const r = st.miners[m] || [0, 0, 0]; r[0]++; r[1] = Math.max(r[1], b); r[2] += f18(wd(d, 1)); st.miners[m] = r;
          st.mb.push(b); st.n.mined++;
        } else if (t[0] === FX.RETARGET) st.ret.push({ b, tx, o: wd(d, 0).toString(), nw: wd(d, 1).toString(), el: Number(wd(d, 2)), ep: Number(wd(d, 3)) });
        else if (t[0] === FX.BUY) { st.buy.push({ b, tx, c: tAddr(t[1]), fs: f18(wd(d, 0)), qo: f18(wd(d, 1)), qs: f18(wd(d, 2)), qb: f18(wd(d, 3)), rw: f18(wd(d, 4)) }); st.n.buy++; }
        else if (t[0] === FX.SKIP) {
          const fs = wd(d, 0), ft = wd(d, 1), qs = wd(d, 2), qt = wd(d, 3), dev = (a, z) => z > 0n ? Number((a > z ? a - z : z - a) * 10000n / z) / 100 : 0;
          st.skip.push({ b, tx, c: tAddr(t[1]), fd: dev(fs, ft), qd: dev(qs, qt) }); st.n.skip++;
        } else if (t[0] === FX.SPENT) { st.spent.push({ b, tx, u: tAddr(t[1]), it: '0x…' + String(t[2] || '').slice(-8), a: f18(wd(d, 0)), bn: f18(wd(d, 1)), r: f18(wd(d, 2)) }); st.n.spent++; }
        else if (t[0] === FX.SWAP) {
          const a0i = wd(d, 0), a1i = wd(d, 1), a0o = wd(d, 2), a1o = wd(d, 3), buy = a0o > 0n;   // token0 = Fuel
          st.swap.push({ b, tx, to: tAddr(t[2]), s: buy ? 'buy' : 'sell', f: f18(buy ? a0o : a0i), q: f18(buy ? a1i : a1o) }); st.n.swap++;
        }
      }
      from = to + 1; rounds++; st.b = to;
    } catch (e) { if (step > 200) { step = Math.ceil(step / 4); continue; } throw e; }
  }
  const cap = (a, n) => a.length > n ? a.slice(-n) : a;
  st.mb = cap(st.mb, 30000); st.buy = cap(st.buy, 300); st.skip = cap(st.skip, 300); st.spent = cap(st.spent, 300); st.swap = cap(st.swap, 300); st.ret = cap(st.ret, 100);
  // block times: head, a block ~20k back (average block time) and the blocks of the listed events
  const need = [head, Math.max(1, head - 20000)];
  for (const l of [st.buy.slice(-50), st.skip.slice(-30), st.spent.slice(-50), st.swap.slice(-50), st.ret.slice(-20)]) for (const x of l) if (!st.ts[x.b]) need.push(x.b);
  const uniq = [...new Set(need)].filter(b => !st.ts[b] || b === head).slice(0, 80);
  let k = 0;
  async function w() { while (k < uniq.length && Date.now() - t0 < 9000) { const b = uniq[k++]; try { const v = findTs(await call('quai_getBlockByNumber', [hex(b), false], 4000)); if (v) st.ts[b] = v; } catch (e) {} } }
  await Promise.all([w(), w(), w(), w(), w(), w()]);
  const keep = new Set([head, Math.max(1, head - 20000), ...st.buy, ...st.skip, ...st.spent, ...st.swap, ...st.ret].map(x => typeof x === 'number' ? x : x.b));
  for (const b of Object.keys(st.ts)) if (!keep.has(Number(b))) delete st.ts[b];
  await cache.set(JSON.stringify(st));
  // summary
  const bt = st.ts[head] && st.ts[Math.max(1, head - 20000)] ? (st.ts[head] - st.ts[Math.max(1, head - 20000)]) / 20000 : null;
  const blk24 = bt ? head - Math.round(86400 / bt) : null, blk1h = bt ? head - Math.round(3600 / bt) : null;
  const at = x => Object.assign({ t: st.ts[x.b] || null }, x);
  const miners = Object.entries(st.miners).map(([a, r]) => ({ a, n: r[0], last: r[1], fuel: r[2] })).sort((x, y) => y.n - x.n);
  const act24 = blk24 ? miners.filter(m => m.last >= blk24).length : null;
  const swaps24 = blk24 ? st.swap.filter(x => x.b >= blk24) : [];
  return {
    head, headTime: st.ts[head] || null, scannedTo: st.b, synced: st.b >= head - 5, blockTime: bt,
    counts: st.n, minedLast24h: blk24 ? st.mb.filter(b => b >= blk24).length : null, minedLast1h: blk1h ? st.mb.filter(b => b >= blk1h).length : null,
    miners: miners.slice(0, 15), minersTotal: miners.length, minersActive24h: act24,
    buybacks: st.buy.slice(-30).reverse().map(at), skips: st.skip.slice(-15).reverse().map(at), spends: st.spent.slice(-30).reverse().map(at),
    swaps: st.swap.slice(-25).reverse().map(at), retargets: st.ret.slice(-10).reverse().map(at),
    totals: {
      buyFuel: st.buy.reduce((s, x) => s + x.fs, 0), buyQuai: st.buy.reduce((s, x) => s + x.qs, 0), buyQoge: st.buy.reduce((s, x) => s + x.qb, 0), callerRewards: st.buy.reduce((s, x) => s + x.rw, 0),
      spent: st.spent.reduce((s, x) => s + x.a, 0), spenders: new Set(st.spent.map(x => x.u)).size,
      vol24Fuel: swaps24.reduce((s, x) => s + x.f, 0), vol24Quai: swaps24.reduce((s, x) => s + x.q, 0), trades24: swaps24.length,
    },
  };
}
export { normLink as _normLink, linksFrom as _linksFrom, linksInText as _linksInText };

// ---------- "Supported the mission": donations to the project wallet (main page footer) ----------
//   GET /api/rug?backers=1 -> { wallet, backers: [{ a, quai, tokens: { SYM: amount }, n, first, last }], count, quai }
// Every incoming payment found by the explorer is kept in Redis (hash bk:tx, key = tx hash[:log]), so old ones
// stay listed after they fall off the explorer's latest-50 page. The owner's own wallets and our contracts are skipped.
export const BACKER_WALLET = '0x006ce5e5f93b7ec7ed066f30fb586ca073945e77';
const BACKER_SKIP = new Set([
  BACKER_WALLET,
  '0x004d46bb973cf4160c95cd8f88cbddb581201dfe',   // old wallet (leaked key), the owner's own
  '0x007b6f5157b3cbf161666f0605364d6fafddfc2c',   // the owner's own
  '0x006bbb685b1dd695fd6428e07cf78ddb3dcb1d08',   // the owner's own
  '0x0000000000000000000000000000000000000000',
  '0x001d13a75728b29cc0b76e7cb7f1dd86ed95dba9', '0x0039862c66e4b2c89f0463087462db793be2853b', '0x005d29ab351b77aeb619b850de338a8acb1ae67d',
  '0x005b56252777f1585c16c24b9e61e85f443efc29', '0x002b6c6bd946d78307824a7a73df2207d6b9928e', '0x004658a54bfb73db3cfdc40b0e087dbd9ab1a9a3',
  '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb',
  ...String(ENV.SUPPORT_EXCLUDE || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean),
]);
export async function backers(get = getJSON) {
  const memo = await rcmd(['GET', 'bk:list']);
  if (memo) { try { return JSON.parse(memo); } catch (e) {} }
  const W = BACKER_WALLET, EXPL = 'https://explorer.qu.ai/api';
  const [ad, tt] = await Promise.all([
    get(`${EXPL}/address/${W}?includeTransactions=true`, 7000).catch(() => null),
    get(`${EXPL}/address/${W}/token-transfers`, 7000).catch(() => null),
  ]);
  const found = [];
  for (const x of (ad && ad.txs) || []) {
    const from = lc(x.from_addr), v = Number(x.value) / 1e18;
    if (lc(x.to_addr) !== W || !(v > 0) || Number(x.status) !== 1 || x.is_coinbase || BACKER_SKIP.has(from)) continue;
    found.push([x.hash, JSON.stringify({ a: from, s: 'QUAI', v, t: Date.parse(x.timestamp) / 1000 || 0 })]);
  }
  for (const x of (tt && tt.items) || []) {
    const from = lc(x.from_addr), d = Number(x.token_decimals) || 18, v = Number(x.value) / 10 ** d;
    if (lc(x.to_addr) !== W || !(v > 0) || BACKER_SKIP.has(from) || x.token_type && x.token_type !== 'ERC20') continue;
    found.push([x.tx_hash + ':' + x.log_index, JSON.stringify({ a: from, s: String(x.token_symbol || '?').slice(0, 12), v, t: Date.parse(x.timestamp) / 1000 || 0 })]);
  }
  if (found.length) await rcmd(['HSET', 'bk:tx', ...found.flat()]);
  const all = await rcmd(['HGETALL', 'bk:tx']) || [];
  const rows = [];
  if (all.length) for (let i = 1; i < all.length; i += 2) { try { rows.push(JSON.parse(all[i])); } catch (e) {} }
  else for (const f of found) rows.push(JSON.parse(f[1]));
  const by = new Map();
  for (const r of rows) {
    if (BACKER_SKIP.has(r.a)) continue;   // a wallet added to the skip list later disappears too
    const b = by.get(r.a) || { a: r.a, quai: 0, tokens: {}, n: 0, first: r.t, last: r.t };
    if (r.s === 'QUAI') b.quai += r.v; else b.tokens[r.s] = (b.tokens[r.s] || 0) + r.v;
    b.n++; b.first = Math.min(b.first, r.t); b.last = Math.max(b.last, r.t);
    by.set(r.a, b);
  }
  const list = [...by.values()].map(b => ({ ...b, quai: Math.round(b.quai * 100) / 100 })).sort((x, y) => y.last - x.last);
  const out = { wallet: '0x006CE5e5F93b7Ec7ED066F30fB586CA073945e77', backers: list.slice(0, 100), count: list.length,
    quai: Math.round(list.reduce((s, b) => s + b.quai, 0) * 100) / 100, updatedAt: new Date().toISOString() };
  if (ad || tt) await rcmd(['SET', 'bk:list', JSON.stringify(out), 'EX', '600']);
  return out;
}
