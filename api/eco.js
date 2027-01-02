// Vercel Serverless Function: ecosystem data for the Quai dashboard, the /news partner block and the
// "QOGE at the market cap of X" calculator.  GET /api/eco  (edge-cached 30 min).
//   dev   — developer activity on GitHub: Quai, QRL, Quantus (QTC), Starknet counted by us (GitHub search API),
//           NEAR, Injective, Algorand, Zcash, Chainlink, Avalanche from DeFi Geek News (dev-activity.json).
//   usdt  — USDT on Quai (contract 0x0049f7…f8b5, the one in the Quainance WQUAI/USDT pool): supply now,
//           in the pool, and a weekly history for a year, read from the chain (quai_call at past blocks).
//   qtc   — QTC (Quantus) on NEAR: NEAR Intents / Rhea pools / Omni Bridge (Solana) / other wallets, read from the NEAR chain.
//   buzz  — mood and chatter on X per coin, from DeFi Geek News (sentiment.json), with the author's permission.
//   whales— open perp positions of large Hyperliquid wallets; the wallet list is from DeFi Geek News, positions are read from Hyperliquid.
//   GET /api/eco?feed=1[&h=36] — X posts collected by DeFi Geek News (author, time, link to the post): raw material for QNN Daily / Weekly.
//   caps  — market caps (CoinGecko) + QOGE circulating supply for the calculator.
// Every part is cached in Upstash Redis; if a source fails, the last good value is served with stale:true.
// Optional env GITHUB_TOKEN (a read-only token, no scopes) lifts the GitHub search limit from 10 to 30 per minute.
const RPC = 'https://rpc.quai.network/cyprus1';
const USDT = '0x0049f7cbca3556c2dfae62aafa7015f99de1b8f5';
const USDT_POOL = '0x0021f5cc862ebb0252ba209266f2fabbc7592e83'; // Quainance V2 WQUAI/USDT
const QOGE = '0x0048848ca70ea1560577b4725a84b23b6bc589e2';
const DGN = 'https://defigeeknews.grok.me';
const OURS = [ // counted by us: every commit on the default branches of the organisation's public repos
  { id: 'quai', ticker: 'QUAI', name: 'Quai Network', org: 'dominant-strategies' },
  { id: 'qrl', ticker: 'QRL', name: 'QRL', org: 'theQRL' },
  { id: 'qtc', ticker: 'QTC', name: 'Quantus', org: 'Quantus-Network' },
  { id: 'strk', ticker: 'STRK', name: 'Starknet', org: 'starkware-libs' },
];
const CAPS = ['quai-network', 'dogecoin', 'shiba-inu', 'pepe', 'bonk', 'dogwifcoin', 'floki', 'bitcoin'];

const timed = (url, opt = {}, ms = 15000) => fetch(url, { ...opt, signal: AbortSignal.timeout(ms) });
async function json(url, opt) { const r = await timed(url, opt); if (!r.ok) throw new Error(url.split('?')[0].slice(0, 60) + ' -> HTTP ' + r.status); return r.json(); }

