// QOGE Pass core (shared by api/pass.mjs and the Discord bot api/discord.mjs).
// A wallet gets the Pass forever once the QOGE it has burned (sent to 0x…dEaD) is worth 100 USD in total, valued at
// the QOGE price when each burn is first seen. Nothing is shown in dollars on the site: it shows QOGE and ≈ QUAI.
// Burns are read from the explorer (token transfers into the burn address), so burns from anywhere count.
// Discord: /pass gives a personal link with the member id; the site adds a 9-digit tag (from that id) to the last
// wei of the burn amount, so a burn from the wallet itself proves the wallet belongs to that member. Then the bot
// gives the "QOGE Pass" role (an old role named "Fuel Pass" is used if that is what the server has).
// Redis: pb:tx (hash, burn key -> {a,q,u,t}), pb:q / pb:usd (hash, address -> QOGE / USD burned), pb:pass (zset,
// address -> time the Pass was earned), pb:link (uid -> address), pb:who (address -> uid), pb:tag:<tag> (-> uid).
import { createHash } from 'node:crypto';

const env = process.env;
export const QOGE = '0x0048848ca70ea1560577b4725a84b23b6bc589e2';
export const DEAD = '0x000000000000000000000000000000000000dead';
export const PASS_USD = 100;   // total value to burn for the Pass (cumulative, any number of burns)
const EXPL = 'https://explorer.qu.ai/api';
const GUILD_ID = env.DISCORD_GUILD_ID || '1556263844505067600';
const ROLE_NAMES = [env.PASS_ROLE_NAME || 'QOGE Pass', 'Fuel Pass'];

const R_URL = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
export async function redis(...cmd) {
  const res = await fetch(R_URL, { method: 'POST', headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await res.json();
  if (j.error) throw new Error('redis: ' + j.error);
  return j.result;
}
async function getJSON(url, ms = 7000) {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { headers: { accept: 'application/json' }, signal: ac.signal }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); }
  finally { clearTimeout(tm); }
}
async function discord(path, init = {}) {
  const res = await fetch('https://discord.com/api/v10' + path, { ...init, headers: { authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'content-type': 'application/json', 'x-audit-log-reason': 'QOGE Pass' } });
  const text = await res.text();
  if (!res.ok) throw new Error(`discord ${res.status}: ${text.slice(0, 120)}`);
  return text ? JSON.parse(text) : {};
}
export async function passRole() {
  let id = await redis('GET', 'pass:role');
  if (id) return id;
  const roles = await discord(`/guilds/${GUILD_ID}/roles`);
  const r = ROLE_NAMES.map(n => roles.find(x => x.name === n)).find(Boolean);
  if (!r) return null;
  await redis('SET', 'pass:role', r.id, 'EX', '86400');
  return r.id;
}
export async function grantRole(uid) {
  if (!uid || !env.DISCORD_BOT_TOKEN) return 'no';
  const rid = await passRole();
  if (!rid) return 'no-role';
  await discord(`/guilds/${GUILD_ID}/members/${uid}/roles/${rid}`, { method: 'PUT' });
  return 'given';
}

// QOGE price (USD and QUAI) from Quainance, cached 2 min
let PX = null;
export async function prices() {
  if (PX && Date.now() - PX.t < 120000) return PX;
  const q = await getJSON(`https://www.quainance.com/api/quai-explorer/trade-zone/token?address=${QOGE}&view=summary`);
  const t = q.token || {}, usd = Number(t.price_usd), inQuai = Number((t.market || {}).priceQuote);
  if (!(usd > 0)) throw new Error('QOGE price unavailable');
  PX = { t: Date.now(), usd, inQuai: inQuai > 0 ? inQuai : null };
  return PX;
}
export async function quote() {
  const p = await prices();
  const passQoge = Math.ceil(PASS_USD / p.usd);
  return { passQoge, quaiPerQoge: p.inQuai, passQuai: p.inQuai ? Math.round(passQoge * p.inQuai) : null };
}

export const cleanUid = u => (/^\d{15,22}$/.test(String(u || '')) ? String(u) : null);
export function tagOf(uid) { const t = BigInt('0x' + createHash('sha256').update('qoge-pass:' + uid).digest('hex').slice(0, 15)) % 1000000000n; return t === 0n ? 1n : t; }
export async function tagFor(uid) { const t = tagOf(uid); await redis('SET', 'pb:tag:' + t, uid, 'EX', String(400 * 86400)); return t.toString(); }

const lc = s => String(s || '').toLowerCase();
const isQoge = x => { const a = lc(x.token_address || x.token_contract_address || x.contract_address || x.token_hash || ''); return a ? a === QOGE : String(x.token_symbol || '') === 'QOGE'; };

