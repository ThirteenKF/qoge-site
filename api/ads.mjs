// Ads in the news ticker, paid in QOGE Fuel through the Furnace.
//
//   GET  /api/ads                         -> { ads: [{ id, text, until }], priceUsd, hours }  (active ads, for the ticker)
//   GET  /api/ads?action=quote&text=...   -> { itemId, fuel, fuelWei, priceUsd, hours, furnace, fuelToken }
//   POST /api/ads  { tx, text }           -> verifies the Furnace payment on-chain and publishes the ad
//   GET  /api/ads?action=remove&id=..&key=ADS_ADMIN_KEY -> owner takes an ad down (no refund: the Fuel is already burned)
//
// The payment is a Furnace.spend(amount, itemId) transaction from the buyer's wallet:
// itemId = keccak256("qoge-ad:" + text), so a payment works only for the text it was made for.
// Half of the Fuel is burned, half goes to the Reactor (it buys $QOGE).
//
// Env: KV_REST_API_URL + KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL + _TOKEN) — the same Redis as the Discord bot.
//      ADS_ADMIN_KEY (optional) — enables action=remove.
import { keccak_256 } from '@noble/hashes/sha3';

const env = process.env;
const RPC = 'https://rpc.quai.network/cyprus1';
const FUEL = '0x001d13a75728b29cc0b76e7cb7f1dd86ed95dba9';
const FURNACE = '0x005d29ab351b77aeb619b850de338a8acb1ae67d';
const PAIR = '0x005b56252777f1585c16c24b9e61e85f443efc29'; // Fuel/WQUAI, token0 = Fuel
const SPENT = '0xe8591e9373e8c4801ffc5bb031277889e3e771aee8c55961028bfc65728c9ba9';
const PRICE_USD = 1;      // per ad (1 dollar, paid in Fuel at the pool rate)
const HOURS = 24;         // how long an ad runs
const MAX_LIVE = 3;       // ads at the same time
const TOLERANCE = 0.85;   // the price may move between payment and check
const MAX_AGE_S = 3 * 3600; // a payment must be claimed within 3 hours
const K = { live: 'ads:live', tx: t => 'ads:tx:' + t };

// ---------- Redis (Upstash REST) ----------
const R_URL = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
async function redis(...cmd) {
  const res = await fetch(R_URL, { method: 'POST', headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await res.json();
  if (j.error) throw new Error('redis: ' + j.error);
  return j.result;
}

// ---------- chain ----------
async function rpc(method, params) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || 'rpc error');
  return j.result;
}
const hex = b => Buffer.from(b).toString('hex');
const itemIdOf = text => '0x' + hex(keccak_256('qoge-ad:' + text));

async function fuelPerUsd() {
  const r = await rpc('quai_call', [{ to: PAIR, data: '0x0902f1ac' }, 'latest']);
  const fuel = Number(BigInt('0x' + r.slice(2, 66))) / 1e18, quai = Number(BigInt('0x' + r.slice(66, 130))) / 1e18;
  const q = await fetch('https://www.quainance.com/api/quai-explorer/trade-zone/token?address=0x0048848ca70ea1560577b4725a84b23b6bc589e2&view=summary', { headers: { accept: 'application/json' } }).then(x => x.json());
  const t = q.token || {}, quaiUsd = Number(t.price_usd) / Number((t.market || {}).priceQuote);
  if (!(fuel > 0 && quai > 0)) throw new Error('no_pool: Fuel has no pool yet');
  if (!(quaiUsd > 0)) throw new Error('price unavailable');
  return fuel / quai / quaiUsd; // Fuel for 1 USD
}

// ---------- text rules ----------
const BAD = /(seed|mnemonic|private\s*key|приватн|сид|connect\s*wallet|подключи\w*\s*кошел|airdrop\s*claim|claim\s*now|double\s*your|x2\s|https?:|www\.|\.com\b|\.io\b|\.xyz\b|t\.me|discord\.gg|@)/i;
function cleanText(raw) {
  const t = String(raw || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  if (t.length < 10 || t.length > 90) return { err: 'Text must be 10–90 characters / Текст: от 10 до 90 символов' };
  if (BAD.test(t)) return { err: 'No links, handles or wallet requests in ads / Без ссылок, @ников и просьб о кошельке' };
  return { text: t };
}

async function liveAds() {
  const now = Date.now();
  await redis('ZREMRANGEBYSCORE', K.live, '-inf', String(now));
  const rows = await redis('ZRANGE', K.live, '0', '-1');
  return (rows || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean).filter(a => a.until > now);
}

function send(res, code, body, cache) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', cache || 'no-store');
  return res.status(code).json(body);
}

