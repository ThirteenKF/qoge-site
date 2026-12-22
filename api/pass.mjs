// QOGE Pass API (logic in api/_passcore.mjs). Pass = burn QOGE worth 100 USD in total (counted automatically from
// the burn address). It is the right to vote in the future decisions of the rescue mission (DAO) and gives the
// "QOGE Pass" role in Discord when the wallet is linked (see /pass in api/discord.mjs).
//   GET  /api/pass?action=quote              -> { passQoge, passQuai, quaiPerQoge }
//   GET  /api/pass?action=status&addr=0x…    -> { burned, has, share, needQoge, needQuai, passQoge, passQuai, discord }
//   GET  /api/pass?action=tag&uid=<discord>  -> { tag }  9-digit tag the site adds to the burn amount (links Discord)
//   GET  /api/pass?action=holders            -> { holders: [{ a, since }] }   for future DAO votes
//   GET  /api/pass?action=board              -> { leaders, burners, total, rows: [{ a, q, has, since, share }] }  mission leaders board
//   POST /api/pass?action=scan               -> read new burns now (after a burn on the site)
import { scanBurns, status, quote, tagFor, cleanUid, holders, board } from './_passcore.mjs';

function send(res, code, body, cache) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', cache || 'no-store');
  return res.status(code).json(body);
}

export default async function handler(req, res) {
  try {
    const q = req.query || {}, act = String(q.action || '');
    if (act === 'quote') return send(res, 200, await quote(), 'public, max-age=60, s-maxage=120');
    if (act === 'tag') { const uid = cleanUid(q.uid); if (!uid) return send(res, 400, { error: 'bad uid' }); return send(res, 200, { tag: await tagFor(uid) }); }
    if (act === 'board') { await scanBurns(45).catch(() => null); return send(res, 200, await board(), 'public, max-age=30, s-maxage=60'); }
    if (act === 'holders') return send(res, 200, { holders: await holders() }, 'public, max-age=60, s-maxage=120');
    if (act === 'status') {
      const a = String(q.addr || '').toLowerCase();
      if (!/^0x[0-9a-f]{40}$/.test(a)) return send(res, 400, { error: 'bad address' });
      await scanBurns(45).catch(() => null);
      return send(res, 200, await status(a));
    }
    if (act === 'scan' && req.method === 'POST') return send(res, 200, await scanBurns(8));
    await scanBurns(60).catch(() => null);
    return send(res, 200, { holders: (await holders()).length });
  } catch (e) {
    return send(res, 500, { error: String(e.message || e).slice(0, 200) });
  }
}
