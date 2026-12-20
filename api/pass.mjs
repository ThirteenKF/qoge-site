// QOGE Fuel Pass: a monthly support pass paid in Fuel through the Furnace.
// Holders get the "Fuel Pass" role in the QOGE Discord (opens #research). Without a Discord link it is a plain
// symbolic donation. Half of the Fuel burns, half goes to the Reactor (buys $QOGE).
//
//   GET  /api/pass?action=quote[&uid=<discord id>] -> { itemId, fuel, fuelWei, priceUsd, days, furnace, fuelToken }
//   POST /api/pass { tx, uid? }                     -> verifies the Furnace payment, extends the pass by 30 days,
//                                                     gives the Discord role right away when uid is set
//   GET  /api/pass?action=status&uid=<discord id>   -> { until }
//   GET  /api/pass                                  -> { supporters, priceUsd, days }  (also removes expired roles,
//                                                     at most once an hour)
//
// Link from Discord: /pass in the bot replies with https://www.qoge.fun/fuel/?pass=<uid>#pass
// itemId = keccak256("qoge-pass:" + uid) (uid "0" = no Discord), so a payment is bound to that account.
//
// Env: KV_REST_API_URL + KV_REST_API_TOKEN (Upstash, same as the bot), DISCORD_BOT_TOKEN,
//      optional DISCORD_GUILD_ID, PASS_ROLE_NAME (default "Fuel Pass"). The bot's role must be above "Fuel Pass"
//      and have Manage Roles.
import { keccak_256 } from '@noble/hashes/sha3';

const env = process.env;
const RPC = 'https://rpc.quai.network/cyprus1';
const FUEL = '0x001d13a75728b29cc0b76e7cb7f1dd86ed95dba9';
const FURNACE = '0x005d29ab351b77aeb619b850de338a8acb1ae67d';
const PAIR = '0x005b56252777f1585c16c24b9e61e85f443efc29'; // Fuel/WQUAI, token0 = Fuel
const SPENT = '0xe8591e9373e8c4801ffc5bb031277889e3e771aee8c55961028bfc65728c9ba9';
const PRICE_USD = 3, DAYS = 30, TOLERANCE = 0.85, MAX_AGE_S = 3 * 3600;
const GUILD_ID = env.DISCORD_GUILD_ID || '1556263844505067600';
const ROLE_NAME = env.PASS_ROLE_NAME || 'Fuel Pass';
const K = { exp: 'pass:exp', tx: t => 'pass:tx:' + t, role: 'pass:role', sweep: 'pass:sweep', sup: 'pass:sup' };

const R_URL = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
async function redis(...cmd) {
  const res = await fetch(R_URL, { method: 'POST', headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await res.json();
  if (j.error) throw new Error('redis: ' + j.error);
  return j.result;
}
async function rpc(method, params) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || 'rpc error');
  return j.result;
}
async function discord(path, init = {}) {
  const res = await fetch('https://discord.com/api/v10' + path, { ...init, headers: { authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'content-type': 'application/json', 'x-audit-log-reason': 'QOGE Fuel Pass' } });
  const text = await res.text();
  if (!res.ok) throw new Error(`discord ${res.status}: ${text.slice(0, 120)}`);
  return text ? JSON.parse(text) : {};
}
async function roleId() {
  let id = await redis('GET', K.role);
  if (id) return id;
  const roles = await discord(`/guilds/${GUILD_ID}/roles`);
  const r = roles.find(x => x.name === ROLE_NAME);
  if (!r) throw new Error(`role "${ROLE_NAME}" not found in Discord`);
  await redis('SET', K.role, r.id, 'EX', '86400');
  return r.id;
}

const hex = b => Buffer.from(b).toString('hex');
const cleanUid = u => (/^\d{15,22}$/.test(String(u || '')) ? String(u) : '0');
const itemIdOf = uid => '0x' + hex(keccak_256('qoge-pass:' + uid));

async function fuelPerUsd() {
  const r = await rpc('quai_call', [{ to: PAIR, data: '0x0902f1ac' }, 'latest']);
  const fuel = Number(BigInt('0x' + r.slice(2, 66))) / 1e18, quai = Number(BigInt('0x' + r.slice(66, 130))) / 1e18;
  const q = await fetch('https://www.quainance.com/api/quai-explorer/trade-zone/token?address=0x0048848ca70ea1560577b4725a84b23b6bc589e2&view=summary', { headers: { accept: 'application/json' } }).then(x => x.json());
  const t = q.token || {}, quaiUsd = Number(t.price_usd) / Number((t.market || {}).priceQuote);
  if (!(fuel > 0 && quai > 0)) throw new Error('no_pool: Fuel has no pool yet');
  if (!(quaiUsd > 0)) throw new Error('price unavailable');
  return fuel / quai / quaiUsd;
}