export default async function handler(req, res) {
  try {
    if (!R_URL || !R_TOKEN) return send(res, 503, { error: 'storage not configured' });
    const q = req.query || {};
    if (req.method === 'GET' && q.action === 'quote') {
      const c = cleanText(q.text); if (c.err) return send(res, 400, { error: c.err });
      const per = await fuelPerUsd(), fuel = Math.ceil(PRICE_USD * per);
      const live = await liveAds();
      return send(res, 200, { itemId: itemIdOf(c.text), text: c.text, fuel, fuelWei: (BigInt(fuel) * 10n ** 18n).toString(), priceUsd: PRICE_USD, hours: HOURS, slotsFree: Math.max(0, MAX_LIVE - live.length), furnace: FURNACE, fuelToken: FUEL });
    }
    if (req.method === 'GET' && q.action === 'remove') {
      if (!env.ADS_ADMIN_KEY || q.key !== env.ADS_ADMIN_KEY) return send(res, 403, { error: 'forbidden' });
      const rows = await redis('ZRANGE', K.live, '0', '-1');
      const hit = (rows || []).find(x => { try { return JSON.parse(x).id === q.id; } catch (e) { return false; } });
      if (hit) await redis('ZREM', K.live, hit);
      return send(res, 200, { removed: !!hit });
    }
    if (req.method === 'GET') {
      const now = Date.now(), ads = (await liveAds()).filter(a => (a.start || 0) <= now).map(a => ({ id: a.id, text: a.text, until: a.until }));
      return send(res, 200, { ads, priceUsd: PRICE_USD, hours: HOURS, maxLive: MAX_LIVE }, 'public, s-maxage=60, stale-while-revalidate=120');
    }
    if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Headers', 'content-type'); return send(res, 204, {}); }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });

    // ---- claim a paid ad ----
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const tx = String(body.tx || '').toLowerCase();
    if (!/^0x[0-9a-f]{64}$/.test(tx)) return send(res, 400, { error: 'bad tx hash' });
    const c = cleanText(body.text); if (c.err) return send(res, 400, { error: c.err });
    const r = await rpc('quai_getTransactionReceipt', [tx]);
    if (!r) return send(res, 409, { error: 'transaction not confirmed yet, try again in a minute' });
    if (!(r.status === '0x1' || r.status === 1)) return send(res, 400, { error: 'transaction failed' });
    const want = itemIdOf(c.text).slice(2).padStart(64, '0');
    const log = (r.logs || []).find(l => String(l.address).toLowerCase() === FURNACE && l.topics && l.topics[0] === SPENT && String(l.topics[2]).slice(2).padStart(64, '0') === want);
    if (!log) return send(res, 400, { error: 'no Furnace payment for this exact text in that transaction' });
    const paid = Number(BigInt('0x' + log.data.slice(2, 66))) / 1e18;
    const blk = await rpc('quai_getBlockByHash', [r.blockHash, false]).catch(() => null);
    const ts = blk && (blk.timestamp || (blk.header && blk.header.timestamp)) ? Number(blk.timestamp || blk.header.timestamp) : null;
    if (ts && Date.now() / 1000 - ts > MAX_AGE_S) return send(res, 400, { error: 'payment is too old to claim' });
    const need = PRICE_USD * (await fuelPerUsd()) * TOLERANCE;
    if (paid < need) return send(res, 400, { error: `paid ${paid.toFixed(2)} Fuel, need at least ${Math.ceil(need)}` });
    if (!(await redis('SET', K.tx(tx), '1', 'NX', 'EX', String(30 * 86400)))) return send(res, 409, { error: 'this payment was already used' });
    const live = await liveAds();
    const start = live.length >= MAX_LIVE ? Math.min(...live.map(a => a.until)) : Date.now();
    const ad = { id: tx.slice(2, 12), text: c.text, from: '0x' + String(log.topics[1]).slice(-40), paid, tx, start, until: start + HOURS * 3600e3 };
    await redis('ZADD', K.live, String(ad.until), JSON.stringify(ad));
    return send(res, 200, { ok: true, ad: { id: ad.id, text: ad.text, start: ad.start, until: ad.until } });
  } catch (e) {
    return send(res, 500, { error: String(e.message || e).slice(0, 200) });
  }
}
