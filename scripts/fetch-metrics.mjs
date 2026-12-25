// Fetches live $QOGE market data + 7-day hourly price history from Quainance
// and writes metrics.json and assets/metrics.js (same data; the .js file works
// even when index.html is opened from disk). Runs in GitHub Actions — the
// Quainance API has no CORS, so the browser can't call it directly. Node 20+.
import { writeFile, readFile } from 'node:fs/promises';

const TOKEN = '0x0048848ca70ea1560577b4725a84b23b6bc589e2';
const BASE = 'https://www.quainance.com/api';
const OUT = new URL('../metrics.json', import.meta.url);
const OUT_JS = new URL('../assets/metrics.js', import.meta.url);
const HOURS = 168; // 7 days of 1h candles

async function getJson(path) {
  const res = await fetch(BASE + path, { headers: { 'user-agent': 'qoge-site-metrics/1.0', accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.json();
}

const num = v => (v == null || v === '' ? null : Number(v));
// QOGE burned forever: balance of 0x…dEaD plus 0x0 (read from the chain, not from Quainance).
const RPC = 'https://rpc.quai.network/cyprus1';
const BURN_ADDRS = ['0x000000000000000000000000000000000000dEaD', '0x0000000000000000000000000000000000000000'];
async function burned(token) {
  let sum = 0n;
  for (const a of BURN_ADDRS) {
    const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'quai_call', params: [{ to: token, data: '0x70a08231' + a.slice(2).toLowerCase().padStart(64, '0') }, 'latest'] }) });
    const j = await r.json();
    if (j.error || !j.result || j.result === '0x') throw new Error('burn balance: ' + (j.error && j.error.message || 'empty'));
    sum += BigInt(j.result);
  }
  return Number(sum / 10n ** 12n) / 1e6;
}


async function fetchCandles(market) {
  const now = Math.floor(Date.now() / 1000);
  const kind = (market.phase || 'amm').toUpperCase() === 'AMM' ? 'AMM' : 'CURVE';
  const q = `marketAddress=${market.marketAddress}&token=${TOKEN}&quoteToken=${market.quoteAddress}&kind=${kind}&interval=3600&before=${now}&count=${HOURS}`;
  const h = await getJson(`/trade-zone/history?${q}`);
  return (h.payload?.data?.candles || [])
    // [unix time, close price in QUAI, volume in QUAI]
    .map(c => [Number(c.timestamp), Number(c.closePriceQuoteE12) / 1e12, Math.round(Number(c.quoteVolume) / 1e18)])
    .filter(c => c[1] > 0)
    .sort((a, b) => a[0] - b[0]);
}

try {
  const { token: t } = await getJson(`/quai-explorer/trade-zone/token?address=${TOKEN}&view=summary`);
  const m = t.market || {};
  const metrics = {
    source: `https://www.quainance.com/${TOKEN}`,
    updatedAt: new Date().toISOString(),
    marketCapUsd: num(t.market_cap_usd),
    priceUsd: num(t.price_usd),
    priceQuai: num(m.priceQuote),
    liquidityUsd: num(m.liquidityUsd),
    holders: num(t.holder_count),
    totalSupply: num(t.total_supply) / 10 ** (t.decimals ?? 18),
    burned: null,
    candles: [],
  };
  if (metrics.marketCapUsd == null && metrics.holders == null) throw new Error('empty response');
  try { metrics.burned = await burned(TOKEN); } catch (err) {
    console.warn('Burn balance unavailable, keeping previous:', err.message);
    const prev = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
    metrics.burned = prev.burned ?? null;
  }
  try {
    metrics.candles = await fetchCandles(m);
  } catch (err) {
    console.warn('Price history unavailable, keeping previous candles:', err.message);
    const prev = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
    metrics.candles = prev.candles || [];
  }
  const json = JSON.stringify(metrics);
  await writeFile(OUT, json + '\n');
  await writeFile(OUT_JS, `window.QOGE_METRICS = ${json};\n`);
  console.log(`metrics updated: mcap $${metrics.marketCapUsd}, ${metrics.holders} holders, ${metrics.candles.length} candles`);
} catch (err) {
  // Keep the last committed files so the site still shows numbers.
  console.warn('Could not refresh metrics, keeping previous files:', err.message);
}

// Tokenomics watch for the QUAI dashboard (api/quai-watch.js): this script already runs every 30 min in GitHub Actions,
// so it also pokes the watcher. The watcher throttles itself; a failure here never affects the metrics or the deploy.
try {
  const r = await fetch('https://www.qoge.fun/api/quai-watch?run=1', { signal: AbortSignal.timeout(60000) });
  console.log('quai-watch:', r.status);
  const w = await fetch('https://www.qoge.fun/api/quai-whales?run=1', { signal: AbortSignal.timeout(60000) });   // whale moves (api/quai-whales.js)
  console.log('quai-whales:', w.status);
} catch (err) {
  console.warn('quai-watch not reached:', err.message);
}
