// Vercel Serverless Function: live $QOGE metrics from Quainance.
// GET /api/metrics -> same JSON shape as metrics.json. Cached at Vercel's edge
// for 10 min, so Quainance is called at most a few times per hour.
// If Quainance is down, price/liquidity/supply/burned are read straight from the
// chain (QOGE/WQUAI pool + QUAI price from CoinGecko); holders and the 7-day chart
// come from the last good snapshot saved in Upstash Redis (key metrics:last).
const TOKEN = '0x0048848ca70ea1560577b4725a84b23b6bc589e2';
const PAIR = '0x001dac18c8702f07d18b1bcdca45e85c6b8364a6'; // Quainance V2 QOGE/WQUAI
const BASE = 'https://www.quainance.com/api';
const num = v => (v == null || v === '' ? null : Number(v));
const RPC = 'https://rpc.quai.network/cyprus1';
const BURN_ADDRS = ['0x000000000000000000000000000000000000dEaD', '0x0000000000000000000000000000000000000000'];

const timed = (url, opt = {}, ms = 8000) => fetch(url, { ...opt, signal: AbortSignal.timeout(ms) });

async function call(to, data) {
  const r = await timed(RPC, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'quai_call', params: [{ to, data }, 'latest'] }) });
  const j = await r.json();
  if (j.error || !j.result || j.result === '0x') throw new Error('rpc: ' + (j.error && j.error.message || 'empty'));
  return j.result;
}
const units = (hex, dec = 18) => Number(BigInt(hex) / 10n ** BigInt(dec - 6)) / 1e6;

// QOGE burned forever: balance of 0x…dEaD plus 0x0 (read from the chain, not from Quainance).
async function burned(token) {
  let sum = 0n;
  for (const a of BURN_ADDRS) sum += BigInt(await call(token, '0x70a08231' + a.slice(2).toLowerCase().padStart(64, '0')));
  return Number(sum / 10n ** 12n) / 1e6;
}

// ---------- Upstash Redis (optional; same env vars as api/discord.mjs) ----------
const R_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
async function redis(...cmd) {
  if (!R_URL || !R_TOKEN) return null;
  const r = await timed(R_URL, { method: 'POST', headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmd) }, 4000);
  const j = await r.json();
  if (j.error) throw new Error('redis: ' + j.error);
  return j.result;
}

async function getJson(path) {
  const res = await timed(BASE + path, { headers: { 'user-agent': 'qoge-site-metrics/1.0', accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.json();
}

async function fromQuainance() {
  const { token: t } = await getJson(`/quai-explorer/trade-zone/token?address=${TOKEN}&view=summary`);
  const m = t.market || {};
  let candles = [];
  try {
    const now = Math.floor(Date.now() / 1000);
    const kind = (m.phase || 'amm').toUpperCase() === 'AMM' ? 'AMM' : 'CURVE';
    const h = await getJson(`/trade-zone/history?marketAddress=${m.marketAddress}&token=${TOKEN}&quoteToken=${m.quoteAddress}&kind=${kind}&interval=3600&before=${now}&count=168`);
    candles = (h.payload?.data?.candles || [])
      .map(c => [Number(c.timestamp), Number(c.closePriceQuoteE12) / 1e12, Math.round(Number(c.quoteVolume) / 1e18)])
      .filter(c => c[1] > 0)
      .sort((a, b) => a[0] - b[0]);
  } catch (e) { /* chart is optional */ }
  return {
    source: `https://www.quainance.com/${TOKEN}`,
    updatedAt: new Date().toISOString(),
    marketCapUsd: num(t.market_cap_usd),
    priceUsd: num(t.price_usd),
    priceQuai: num(m.priceQuote),
    liquidityUsd: num(m.liquidityUsd),
    holders: num(t.holder_count),
    totalSupply: num(t.total_supply) / 10 ** (t.decimals ?? 18),
    candles,
  };
}

// Fallback: everything that can be read from the chain itself.
async function fromChain(last) {
  const [t0, res, ts] = await Promise.all([call(PAIR, '0x0dfe1681'), call(PAIR, '0x0902f1ac'), call(TOKEN, '0x18160ddd')]);
  const r0 = units('0x' + res.slice(2, 66)), r1 = units('0x' + res.slice(66, 130));
  const qogeFirst = ('0x' + t0.slice(-40)).toLowerCase() === TOKEN;
  const rQoge = qogeFirst ? r0 : r1, rQuai = qogeFirst ? r1 : r0;
  const priceQuai = rQuai / rQoge;
  const totalSupply = units(ts);
  let quaiUsd = null;
  try {
    const cg = await (await timed('https://api.coingecko.com/api/v3/simple/price?ids=quai-network&vs_currencies=usd', {}, 5000)).json();
    quaiUsd = num(cg['quai-network'] && cg['quai-network'].usd);
  } catch (e) { /* USD values stay empty */ }
  if (quaiUsd == null && last && last.priceUsd && last.priceQuai) quaiUsd = last.priceUsd / last.priceQuai;
  const priceUsd = quaiUsd == null ? null : priceQuai * quaiUsd;
  // keep the last chart and add the current pool price as the newest point
  const now = Math.floor(Date.now() / 3600000) * 3600;
  const candles = ((last && last.candles) || []).filter(c => c[0] > now - 7 * 86400 && c[0] < now);
  candles.push([now, priceQuai, 0]);
  return {
    source: `https://explorer.qu.ai/address/${PAIR}`,
    updatedAt: new Date().toISOString(),
    marketCapUsd: priceUsd == null ? null : priceUsd * totalSupply,
    priceUsd,
    priceQuai,
    liquidityUsd: quaiUsd == null ? null : 2 * rQuai * quaiUsd,
    holders: last ? last.holders : null,
    holdersAt: last ? last.updatedAt : null,
    totalSupply,
    candles,
    fallback: 'chain',
  };
}

module.exports = async (req, res) => {
  const burnP = burned(TOKEN).catch(() => null);
  let out;
  try {
    out = await fromQuainance();
    redis('SET', 'metrics:last', JSON.stringify(out)).catch(() => {});
  } catch (err) {
    let last = null;
    try { last = JSON.parse(await redis('GET', 'metrics:last') || 'null'); } catch (e) { /* no snapshot */ }
    try {
      out = await fromChain(last);
      out.quainanceError = String(err.message || err);
    } catch (e2) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(502).json({ error: String(err.message || err), chainError: String(e2.message || e2) });
    }
  }
  out.burned = await burnP;
  res.setHeader('Cache-Control', out.fallback ? 'public, s-maxage=120, stale-while-revalidate=600' : 'public, s-maxage=600, stale-while-revalidate=3600');
  res.status(200).json(out);
};
