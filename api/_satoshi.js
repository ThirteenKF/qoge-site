// Satoshi-era coin watcher for the QNN news page ("Coins from Satoshi's era" card + breaking bar).
//
// Every run looks at new Bitcoin blocks (raw blocks from the public mempool.space API, no keys) and finds inputs that
// spend early pay-to-public-key outputs (the scriptSig is a single signature; 2009-2010 mining rewards look like that).
// Each such input is checked: is the spent output a mining reward (coinbase) from 2009-2010? If yes, the move is stored.
// "Patoshi" hint: blocks up to 54,316 whose header nonce has its last byte in 0-9 or 19-58 (the pattern researchers
// use to attribute blocks to Satoshi's miner). It is an estimate, not proof: about 1 in 6 other blocks of that time
// also fits, so the page and the alert say "fits the Patoshi pattern", never "Satoshi moved".
//
//   GET /api/rug?sat=1    -> JSON for the page (runs a short scan first if the last one is older than 12 min)
//   GET /api/rug?sat=run  -> scan now (called every 10 min by .github/workflows/satoshi-watch.yml)
//
// State in Upstash Redis (same store as the bots): sat:h (last scanned height), sat:ev (moves, newest first),
// sat:d:<YYYY-MM-DD> (BTC moved that UTC day), sat:last (time of the last scan), sat:lock.
// Alert to the owner in Telegram (TELEGRAM_BOT_TOKEN + TELEGRAM_OWNER_ID) when a move fits the Patoshi pattern
// or one transaction moves 500 BTC or more. Nothing is posted publicly by the bot.

const MP = 'https://mempool.space/api';
const env = (typeof process !== 'undefined' && process.env) || {};
const R_URL = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
const UA = { 'user-agent': 'qoge-site-satoshi-watch/1.0 (+https://www.qoge.fun/news/)' };
const PATOSHI_MAX = 54316, BIG = 500, BACKFILL = 500, KEEP = 500;

async function redis(...cmd) {
  if (!R_URL) throw new Error('redis not configured');
  const r = await fetch(R_URL, { method: 'POST', headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error('redis: ' + j.error);
  return j.result;
}
async function get(path, kind = 'json') {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(MP + path, { headers: UA });
      if (r.ok) return kind === 'json' ? r.json() : kind === 'bin' ? new Uint8Array(await r.arrayBuffer()) : (await r.text()).trim();
      if (r.status === 404) return null;
    } catch (e) { if (i) throw e; }
    await new Promise(s => setTimeout(s, 700));
  }
  throw new Error('mempool.space ' + path);
}

// ---- raw block parser (only what we need) ----
const hex = (b) => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const rev = (b) => hex(Uint8Array.from(b).reverse());
async function txid(bytes) {
  const a = await crypto.subtle.digest('SHA-256', bytes), b = await crypto.subtle.digest('SHA-256', a);
  return rev(new Uint8Array(b));
}
function parseBlock(B) {
  let p = 0;
  const u32 = () => { const v = B[p] | B[p + 1] << 8 | B[p + 2] << 16 | (B[p + 3] << 24 >>> 0); p += 4; return v >>> 0; };
  const vi = () => { const f = B[p++]; if (f < 0xfd) return f; if (f === 0xfd) { const v = B[p] | B[p + 1] << 8; p += 2; return v; } if (f === 0xfe) return u32(); const lo = u32(), hi = u32(); return hi * 4294967296 + lo; };
  p = 68; const time = u32(); p = 76; const nonce = u32(); p = 80;
  const n = vi(), out = [];
  for (let t = 0; t < n; t++) {
    const start = p; p += 4;
    let sw = false; if (B[p] === 0 && B[p + 1] === 1) { sw = true; p += 2; }
    const body = p, nin = vi(), ins = [];
    for (let i = 0; i < nin; i++) {
      const prev = rev(B.subarray(p, p + 32)); p += 32; const vout = u32(); const sl = vi(); const s = B.subarray(p, p + sl); p += sl + 4;
      ins.push({ prev, vout, p2pk: sl >= 0x47 && sl <= 0x4a && s[0] === sl - 1 && s[0] >= 0x46 && s[0] <= 0x49 && s[1] === 0x30 });
    }
    const nout = vi(); for (let o = 0; o < nout; o++) { p += 8; const sl = vi(); p += sl; }
    const bodyEnd = p;
    if (sw) for (let i = 0; i < nin; i++) { const k = vi(); if (k) ins[i].p2pk = false; for (let j = 0; j < k; j++) { const l = vi(); p += l; } }
    p += 4;
    if (t > 0 && ins.some(x => x.p2pk)) out.push({ ins: ins.filter(x => x.p2pk), start, body, bodyEnd, end: p, sw });
  }
  return { time, nonce, cand: out, B };
}
async function candTxid(blk, c) {
  const B = blk.B;
  if (!c.sw) return txid(B.subarray(c.start, c.end));
  const v = new Uint8Array(4 + (c.bodyEnd - c.body) + 4);
  v.set(B.subarray(c.start, c.start + 4), 0); v.set(B.subarray(c.body, c.bodyEnd), 4); v.set(B.subarray(c.end - 4, c.end), 4 + c.bodyEnd - c.body);
  return txid(v);
}

