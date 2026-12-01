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
      if (!/^0x00[0-9a-fA-F]{38}$/.test(a) || (e !== 'created' && e !== 'claimed')) return res.status(400).json({ ok: false, error: 'bad request' });
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
      const rl = 'gift:rl:' + ip, n = await redis('INCR', rl);
      if (Number(n) === 1) await redis('EXPIRE', rl, '600');
      if (Number(n) > 60) return res.status(429).json({ ok: false, error: 'slow down' });
      const key = a.toLowerCase();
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
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=600');
    res.status(200).json(await stats());
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ created: null, claimed: null, error: String(err.message || err).slice(0, 160) });
  }
};