// Read new burns from the explorer (newest first, stop at the first one we already have). Throttled with a lock.
export async function scanBurns(lockS = 45) {
  if (lockS && (await redis('SET', 'pb:lock', '1', 'NX', 'EX', String(lockS))) !== 'OK') return { skipped: true };
  const first = !(await redis('GET', 'pb:init'));
  const fresh = []; let cursor = null, stop = false;
  for (let page = 0; page < (first ? 40 : 4) && !stop; page++) {
    const j = await getJSON(`${EXPL}/address/${DEAD}/token-transfers` + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''));
    const items = (j && j.items) || [];
    const keys = items.map(x => x.tx_hash + ':' + (x.log_index ?? 0));
    const known = keys.length ? await redis('HMGET', 'pb:tx', ...keys) : [];
    items.forEach((x, k) => {
      if (known[k]) { stop = true; return; }
      if (!isQoge(x) || lc(x.to_addr) !== DEAD) return;
      let raw = 0n; try { raw = BigInt(String(x.value).split('.')[0]); } catch (e) { raw = BigInt(Math.round(Number(x.value) || 0)); }
      if (raw <= 0n) return;
      fresh.push({ key: keys[k], a: lc(x.from_addr), raw, t: Date.parse(x.timestamp) || Date.now() });
    });
    if (!j.hasMore || !j.nextCursor) break;
    cursor = j.nextCursor;
  }
  if (first) await redis('SET', 'pb:init', '1');
  if (!fresh.length) return { added: 0 };
  const px = await prices();
  const touched = new Set();
  for (const b of fresh.reverse()) {
    const q = Number(b.raw / 10n ** 12n) / 1e6, u = q * px.usd;
    if ((await redis('HSETNX', 'pb:tx', b.key, JSON.stringify({ a: b.a, q, u: Math.round(u * 1e4) / 1e4, t: b.t }))) !== 1) continue;
    await redis('HINCRBYFLOAT', 'pb:q', b.a, String(q));
    await redis('HINCRBYFLOAT', 'pb:usd', b.a, String(u));
    const uid = await redis('GET', 'pb:tag:' + (b.raw % 1000000000n).toString());
    if (uid) { await redis('HSET', 'pb:link', uid, b.a); await redis('HSET', 'pb:who', b.a, uid); }
    touched.add(b.a);
  }
  for (const a of touched) await checkPass(a);
  return { added: fresh.length };
}

// earn the Pass when the total is reached; give the Discord role when the wallet is linked
export async function checkPass(a) {
  const usd = Number(await redis('HGET', 'pb:usd', a)) || 0;
  const has = !!(await redis('ZSCORE', 'pb:pass', a));
  if (!has && usd >= PASS_USD * 0.97) await redis('ZADD', 'pb:pass', String(Date.now()), a);
  if (has || usd >= PASS_USD * 0.97) {
    const uid = await redis('HGET', 'pb:who', a);
    if (uid && !(await redis('SISMEMBER', 'pb:roled', uid))) {
      try { if ((await grantRole(uid)) === 'given') await redis('SADD', 'pb:roled', uid); } catch (e) { /* will retry next time */ }
    }
  }
}

export async function status(a) {
  a = lc(a);
  const [q, usd, since, uid] = await Promise.all([redis('HGET', 'pb:q', a), redis('HGET', 'pb:usd', a), redis('ZSCORE', 'pb:pass', a), redis('HGET', 'pb:who', a)]);
  const qt = await quote().catch(() => null);
  const share = Math.min(1, (Number(usd) || 0) / PASS_USD);
  const needQoge = since ? 0 : qt ? Math.max(0, Math.ceil(qt.passQoge * (1 - share))) : null;
  return { addr: a, burned: Number(q) || 0, has: !!since, since: since ? Number(since) : null, share: Math.round(share * 1000) / 1000,
    needQoge, needQuai: needQoge != null && qt && qt.quaiPerQoge ? Math.round(needQoge * qt.quaiPerQoge * 10) / 10 : null,
    passQoge: qt ? qt.passQoge : null, passQuai: qt ? qt.passQuai : null, discord: !!uid };
}
export async function uidStatus(uid) {
  const a = await redis('HGET', 'pb:link', uid);
  if (!a) return { linked: false };
  const s = await status(a);
  return { linked: true, ...s };
}
export async function holders() {
  const rows = (await redis('ZRANGE', 'pb:pass', '0', '-1', 'WITHSCORES')) || [];
  const out = [];
  for (let i = 0; i < rows.length; i += 2) out.push({ a: rows[i], since: Number(rows[i + 1]) });
  return out;
}

// "Mission leaders" board: everyone who burned QOGE. Pass holders first (oldest Pass first), then the rest by QOGE.
export async function board(limit = 200) {
  const [qs, us, ps] = await Promise.all([redis('HGETALL', 'pb:q'), redis('HGETALL', 'pb:usd'), redis('ZRANGE', 'pb:pass', '0', '-1', 'WITHSCORES')]);
  const toMap = arr => { const m = new Map(); for (let i = 0; i + 1 < (arr || []).length; i += 2) m.set(arr[i], Number(arr[i + 1])); return m; };
  const q = toMap(qs), u = toMap(us), p = toMap(ps);
  const rows = [...q.keys()].map(a => ({ a, q: Math.round(q.get(a) || 0), has: p.has(a), since: p.get(a) || null, share: p.has(a) ? 1 : Math.min(1, Math.round(((u.get(a) || 0) / PASS_USD) * 1000) / 1000) }));
  rows.sort((x, y) => (y.has - x.has) || (x.has ? x.since - y.since : y.q - x.q));
  return { leaders: rows.filter(r => r.has).length, burners: rows.length, total: Math.round(rows.reduce((s, r) => s + r.q, 0)), rows: rows.slice(0, limit) };
}