async function sweep(force) {
  if (!force && !(await redis('SET', K.sweep, '1', 'NX', 'EX', '3600'))) return 0;
  const gone = (await redis('ZRANGEBYSCORE', K.exp, '-inf', String(Date.now()))) || [];
  if (!gone.length) return 0;
  let rid = null; try { rid = await roleId(); } catch (e) { /* role not set up yet */ }
  for (const uid of gone) {
    if (uid !== '0' && rid) { try { await discord(`/guilds/${GUILD_ID}/members/${uid}/roles/${rid}`, { method: 'DELETE' }); } catch (e) { /* left the server */ } }
    await redis('ZREM', K.exp, uid);
  }
  return gone.length;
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
      const uid = cleanUid(q.uid), per = await fuelPerUsd(), fuel = Math.ceil(PRICE_USD * per);
      return send(res, 200, { itemId: itemIdOf(uid), uid, fuel, fuelWei: (BigInt(fuel) * 10n ** 18n).toString(), priceUsd: PRICE_USD, days: DAYS, furnace: FURNACE, fuelToken: FUEL });
    }
    if (req.method === 'GET' && q.action === 'status') {
      const uid = cleanUid(q.uid), s = uid === '0' ? null : await redis('ZSCORE', K.exp, uid);
      return send(res, 200, { uid, until: s ? Number(s) : null });
    }
    if (req.method === 'GET') {
      await sweep(false).catch(() => 0);
      const supporters = Number(await redis('ZCOUNT', K.sup, String(Date.now()), '+inf')) || 0;
      return send(res, 200, { supporters, priceUsd: PRICE_USD, days: DAYS }, 'public, s-maxage=60');
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const tx = String(body.tx || '').toLowerCase(), uid = cleanUid(body.uid);
    if (!/^0x[0-9a-f]{64}$/.test(tx)) return send(res, 400, { error: 'bad tx hash' });
    const r = await rpc('quai_getTransactionReceipt', [tx]);
    if (!r) return send(res, 409, { error: 'transaction not confirmed yet, try again in a minute' });
    if (!(r.status === '0x1' || r.status === 1)) return send(res, 400, { error: 'transaction failed' });
    const want = itemIdOf(uid).slice(2).padStart(64, '0');
    const log = (r.logs || []).find(l => String(l.address).toLowerCase() === FURNACE && l.topics && l.topics[0] === SPENT && String(l.topics[2]).slice(2).padStart(64, '0') === want);
    if (!log) return send(res, 400, { error: 'no Fuel Pass payment for this account in that transaction' });
    const paid = Number(BigInt('0x' + log.data.slice(2, 66))) / 1e18;
    const blk = await rpc('quai_getBlockByHash', [r.blockHash, false]).catch(() => null);
    const ts = blk && (blk.timestamp || (blk.header && blk.header.timestamp)) ? Number(blk.timestamp || blk.header.timestamp) : null;
    if (ts && Date.now() / 1000 - ts > MAX_AGE_S) return send(res, 400, { error: 'payment is too old to claim' });
    const need = PRICE_USD * (await fuelPerUsd()) * TOLERANCE;
    if (paid < need) return send(res, 400, { error: `paid ${paid.toFixed(2)} Fuel, need at least ${Math.ceil(need)}` });
    if (!(await redis('SET', K.tx(tx), '1', 'NX', 'EX', String(60 * 86400)))) return send(res, 409, { error: 'this payment was already used' });

    const from = '0x' + String(log.topics[1]).slice(-40);
    const add = DAYS * 86400e3, now = Date.now();
    let until = now + add;
    if (uid !== '0') {
      const cur = Number(await redis('ZSCORE', K.exp, uid)) || 0;
      until = Math.max(now, cur) + add;
      await redis('ZADD', K.exp, String(until), uid);
    }
    const curA = Number(await redis('ZSCORE', K.sup, from)) || 0;
    await redis('ZADD', K.sup, String(Math.max(now, curA) + add), from);
    let role = 'none';
    if (uid !== '0') {
      try { await discord(`/guilds/${GUILD_ID}/members/${uid}/roles/${await roleId()}`, { method: 'PUT' }); role = 'given'; }
      catch (e) { role = 'error: ' + String(e.message).slice(0, 100); }
    }
    return send(res, 200, { ok: true, uid, until, role });
  } catch (e) {
    return send(res, 500, { error: String(e.message || e).slice(0, 200) });
  }
}
