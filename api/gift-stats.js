// Vercel Serverless Function: public counter for the gift postcards page (www.qoge.fun/gift/).
//
//   GET  /api/gift-stats                      -> { created, claimed }   (edge-cached 60 s)
//   POST /api/gift-stats {e:"created"|"claimed", a:"0x00…"}  -> { ok }
//
// The page reports only the PUBLIC address of a gift envelope, never its key. Every report is checked on chain
// before it counts, so the counter cannot be inflated with made-up events:
//   created  - the envelope holds QUAI or $QOGE right now;
//   claimed  - the envelope was counted as created before and has sent at least one transaction.
// Data in Upstash Redis (same database as the Discord bot): sets gift:created and gift:claimed (envelope addresses).
//
// Thank-you notes from the friend to the sender:
//   POST {e:"thanks", a, c, p, s}  - c = the note, ENCRYPTED in the browser with a key made from the gift key
//                                    (only the sender and the friend can read it; the server cannot);
//                                    p = public key of the envelope, s = its signature (r||s) of
//                                    sha256("qoge-thanks-v1:" + a + ":" + c). Accepted only when the signature
//                                    matches the envelope address and the gift was claimed. One note per gift.
//   GET  ?thx=0x..,0x..            -> { thx: { addr: c } }  (encrypted notes, max 40 addresses)
const crypto = require('crypto');
const R_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const RPC = 'https://rpc.quai.network/cyprus1';
const QOGE = '0x0048848cA70eA1560577B4725A84b23B6bC589e2';
const CREATED = 'gift:created', CLAIMED = 'gift:claimed';

async function redis(...cmd) {
  if (!R_URL || !R_TOKEN) throw new Error('Redis is not configured');
  const r = await fetch(R_URL, { method: 'POST', headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmd), signal: AbortSignal.timeout(8000) });
  const j = await r.json(); if (j.error) throw new Error('redis: ' + j.error); return j.result;
}
async function rpc(method, params) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(8000) });
  const j = await r.json(); if (j.error) throw new Error(j.error.message || 'rpc error'); return j.result;
}
const big = h => BigInt(h || '0x0');
const THX = 'gift:thx:';

// keccak-256 (Ethereum/Quai flavour) - turns a public key into an address
const RC = [1n, 0x8082n, 0x800000000000808an, 0x8000000080008000n, 0x808bn, 0x80000001n, 0x8000000080008081n, 0x8000000000008009n, 0x8an, 0x88n, 0x80008009n, 0x8000000an, 0x8000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n, 0x800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x80000001n, 0x8000000080008008n];
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
const M64 = (1n << 64n) - 1n, rl = (x, n) => n ? ((x << BigInt(n)) | (x >> BigInt(64 - n))) & M64 : x;
function kf(s) {
  for (let r = 0; r < 24; r++) {
    const C = [0, 1, 2, 3, 4].map(x => s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20]);
    for (let x = 0; x < 5; x++) { const D = C[(x + 4) % 5] ^ rl(C[(x + 1) % 5], 1); for (let y = 0; y < 25; y += 5) s[y + x] ^= D; }
    const B = new Array(25);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rl(s[x + 5 * y], ROT[x + 5 * y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 25; y += 5) s[y + x] = B[y + x] ^ ((~B[y + (x + 1) % 5]) & M64 & B[y + (x + 2) % 5]);
    s[0] ^= RC[r];
  }
}
function keccak256(buf) {
  const rate = 136, p = Buffer.alloc(Math.floor(buf.length / rate) * rate + rate); buf.copy(p); p[buf.length] ^= 1; p[p.length - 1] ^= 0x80;
  const s = new Array(25).fill(0n);
  for (let o = 0; o < p.length; o += rate) { for (let i = 0; i < 17; i++) s[i] ^= p.readBigUInt64LE(o + i * 8); kf(s); }
  const out = Buffer.alloc(32); for (let i = 0; i < 4; i++) out.writeBigUInt64LE(s[i], i * 8); return out;
}
// true when s (64 bytes r||s, hex) is a valid signature of msg by public key p (0x04 + 64 bytes, hex) and p belongs to address a
function signedBy(a, msg, p, s) {
  if (!/^0x04[0-9a-fA-F]{128}$/.test(p) || !/^0x[0-9a-fA-F]{128}$/.test(s)) return false;
  const P = Buffer.from(p.slice(2), 'hex');
  if ('0x' + keccak256(P.subarray(1)).subarray(12).toString('hex') !== a.toLowerCase()) return false;
  try {
    const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'secp256k1', x: P.subarray(1, 33).toString('base64url'), y: P.subarray(33).toString('base64url') }, format: 'jwk' });
    return crypto.verify('sha256', Buffer.from(msg), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s.slice(2), 'hex'));
  } catch (e) { return false; }
}

