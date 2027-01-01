// Vercel Serverless Function: ecosystem data for the Quai dashboard, the /news partner block and the
// "QOGE at the market cap of X" calculator.  GET /api/eco  (edge-cached 30 min).
//   dev   — developer activity on GitHub: Quai, QRL, Quantus (QTC), Starknet counted by us (GitHub search API),
//           NEAR, Injective, Algorand, Zcash, Chainlink, Avalanche from DeFi Geek News (dev-activity.json).
//   usdt  — USDT on Quai (contract 0x0049f7…f8b5, the one in the Quainance WQUAI/USDT pool): supply now,
//           in the pool, and a weekly history for a year, read from the chain (quai_call at past blocks).
//   qtc   — QTC (Quantus) on NEAR: NEAR Intents / Rhea pools / Omni Bridge (Solana) / other wallets, read from the NEAR chain.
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

module.exports = async (req, res) => {
  const [d, u, q, c] = await Promise.all([
    dev().catch(e => ({ error: String(e.message || e) })),
    cached('usdt', 3 * 3600000, usdt),
    cached('qtc', 3600000, qtc),
    cached('caps', 30 * 60000, caps),
  ]);
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=7200');
  res.status(200).json({ at: new Date().toISOString(), dev: d, usdt: u, qtc: q, caps: c,
    sources: { defigeek: DGN, github: 'https://docs.github.com/en/rest/search/search#search-commits', coingecko: 'https://www.coingecko.com', chain: RPC } });
};