// ---- Patoshi hint for an early block (one call: the spent tx already tells us its block hash) ----
async function patoshi(h, hash) {
  if (h > PATOSHI_MAX || !hash) return false;
  const b = await get('/block/' + hash); if (!b) return false;
  const lsb = b.nonce & 0xff;
  return lsb <= 9 || (lsb >= 19 && lsb <= 58);
}

// run fn over items with at most `n` requests in flight (keeps mempool.space happy, still much faster than one by one)
async function pool(items, n, fn) {
  const out = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (k < items.length) { const i = k++; out[i] = await fn(items[i], i); } }));
  return out;
}

// all 2009-2010 coinbase moves inside one raw block
async function blockMoves(n) {
  const hash = await get('/block-height/' + n, 'text');
  if (!hash) throw new Error('no block ' + n);
  const raw = await get('/block/' + hash + '/raw', 'bin');
  if (!raw) throw new Error('no raw block ' + n);
  const blk = parseBlock(raw);
  const ev = await pool(blk.cand, 3, async (c) => {
    const from = (await pool(c.ins, 6, async (i) => {   // every input: no cap, a sweep can spend hundreds of rewards in one tx
      const pt = await get('/tx/' + i.prev);
      if (!pt || !pt.vin || !pt.vin[0] || !pt.vin[0].is_coinbase || !pt.status || !pt.status.block_time) return null;
      const y = new Date(pt.status.block_time * 1000).getUTCFullYear();
      if (y > 2010) return null;
      const o = pt.vout[i.vout]; if (!o) return null;
      return { h: pt.status.block_height, y, v: o.value / 1e8, p: await patoshi(pt.status.block_height, pt.status.block_hash) };
    })).filter(Boolean);
    if (!from.length) return null;
    const id = await candTxid(blk, c), tx = await get('/tx/' + id);
    const to = tx ? tx.vout.filter(o => o.scriptpubkey_address).sort((a, b) => b.value - a.value).slice(0, 3).map(o => ({ a: o.scriptpubkey_address, v: o.value / 1e8 })) : [];
    return { tx: id, h: n, t: blk.time, btc: +from.reduce((s, f) => s + f.v, 0).toFixed(8), p: from.some(f => f.p), from, to };
  });
  return { n, t: blk.time, ev: ev.filter(Boolean) };
}

async function alert(e) {
  const tok = env.TELEGRAM_BOT_TOKEN, own = env.TELEGRAM_OWNER_ID;
  if (!tok || !own) return;
  const yr = [...new Set(e.from.map(f => f.y))].join('/'), bl = e.from.map(f => f.h.toLocaleString('ru-RU')).slice(0, 5).join(', ');
  const text = `⛏ <b>Монеты эпохи Сатоши сдвинулись</b>\n${e.btc.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} BTC — награды майнинга ${yr} (блок ${bl}${e.from.length > 5 ? '…' : ''})` +
    (e.p ? `\n⚠️ Похоже на Patoshi (признак по nonce, не доказательство)` : '') +
    `\nКуда: ${e.to.map(t => t.a.slice(0, 10) + '…').join(', ') || '—'}` +
    `\n<a href="https://mempool.space/tx/${e.tx}">Транзакция</a> · блок ${e.h.toLocaleString('ru-RU')}\n\nНа сайте это уже видно в карточке; срочная строка включилась сама. В канал — только если решишь.`;
  try { await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: own, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }) }); } catch (_) {}
}