// ---------- Redis ----------
const R_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
async function redis(...cmd) {
  if (!R_URL || !R_TOKEN) return null;
  const r = await timed(R_URL, { method: 'POST', headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmd) }, 4000);
  const j = await r.json(); if (j.error) throw new Error('redis: ' + j.error); return j.result;
}
async function getC(k) { try { const v = await redis('GET', 'eco:' + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
async function setC(k, v) { try { await redis('SET', 'eco:' + k, JSON.stringify(v)); } catch (e) { /* cache is optional */ } }
// cached(part, maxAgeMs, fn): fresh value if younger than maxAge, otherwise recompute; on error the old value, stale
async function cached(k, maxAge, fn) {
  const c = await getC(k);
  if (c && Date.now() - c.t < maxAge) return c.v;
  try { const v = await fn(c && c.v); await setC(k, { t: v && v.filling ? Date.now() - maxAge + 120000 : Date.now(), v }); return v; }
  catch (e) { return c ? { ...c.v, stale: true, error: String(e.message || e).slice(0, 160) } : { error: String(e.message || e).slice(0, 160) }; }
}

// ---------- chain ----------
async function rpc(method, params) {
  const j = await json(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  if (j.error) throw new Error('rpc: ' + j.error.message); return j.result;
}
const call = (to, data, block = 'latest') => rpc('quai_call', [{ to, data }, block]);
const bal = a => '0x70a08231' + a.slice(2).toLowerCase().padStart(64, '0');
const units = (hex, dec) => Number(BigInt(hex) / 10n ** BigInt(Math.max(0, dec - 6))) / 10 ** Math.min(6, dec);
async function blockTime(n) { const b = await rpc('quai_getBlockByNumber', ['0x' + n.toString(16), false]); return parseInt((b.woHeader || b.header || b).timestamp, 16); }

// ---------- dev activity ----------
function gh(url) {
  const h = { accept: 'application/vnd.github+json', 'user-agent': 'qoge-site' };
  if (process.env.GITHUB_TOKEN) h.authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  return json(url, { headers: h });
}
const day = ms => new Date(ms).toISOString().slice(0, 10);
async function ghOrg(p) {
  const now = Date.now(), D = 86400000, q = r => `https://api.github.com/search/commits?q=org:${p.org}+committer-date:${r}&per_page=`;
  const c7 = await gh(q('>' + day(now - 7 * D)) + '1');
  const prev = await gh(q(day(now - 60 * D) + '..' + day(now - 30 * D)) + '1');
  const authors = new Set(), authors7 = new Set(); let total = 0, seen = 0;
  for (let page = 1; page <= 3; page++) {
    const r = await gh(q('>' + day(now - 30 * D)) + '100&page=' + page);
    total = r.total_count;
    for (const it of r.items || []) {
      seen++;
      const who = (it.author && it.author.login) || (it.commit && it.commit.author && it.commit.author.name) || '?';
      if (/\[bot\]$|^dependabot|^github-actions/i.test(who)) continue;
      authors.add(who);
      if (Date.parse(it.commit.committer.date) > now - 7 * D) authors7.add(who);
    }
    if (seen >= total || !(r.items || []).length) break;
  }
  return { id: p.id, ticker: p.ticker, name: p.name, org: p.org, commits_7d: c7.total_count, commits_30d: total,
    delta_mom: prev.total_count ? total / prev.total_count - 1 : null, devs_30d: authors.size, devs_7d: authors7.size,
    devs_min: seen < total, src: 'github', url: 'https://github.com/' + p.org, at: new Date().toISOString() };
}
async function dev() {
  // ours: refresh the one stalest organisation per call (GitHub search allows only a few calls a minute)
  const ours = await Promise.all(OURS.map(p => getC('gh:' + p.id)));
  let idx = -1, oldest = Infinity;
  ours.forEach((c, i) => { const t = c ? c.t : 0; if (t < oldest) { oldest = t; idx = i; } });
  let ghError = null;
  if (idx >= 0 && Date.now() - oldest > 6 * 3600000) {
    try { const v = await ghOrg(OURS[idx]); ours[idx] = { t: Date.now(), v }; await setC('gh:' + OURS[idx].id, ours[idx]); }
    catch (e) { ghError = String(e.message || e).slice(0, 120); }
  }
  const fr = await cached('dgn-dev', 3 * 3600000, async () => {
    const j = await json(DGN + '/dev-activity.json');
    return { at: j.updatedAt, projects: (j.projects || []).filter(p => !p.unavailable_at).map(p => ({ id: p.id, ticker: p.ticker, name: p.name_en,
      commits_7d: p.commits_7d, commits_30d: p.commits_30d, delta_mom: p.delta_mom, devs_30d: p.mad_30d, devs_7d: p.mad_7d, src: 'defigeek' })) };
  });
  return { projects: ours.filter(Boolean).map(c => c.v).concat(fr.projects || []), dgnAt: fr.at || null, dgnStale: !!fr.stale, ghError };
}

// ---------- USDT on Quai ----------
async function usdt() {
  const head = parseInt(await rpc('quai_blockNumber', []), 16);
  const [supHex, poolHex, tHead, tOld] = await Promise.all([call(USDT, '0x18160ddd'), call(USDT, bal(USDT_POOL)), blockTime(head), blockTime(head - 100000)]);
  const bt = (tHead - tOld) / 100000; // seconds per block, measured
  const supply = units(supHex, 6), pool = units(poolHex, 6);
  // weekly points for a year; stored by block in a Redis hash, up to 6 new points per call
  let stored = {};
  try { const flat = await redis('HGETALL', 'eco:usdt') || []; for (let i = 0; i < flat.length; i += 2) stored[flat[i]] = JSON.parse(flat[i + 1]); } catch (e) { stored = {}; }
  // targets: one point per week for a year, by time. Each missing one is found from the nearest newer known
  // point and the block speed measured between known points (blocks were faster earlier in 2026).
  const W = 7 * 86400, targets = []; for (let k = 1; k <= 52; k++) targets.push(tHead - k * W);
  const known = () => [[head, tHead]].concat(Object.entries(stored).filter(e => e[1]).map(e => [Number(e[0]), e[1][0]])).sort((a, b) => b[1] - a[1]);
  const covered = T => Object.values(stored).some(v => v && Math.abs(v[0] - T) < 2.5 * 86400);
  const add = []; let done = 0;
  for (const T of targets) {
    if (done >= 6) break;   // archive reads take ~2 s each: 6 points keep the call well under a minute
    if (covered(T)) continue;
    const K = known(), newer = K.filter(k => k[1] > T), a = newer[newer.length - 1] || K[0];
    const two = K.filter(k => k[1] >= a[1]).slice(-2);
    let rate = bt; if (two.length === 2 && two[0][0] !== two[1][0]) rate = Math.max(1, (two[0][1] - two[1][1]) / (two[0][0] - two[1][0]));
    const b = Math.max(1, Math.round(a[0] - (a[1] - T) / rate));
    if (stored[b] === null) break;   // already failed: the contract is younger than this
    try { const [sx, tb] = await Promise.all([call(USDT, '0x18160ddd', '0x' + b.toString(16)), blockTime(b)]); stored[b] = [tb, units(sx, 6)]; add.push(String(b), JSON.stringify(stored[b])); }
    catch (e) { stored[b] = null; if (/BigInt/.test(e.message)) add.push(String(b), 'null'); break; }   // before the contract existed (empty answer): stop going back, remember it
    done++;
  }
  if (add.length) { try { await redis('HSET', 'eco:usdt', ...add); } catch (e) { /* optional */ } }
  const series = Object.values(stored).filter(Boolean).filter(p => p[0] > tHead - 372 * 86400).sort((a, b) => a[0] - b[0]);
  series.push([tHead, supply]);
  const at = sec => { let best = null; for (const p of series) if (p[0] <= tHead - sec && (!best || p[0] > best[0])) best = p; return best; };
  const p7 = at(6.5 * 86400), p30 = at(29 * 86400);
  return { contract: USDT, pool: USDT_POOL, supply, inPool: pool, d7: p7 ? supply - p7[1] : null, d30: p30 ? supply - p30[1] : null,
    series, filling: done >= 6, at: new Date(tHead * 1000).toISOString() };
}

// ---------- QTC on NEAR: where the coins are (our own count, read from the NEAR chain) ----------
const NEAR_RPCS = ['https://free.rpc.fastnear.com', 'https://rpc.mainnet.near.org'];
const QTC_T = 'qtc.omft.near', USDC_N = '17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1';
async function nearView(acc, method, args) {
  let err;
  for (const url of NEAR_RPCS) {
    try {
      const j = await json(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'query',
        params: { request_type: 'call_function', finality: 'final', account_id: acc, method_name: method, args_base64: Buffer.from(JSON.stringify(args || {})).toString('base64') } }) });
      if (j.error || !j.result || !j.result.result) throw new Error('near ' + method + ': ' + JSON.stringify(j.error || j.result).slice(0, 80));
      return JSON.parse(Buffer.from(j.result.result).toString('utf8'));
    } catch (e) { err = e; }
  }
  throw err;
}
async function qtc() {
  const b = a => nearView(QTC_T, 'ft_balance_of', { account_id: a }).then(v => Number(v) / 1e12);
  const [sup, intents, pool, bridge, p] = await Promise.all([nearView(QTC_T, 'ft_total_supply').then(v => Number(v) / 1e12),
    b('intents.near'), b('dclv2.ref-labs.near'), b('omni.bridge.near'),
    nearView('dclv2.ref-labs.near', 'get_pool', { pool_id: USDC_N + '|' + QTC_T + '|2000' }).catch(() => null)]);
  if (!(sup > 0) || intents + pool + bridge > sup * 1.001) throw new Error('qtc: balances do not add up');
  // pool price: 1.0001^point = raw QTC (12 decimals) per raw USDC (6 decimals)
  const priceUsd = p && isFinite(p.current_point) ? 1e6 / Math.pow(1.0001, p.current_point) : null;
  return { at: new Date().toISOString(), src: 'near', onNear: sup, intents, pool, bridge, other: Math.max(0, sup - intents - pool - bridge), cap: 21000000, priceUsd };
}

// ---------- caps for the calculator ----------
async function caps() {
  const list = await json('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=' + CAPS.join(','), { headers: { accept: 'application/json' } });
  const [ts, dead, zero] = await Promise.all([call(QOGE, '0x18160ddd'), call(QOGE, bal('0x000000000000000000000000000000000000dEaD')), call(QOGE, bal('0x0000000000000000000000000000000000000000'))]);
  const burned = units(dead, 18) + units(zero, 18);
  return { at: new Date().toISOString(), qogeSupply: units(ts, 18) - burned, coins: list.map(c => ({ id: c.id, symbol: String(c.symbol).toUpperCase(), name: c.name, cap: c.market_cap, price: c.current_price, image: c.image })) };
}

// ---------- spare prices: watchlist coins that CoinGecko stopped updating (ABEL: delisted from MEXC on 2026-12-23) ----------
const CMC = { ABEL: 25232 };   // CoinMarketCap ids; keyless public API, documented at coinmarketcap.com/api
async function px() {
  const j = await json('https://pro-api.coinmarketcap.com/public-api/v3/cryptocurrency/quotes/latest?id=' + Object.values(CMC).join(','), { headers: { accept: 'application/json' } });
  const list = Array.isArray(j.data) ? j.data : Object.values(j.data || {}), coins = {};
  for (const [t, id] of Object.entries(CMC)) {
    const c = list.find(x => x && x.id === id), q = c && (Array.isArray(c.quote) ? c.quote.find(x => x.symbol === 'USD') : (c.quote || {}).USD);
    if (q && q.price > 0) coins[t] = { usd: q.price, ch: q.percent_change_24h, vol: q.volume_24h, at: q.last_updated || c.last_updated };
  }
  if (!Object.keys(coins).length) throw new Error('px: empty');
  return { at: new Date().toISOString(), coins, src: 'coinmarketcap' };
}

// ---------- mood on X (DeFi Geek News) ----------
function prevMood(c, at) {   // the last mood before today's, at most 4 days old
  const today = String(at || '').slice(0, 10), h = (c.history_30d || []).filter(x => x.day < today && x.human != null && Date.parse(today) - Date.parse(x.day) <= 4 * 86400000);
  const l = h[h.length - 1]; return l ? { pm: l.human, pd: l.day } : {};
}
async function buzz() {
  const j = await json(DGN + '/sentiment.json');
  const coins = (j.coins || []).filter(c => c.ticker !== 'FUEL' && c.human_score != null)   // FUEL there is another project, not QOGE Fuel
    .map(c => ({ t: String(c.ticker).slice(0, 8), mood: +c.human_score, bots: c.bots ? c.bots.level_code : null, botIdx: c.bots ? c.bots.index : null,
      x: c.noise ? c.noise.multiplier : null, posts: c.noise ? c.noise.posts_24h : null, few: !!(c.noise && (c.noise.low_sample || c.noise.posts_24h < 150)),
      w: c.noise && Array.isArray(c.noise.series_7d) ? c.noise.series_7d.slice(-7).map(Number) : null, ...prevMood(c, j.updated_at) }));
  if (!coins.length) throw new Error('buzz: empty');
  return { at: j.updated_at, coins, src: 'defigeek' };
}

// ---------- large wallets on Hyperliquid ----------
const HL = 'https://api.hyperliquid.xyz/info';
const WHALES = [   // selection by DeFi Geek News, 2027-01-01
  ['0x7fdafde5cfb5465924316eced2d3715494c517d1', 'Fasanara Capital'], ['0xecb63caa47c7c4e77f60f1ce858cf28dc2b82b00', 'Wintermute'],
  ['0xfc667adba8d4837586078f4fdcdc29804337ca06', 'Cumberland (DRW)'], ['0xff4cd3826ecee12acd4329aada4a2d3419fc463c', 'Selini Capital'],
  ...['0xdf954bbe619273a56e0cfa90dad8382195dc7d72', '0xf517639a8872e756ac98d3c65507d2ebc25cc032', '0x45d26f28196d226497130c4bac709d808fed4029',
    '0xfc27136e42af1732ddc9ce2605ea9bff1b959d9d', '0x64b766b07362405a9cc19c2226490f3015929da9', '0x212dce60dcd9aba27b8f3ee21940129fe468f28c',
    '0x469e9a7f624b04c24f0e64edf8d8a277e6bf58a5', '0xf08193e61aedd3139bcb0c95c773e3c65de9e39e', '0xb1ec7febea4f841d525785955b7fe0e812d6e86a',
    '0xf17ee7727b73d356efcca6156f96e0be27de1332', '0xcbe39c8dc2d3f34da8cb37466395f5ea3c7341b2', '0x007d76eec0ba411ce873a8819df50dd443d967a0',
    '0xd4c1f7e8d876c4749228d515473d36f919583d1d', '0x77375a8c9d13bf79afb2a87f1b0ac1dfd5f5bf66', '0x1ee7a73cb5b0b6b056d8138085b2009e6a6bedf5',
    '0x7717a7a245d9f950e586822b8c9b46863ed7bd7e', '0x2d23b731e5f04996a2dfdbe434c7d922afdb5e00', '0x3655be48481aaba776cc8f9e7503791cc3ee80f1',
    '0x92cbb22a9b9fc01da9914c9b39ed904dd61b859c', '0xcc76b68ad97dc2516bdbb27d0e04c363037a28a4', '0x482b0f4dad512fe086e121882a81e34c374acae4',
    '0xf29c6bc1147a841519b382459a6d7a373c6b9971'].map(a => [a, null]),
];
// one record per day (the last reading of the day): total and per-coin long / short, so the site can show how the lean changes
async function whaleHist(got, coins) {
  const M = v => Math.round(v / 1e4) / 100, d = new Date().toISOString().slice(0, 10), c = {};
  Object.values(coins).sort((x, y) => y.l + y.s - x.l - x.s).slice(0, 15).forEach(x => { c[x.c] = [M(x.l), M(x.s)]; });
  const rec = { l: M(got.reduce((t, w) => t + w.l, 0)), s: M(got.reduce((t, w) => t + w.s, 0)), n: got.length, c };
  try {
    await redis('HSET', 'eco:whist', d, JSON.stringify(rec));
    const flat = await redis('HGETALL', 'eco:whist') || [], all = {};
    for (let i = 0; i < flat.length; i += 2) all[flat[i]] = JSON.parse(flat[i + 1]);
    const days = Object.keys(all).sort(), pd = days[days.length - 2];
    return { hist: days.slice(-60).map(k => ({ d: k, l: all[k].l, s: all[k].s })), shifts: pd ? shifts(all[pd], rec, pd) : [] };
  } catch (e) { return { hist: [{ d, l: rec.l, s: rec.s }], shifts: [] }; }
}
// coins where the share of money short moved by 15 points or more since the previous recorded day (only coins with $10M+ on both days)
function shifts(was, now, since) {
  const out = [], sh = x => Math.round(x[1] / (x[0] + x[1]) * 100), W = was.c || {};
  if (Date.parse(now.d || new Date()) - Date.parse(since) > 3 * 86400000 || Math.abs((was.n || 0) - now.n) > 3) return out;
  for (const k of Object.keys(now.c)) {
    const a = W[k], b = now.c[k]; if (!a || a[0] + a[1] < 10 || b[0] + b[1] < 10) continue;
    if (Math.abs(sh(b) - sh(a)) >= 15) out.push({ c: k, since, shortWas: sh(a), shortNow: sh(b), longM: [a[0], b[0]], shortM: [a[1], b[1]] });
  }
  return out.sort((x, y) => Math.abs(y.shortNow - y.shortWas) - Math.abs(x.shortNow - x.shortWas));
}
async function whales() {
  const got = [], coins = {}; let failed = 0;
  for (let i = 0; i < WHALES.length; i += 6) {
    await Promise.all(WHALES.slice(i, i + 6).map(async ([a, name]) => {
      try {
        const j = await json(HL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'clearinghouseState', user: a }) });
        if (!Array.isArray(j.assetPositions)) throw new Error('shape');
        const w = { a, name, l: 0, s: 0, n: j.assetPositions.length };
        for (const { position: p } of j.assetPositions) {
          const v = Math.abs(+p.positionValue) || 0, k = +p.szi >= 0 ? 'l' : 's'; w[k] += v;
          const c = coins[p.coin] || (coins[p.coin] = { c: p.coin, l: 0, s: 0 }); c[k] += v;
        }
        if (w.l + w.s > 1e5) got.push(w);
      } catch (e) { failed++; }
    }));
  }
  if (failed > WHALES.length * 0.15) throw new Error('hyperliquid: ' + failed + ' wallets failed');   // a partial sum would mislead
  const { hist, shifts: moved } = await whaleHist(got, coins);
  const r = Math.round, sum = k => r(got.reduce((t, w) => t + w[k], 0));
  return { at: new Date().toISOString(), wallets: got.length, failed, long: sum('l'), short: sum('s'),
    coins: Object.values(coins).sort((x, y) => y.l + y.s - x.l - x.s).slice(0, 12).map(c => ({ c: c.c, l: r(c.l), s: r(c.s) })),
    funds: got.filter(w => w.name).sort((x, y) => y.l + y.s - x.l - x.s).map(w => ({ a: w.a, name: w.name, l: r(w.l), s: r(w.s), n: w.n })), src: 'hyperliquid', hist, shifts: moved };
}

