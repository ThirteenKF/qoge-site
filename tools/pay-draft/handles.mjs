// X Handle API (logic in api/_handles.mjs). Pay anyone on Quai by their @handle; the site never holds coins.
//   GET  /api/handles?action=resolve&net=x&h=<handle>       -> { net, h, a, t } | 404
//   GET  /api/handles?action=code&h=<handle>                -> { tk, code, text }  (one-time code to post on X, 2 h)
//   GET  /api/handles?action=stats                          -> { linked, x }   (x = X sign-in is set up)
//   GET  /api/handles?action=ticket&tk=<ticket>             -> { net, h }      (what the ticket links)
//   GET  /api/handles?action=x_start                        -> 302 to X sign-in
//   GET  /api/handles?action=x_cb&oauth_token&oauth_verifier-> 302 to /gift/?link=<ticket>
//   POST /api/handles?action=link   { tk, addr, sig, post } -> { ok }  (post = link to the X post with the code)
//   POST /api/handles?action=unlink { tk, addr, sig }       -> { ok }  (only the linked wallet)
import { resolve, count, readTicket, makeTicket, cleanHandle, postCode, postText, checkPost, link, xReady, xStart, xFinish, NETS } from './_handles.mjs';
import { randomBytes } from 'node:crypto';

function send(res, code, body, cache) {
  res.setHeader('Cache-Control', cache || 'no-store');
  return res.status(code).json(body);
}
const SITE = 'https://www.qoge.fun';

export default async function handler(req, res) {
  try {
    const q = req.query || {}, act = String(q.action || '');
    if (act === 'resolve') {
      const r = await resolve(String(q.net || ''), String(q.h || ''));
      return r ? send(res, 200, r, 'public, max-age=20, s-maxage=30') : send(res, 404, { error: 'not linked' }, 'public, max-age=10');
    }
    if (act === 'stats') return send(res, 200, { linked: await count(), x: xReady() }, 'public, max-age=60, s-maxage=60');
    if (act === 'code') {
      const h = cleanHandle('x', q.h); if (!h || h.length > 15) return send(res, 400, { error: 'X handles use letters, digits and _ (up to 15)' });
      const tk = makeTicket('x', h, 'c:' + randomBytes(6).toString('hex')), code = postCode(tk);
      return send(res, 200, { tk, h, code, text: postText(h, code) });
    }
    if (act === 'ticket') { const p = readTicket(q.tk); return p ? send(res, 200, { net: p.n, h: p.h, name: NETS[p.n], t: p.t }) : send(res, 400, { error: 'link expired, start again' }); }
    if (act === 'x_start') {
      if (!xReady()) return send(res, 503, { error: 'X sign-in is not set up yet' });
      res.setHeader('Location', await xStart(SITE + '/api/handles?action=x_cb')); return res.status(302).end();
    }
    if (act === 'x_cb') {
      let to = SITE + '/gift/?xerr=1';
      if (q.oauth_token && q.oauth_verifier) { try { to = SITE + '/gift/?link=' + encodeURIComponent(await xFinish(String(q.oauth_token), String(q.oauth_verifier))); } catch (e) {} }
      res.setHeader('Location', to); return res.status(302).end();
    }
    if ((act === 'link' || act === 'unlink') && req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const p = readTicket(b.tk); if (!p) return send(res, 400, { error: 'the code expired (2 hours), get a new one' });
      if (act === 'link' && !/^\d+$/.test(p.id)) {   // code tickets ('c:…') need the X post; OAuth tickets carry the X user id
        const pr = await checkPost(b.post, p.h, postCode(b.tk)).catch(e => ({ err: e.message }));
        if (pr.err) return send(res, 400, { error: pr.err });
        p.id = 'post:' + pr.id; p.disp = pr.author;   // keep X's own spelling of the handle
      }
      try { return send(res, 200, await link(p, b.addr, b.sig, act === 'unlink' ? 'Unlink' : 'Link')); }
      catch (e) { return send(res, 400, { error: e.message }); }
    }
    return send(res, 400, { error: 'unknown action' });
  } catch (e) { return send(res, 500, { error: String(e.message || e).slice(0, 200) }); }
}