// one scan: as many new blocks as fit into `budget` ms. Blocks are fetched a few at a time (PAR) so the watcher
// catches up after a pause; every tx is counted once (sat:x:<txid>), even if a run is cut off half way.
const PAR = 4;
export async function scan(budget = 18000) {
  const t0 = Date.now();
  if (!(await redis('SET', 'sat:lock', '1', 'NX', 'EX', String(Math.ceil(budget / 1000) + 45)))) return { busy: true };
  const done = [];
  try {
    const tip = +(await get('/blocks/tip/height', 'text'));
    await redis('SET', 'sat:tip', String(tip));
    let h = +(await redis('GET', 'sat:h') || 0);
    if (!h || tip - h > 3000) h = tip - BACKFILL;
    while (h < tip && Date.now() - t0 < budget) {
      const batch = [];
      for (let n = h + 1; n <= Math.min(tip, h + PAR); n++) batch.push(n);
      const res = await Promise.all(batch.map(n => blockMoves(n).catch(e => ({ n, err: String(e.message || e) }))));
      for (const b of res) {                       // write strictly in height order, stop at the first failed block
        if (b.err) { done.push({ h: b.n, error: b.err }); h = tip; break; }
        for (const e of b.ev) {
          if (!(await redis('SET', 'sat:x:' + e.tx, '1', 'NX', 'EX', String(45 * 86400)))) continue; // already counted
          await redis('LPUSH', 'sat:ev', JSON.stringify(e));
          const d = 'sat:d:' + new Date(e.t * 1000).toISOString().slice(0, 10);
          await redis('INCRBYFLOAT', d, String(e.btc)); await redis('EXPIRE', d, String(40 * 86400));
          if ((e.p || e.btc >= BIG) && Date.now() / 1000 - e.t < 6 * 3600) await alert(e);
        }
        if (b.ev.length) await redis('LTRIM', 'sat:ev', '0', String(KEEP - 1));
        await redis('SET', 'sat:h', String(b.n)); await redis('SET', 'sat:ht', String(b.t));
        done.push({ h: b.n, moves: b.ev.length });
      }
      h = +(await redis('GET', 'sat:h') || h);
      if (done.length && done[done.length - 1].error) break;
    }
    await redis('SET', 'sat:last', String(Math.floor(Date.now() / 1000)));
    return { tip, h, behind: tip - h, blocks: done };
  } finally { await redis('DEL', 'sat:lock'); }
}

// data for the page
export async function state() {
  const last = +(await redis('GET', 'sat:last') || 0);
  let run = null;
  if (Date.now() / 1000 - last > 720) { try { run = await scan(8000); } catch (e) { run = { error: String(e.message || e) }; } }
  const [h, raw, tip, ht] = await Promise.all([redis('GET', 'sat:h'), redis('LRANGE', 'sat:ev', '0', String(KEEP - 1)), redis('GET', 'sat:tip'), redis('GET', 'sat:ht')]);
  const ev = (raw || []).map(x => { try { return JSON.parse(x); } catch (_) { return null; } }).filter(Boolean);
  const now = Date.now() / 1000, days = [];
  for (let i = 0; i < 30; i++) days.push('sat:d:' + new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  const dv = await redis('MGET', ...days);
  const d24 = ev.filter(e => now - e.t < 86400);
  return {
    h: +h || 0, upd: +(await redis('GET', 'sat:last') || 0),
    behind: run && run.behind != null ? run.behind : Math.max(0, (+tip || 0) - (+h || 0)), ht: +ht || 0,
    s24: +d24.reduce((s, e) => s + e.btc, 0).toFixed(2), n24: d24.length,
    s30: +(dv || []).reduce((s, v) => s + (+v || 0), 0).toFixed(2),
    p30: ev.filter(e => e.p && now - e.t < 30 * 86400).length,
    ev: ev.slice(0, 12),
    big: ev.filter(e => (e.p || e.btc >= BIG) && now - e.t < 86400).slice(0, 1)[0] || null,
  };
}