// ---------- X posts collected by DeFi Geek News (the public page carries them as data) ----------
function parseFeed(html) {
  const out = [], seen = new Set(), str = (b, k) => { const m = b.match(new RegExp('[{,]' + k + ':("(?:[^"\\\\]|\\\\.)*")')); if (!m) return null; try { return JSON.parse(m[1].replace(/\\x([0-9a-fA-F]{2})/g, '\\u00$1')); } catch (e) { return null; } };
  for (const b of html.split(/\{id:(?="x-)/).slice(1)) {
    const url = str(b, 'url'), at = str(b, 'publishedAt'), who = str(b, 'source');
    if (!url || !/^https:\/\/(x|twitter)\.com\/\w+\/status\/\d+$/.test(url) || !at || seen.has(url)) continue;
    seen.add(url);
    const list = k => { const m = b.match(new RegExp('[{,]' + k + ':(?:\\$R\\[\\d+\\]=)?\\[([^\\]]*)\\]')); return m ? (m[1].match(/"[^"]*"/g) || []).map(x => x.slice(1, -1)) : []; };
    const text = (str(b, 'originalText') || str(b, 'enLede') || str(b, 'enTitle') || str(b, 'lede') || '').replace(/\s+/g, ' ').trim();
    out.push({ at, who, url, coins: list('coins'), tags: list('tags').filter(t => t !== 'digest'), text: text.length > 400 ? text.slice(0, 400) + '…' : text });
  }
  return out.sort((x, y) => x.at < y.at ? 1 : -1);
}
async function feed() {
  const r = await timed(DGN + '/?lang=en', { headers: { 'user-agent': 'qoge-site (+https://www.qoge.fun)' } });
  if (!r.ok) throw new Error('feed -> HTTP ' + r.status);
  const posts = parseFeed(await r.text());
  if (!posts.length) throw new Error('feed: no posts found, the page format may have changed');
  return { at: new Date().toISOString(), posts: posts.slice(0, 400), src: 'defigeek' };
}

module.exports = async (req, res) => {
  const q = new URL(req.url, 'http://x').searchParams;
  if (q.get('feed')) {
    const f = await cached('feed', 30 * 60000, feed), h = Math.min(240, Math.max(1, Number(q.get('h')) || 36)), from = Date.now() - h * 3600000;
    const coin = String(q.get('coin') || '').toLowerCase(), all = (f.posts || []).filter(p => Date.parse(p.at) > from && (!coin || p.coins.includes(coin)));
    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=1800'); res.setHeader('X-Robots-Tag', 'noindex');
    return res.status(200).json({ at: f.at || null, stale: !!f.stale, error: f.error, hours: h, count: all.length, credit: 'Collected by DeFi Geek News, ' + DGN, posts: all.slice(0, 260).map(p => h > 72 && p.text.length > 240 ? { ...p, text: p.text.slice(0, 240) + '…' } : p) });   // a whole week must fit in one read
  }
  const [d, u, qt, c, bz, wh, sp] = await Promise.all([
    dev().catch(e => ({ error: String(e.message || e) })),
    cached('usdt', 3 * 3600000, usdt),
    cached('qtc', 3600000, qtc),
    cached('caps', 30 * 60000, caps),
    cached('buzz2', 3600000, buzz),
    cached('whales2', 3600000, whales),
    cached('px', 15 * 60000, px),
  ]);
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=7200');
  res.status(200).json({ at: new Date().toISOString(), dev: d, usdt: u, qtc: qt, caps: c, buzz: bz, whales: wh, px: sp,
    sources: { defigeek: DGN, hyperliquid: 'https://app.hyperliquid.xyz', github: 'https://docs.github.com/en/rest/search/search#search-commits', coingecko: 'https://www.coingecko.com', chain: RPC } });
};
module.exports._test = { parseFeed, whales, buzz, shifts, px };
