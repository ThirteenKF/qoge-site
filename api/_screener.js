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
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// one reference point to turn block numbers into dates (QOGE creation: block 10104162 at 1789445523)
const REF_BLOCK = 10104162, REF_TS = 1789445523;

async function getJSON(url, ms = 8000) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(r.status + ' ' + url.split('?')[0]);
  return r.json();
}

// get(url) is injectable so the same code can be tested elsewhere
export async function build(get = getJSON) {
  const errors = [];
  const pages = [0, 200, 400, 600];
  const [lists, stats, vol] = await Promise.all([
    Promise.all(pages.map(o => get(`${EXP}/tokens?limit=200&offset=${o}&type=ERC20&sortBy=HOLDER_COUNT&order=DESC`).catch(e => { errors.push('tokens ' + o + ': ' + e.message); return null; }))),
    get(`${EXP}/stats/overview`, 5000).catch(e => { errors.push('stats: ' + e.message); return null; }),
    get(`${QNC}/trade-zone/volumes?interval=900`, 8000).catch(e => { errors.push('volumes: ' + e.message); return null; }),
  ]);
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
    const price = x.price_usd != null ? Number(x.price_usd) : isWquai ? quaiUsd : null;   // wrapped QUAI = QUAI
    const mk = x.market || null;
    const hold = Number(x.holder_count) || 0;
    if (price == null && hold < 10) continue;          // dead or test tokens without a market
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
    });
  }
  out.sort((x, y) => (y.l || 0) - (x.l || 0) || y.h - x.h);
  const now = Date.now() / 1000;
  const traded = out.filter(t => t.p != null);
  return {
    updatedAt: new Date().toISOString(), quaiUsd, qiUsd, errors,
    stats: {
      tokens: items.length, listed: out.length, traded: traded.length,
      liquidity: Math.round(traded.reduce((s, t) => s + (t.l || 0), 0)),
      volume24h: Math.round(traded.reduce((s, t) => s + (t.v || 0), 0) * 100) / 100,
      new7d: out.filter(t => t.ts && now - t.ts < 7 * 86400).length,
    },
    tokens: out,
  };
}

// Price history of one market from Quainance (only periods with trades). Prices are in the quote token (QUAI or Qi).
//   GET /api/rug?chart=<token>&m=<market>&q=<quote>&k=AMM|CURVE&i=<seconds>
export const INTERVALS = [900, 3600, 14400, 86400];
export async function candles({ token, market, quote, kind, interval, count = 300 }, get = getJSON) {
  const now = Math.floor(Date.now() / 1000);
  const j = await get(`${QNC}/trade-zone/history?marketAddress=${market}&token=${token}&quoteToken=${quote}&kind=${kind}&interval=${interval}&before=${now}&count=${count}`, 8000);
  const list = (j && j.payload && j.payload.data && j.payload.data.candles) || [];
  const c = list.map(x => [Number(x.timestamp), Number(x.openPriceQuoteE12) / 1e12, Number(x.highPriceQuoteE12) / 1e12,
    Number(x.lowPriceQuoteE12) / 1e12, Number(x.closePriceQuoteE12) / 1e12, Math.round(Number(x.quoteVolume || 0) / 1e14) / 1e4])
    .filter(x => x[0] > 0 && x[4] > 0).sort((x, y) => x[0] - y[0]);
  return { token, market, quote, kind, interval, candles: c };
}

// 30-day mini charts for the list: daily closes, forward-filled over days without trades.
//   GET /api/rug?sparks=<token,token,…> (max 40)  -> { days, sp: { token: [30 closes] | null } }   (edge-cached 1 h)
export async function sparks(tokens, get = getJSON) {
  const list = await build(get);
  const by = {}; for (const t of list.tokens) by[t.a] = t;
  const day = 86400, end = Math.floor(Date.now() / 1000 / day) * day, start = end - 29 * day;
  const out = {}, queue = tokens.filter(a => by[a] && by[a].c);
  for (const a of tokens) out[a] = null;
  let i = 0;
  async function worker() {
    while (i < queue.length) {
      const a = queue[i++], c = by[a].c;
      try {
        const r = await candles({ token: c.t, market: c.m, quote: c.q, kind: c.k, interval: day, count: 40 }, get);
        let cs = r.candles; if (!cs.length) continue;
        if (c.inv) cs = cs.map(x => [x[0], 1 / x[1], 1 / x[3], 1 / x[2], 1 / x[4], x[5]]);
        const series = []; let k = 0, last = null;
        while (k < cs.length && cs[k][0] < start) { last = cs[k][4]; k++; }
        for (let d = start; d <= end; d += day) {
          while (k < cs.length && cs[k][0] <= d) { last = cs[k][4]; k++; }
          series.push(last);
        }
        const first = series.findIndex(v => v != null);
        out[a] = first < 0 ? null : series.map(v => v == null ? null : Number(v.toPrecision(5)));
      } catch (e) { /* leave null */ }
    }
  }
  await Promise.all(Array.from({ length: Math.min(12, queue.length) }, worker));
  return { days: 30, start, sp: out };
}