async function stats() {
  const [created, claimed] = await Promise.all([redis('SCARD', CREATED), redis('SCARD', CLAIMED)]);
  return { created: Number(created) || 0, claimed: Number(claimed) || 0 };
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'POST') {
      res.setHeader('Cache-Control', 'no-store');
      let b = req.body;
      if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
      b = b || {};
      const a = String(b.a || ''), e = String(b.e || '');
      if (!/^0x00[0-9a-fA-F]{38}$/.test(a) || (e !== 'created' && e !== 'claimed' && e !== 'thanks')) return res.status(400).json({ ok: false, error: 'bad request' });
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
      const rl = 'gift:rl:' + ip, n = await redis('INCR', rl);
      if (Number(n) === 1) await redis('EXPIRE', rl, '600');
      if (Number(n) > 60) return res.status(429).json({ ok: false, error: 'slow down' });
      const key = a.toLowerCase();
      if (e === 'thanks') {
        const c = String(b.c || ''), p = String(b.p || ''), sg = String(b.s || '');
        if (!/^[A-Za-z0-9_-]{40,1400}$/.test(c)) return res.status(400).json({ ok: false, error: 'bad note' });
        if (!signedBy(a, 'qoge-thanks-v1:' + key + ':' + c, p, sg)) return res.status(403).json({ ok: false, error: 'bad signature' });
        const nonce = big(await rpc('quai_getTransactionCount', [a, 'latest']));
        if (nonce === 0n) return res.status(200).json({ ok: false, error: 'not claimed' });
        const set = await redis('SET', THX + key, c, 'NX', 'EX', '31536000');
        return res.status(200).json(set ? { ok: true } : { ok: false, error: 'exists' });
      }
      if (e === 'created') {
        const [q, t] = await Promise.all([
          rpc('quai_getBalance', [a, 'latest']).then(big),
          rpc('quai_call', [{ to: QOGE, data: '0x70a08231' + key.slice(2).padStart(64, '0') }, 'latest']).then(big),
        ]);
        if (q === 0n && t === 0n) return res.status(200).json({ ok: false, error: 'not funded' });
        await redis('SADD', CREATED, key);
      } else {
        if (!Number(await redis('SISMEMBER', CREATED, key))) return res.status(200).json({ ok: false, error: 'unknown gift' });
        const nonce = big(await rpc('quai_getTransactionCount', [a, 'latest']));
        if (nonce === 0n) return res.status(200).json({ ok: false, error: 'not claimed' });
        await redis('SADD', CLAIMED, key);
      }
      return res.status(200).json({ ok: true, ...(await stats()) });
    }
    const tq = req.query && req.query.thx;
    if (tq) {
      const list = [...new Set(String(tq).split(',').map(x => x.trim().toLowerCase()).filter(x => /^0x00[0-9a-f]{38}$/.test(x)))].slice(0, 40);
      const vals = list.length ? await redis('MGET', ...list.map(x => THX + x)) : [];
      const thx = {}; list.forEach((x, i) => { if (vals[i]) thx[x] = vals[i]; });
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ thx });
    }
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=600');
    res.status(200).json(await stats());
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ created: null, claimed: null, error: String(err.message || err).slice(0, 160) });
  }
};
module.exports.signedBy = signedBy; // for tests
