// X Handle core: link an X handle to a Quai wallet, so people can send QUAI by @name.
// Nothing here holds money: the site only stores "handle -> address" and the browser sends coins straight to it.
// Proof of the handle (free, no X API keys): the person posts a one-time code from that X account; the server
// reads the post through X's public oEmbed endpoint (publish.twitter.com, no auth) and checks author + code.
// (Optional, dormant unless X_API_KEY/X_API_SECRET are set: "Log in with X", OAuth 1.0a.)
// Proof of the wallet: a personal_sign of a fixed text that names the handle and the address.
// Redis: hd:<net>:<handle lowercase> -> JSON {a, h, id, t}; hd:addr:<address> -> hash net -> handle; hd:all (set).
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import { secp256k1 } from '@noble/curves/secp256k1';
import { keccak_256 } from '@noble/hashes/sha3';

const env = process.env;
export const NETS = { x: 'X' };
const R_URL = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
export async function redis(...cmd) {
  const res = await fetch(R_URL, { method: 'POST', headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await res.json();
  if (j.error) throw new Error('redis: ' + j.error);
  return j.result;
}

// ticket = base64url(JSON {n, h, id, t}) + '.' + hmac; key: HANDLES_SECRET, else derived from a server-only secret
const KEY = env.HANDLES_SECRET || createHash('sha256').update('qoge-handles:' + (env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || env.DISCORD_BOT_TOKEN || '')).digest('hex');
const b64 = s => Buffer.from(s).toString('base64url');
const mac = s => createHmac('sha256', KEY).update(s).digest('base64url');
export const cleanHandle = (net, h) => {
  h = String(h || '').trim().replace(/^@/, '');
  return net === 'dc' ? (/^[a-z0-9_.]{2,32}$/i.test(h) ? h : null) : (/^[A-Za-z0-9_]{1,32}$/.test(h) ? h : null);
};
export function makeTicket(net, handle, id) {
  const body = b64(JSON.stringify({ n: net, h: handle, id: String(id || ''), t: Date.now() }));
  return body + '.' + mac(body);
}
export function readTicket(tk, maxAgeMs = 2 * 3600e3) {
  const [body, sig] = String(tk || '').split('.');
  if (!body || !sig) return null;
  const a = Buffer.from(mac(body)), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  let p; try { p = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch (e) { return null; }
  if (!p || !NETS[p.n] || !cleanHandle(p.n, p.h) || Date.now() - p.t > maxAgeMs) return null;
  return p;
}
// one-time code for the X post: derived from the ticket, so it cannot be reused for another ticket
export const postCode = tk => 'XH-' + createHmac('sha256', KEY).update('code:' + String(tk)).digest('hex').slice(0, 8).toUpperCase();
export const postText = (h, code) => `Linking @${h} to my Quai wallet on qoge.fun/gift · ${code}`;

// read a post through X's public oEmbed endpoint and check that @handle wrote it and that it holds the code
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'", '#183': '·', middot: '·' };
const unent = t => t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => ENT[e.toLowerCase()] ?? (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : m));
export async function checkPost(url, handle, code) {
  const m = String(url || '').trim().match(/^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:[A-Za-z0-9_]{1,15}|i(?:\/web)?)\/status(?:es)?\/(\d{5,25})/i);
  if (!m) throw new Error('paste the link to your post (x.com/…/status/…)');
  const r = await fetch('https://publish.twitter.com/oembed?omit_script=1&dnt=true&url=' + encodeURIComponent('https://twitter.com/i/status/' + m[1]));
  if (!r.ok) throw new Error(r.status === 404 ? 'post not found: is it public and not deleted?' : 'X did not answer (' + r.status + '), try again in a minute');
  const j = await r.json();
  const author = String(j.author_url || '').replace(/\/+$/, '').split('/').pop();
  if (!author || author.toLowerCase() !== handle.toLowerCase()) throw new Error('this post is from @' + (author || '?') + ', not from @' + handle);
  const p = unent(String(j.html || '').split('</p>')[0].replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ');
  if (!p.toUpperCase().includes(code.toUpperCase())) throw new Error('the code ' + code + ' is not in this post');
  return { id: m[1], author };
}

// exactly what the wallet signs (shown to the person in Pelagus)
export const linkText = (p, addr, op = 'Link') => `${op} @${p.h} (${NETS[p.n]}) to ${addr.toLowerCase()} on X Handle (qoge.fun/gift). Ticket ${String(p.t)}`;

export function recoverPersonal(msg, sigHex) {
  const m = new TextEncoder().encode(msg), pre = new TextEncoder().encode('\x19Ethereum Signed Message:\n' + m.length);
  const buf = new Uint8Array(pre.length + m.length); buf.set(pre); buf.set(m, pre.length);
  const s = String(sigHex || '').replace(/^0x/, '');
  if (!/^[0-9a-f]{130}$/i.test(s)) throw new Error('bad signature');
  let v = parseInt(s.slice(128, 130), 16); if (v >= 27) v -= 27;
  const pub = secp256k1.Signature.fromCompact(s.slice(0, 128)).addRecoveryBit(v).recoverPublicKey(keccak_256(buf)).toRawBytes(false).slice(1);
  return '0x' + Buffer.from(keccak_256(pub).slice(-20)).toString('hex');
}

export async function link(p, addr, sig, op = 'Link') {
  addr = String(addr || '').toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(addr)) throw new Error('bad address');
  if (recoverPersonal(linkText(p, addr, op), sig) !== addr) throw new Error('the signature is not from this wallet');
  const key = `hd:${p.n}:${p.h.toLowerCase()}`;
  const old = await redis('GET', key);
  let o = null; if (old) { try { o = JSON.parse(old); } catch (e) {} }
  if (op === 'Unlink') {
    if (!o || o.a !== addr) throw new Error('only the wallet that is linked to @' + p.h + ' can unlink it');
    await redis('HDEL', 'hd:addr:' + o.a, p.n); await redis('DEL', key); await redis('SREM', 'hd:all', key); return { ok: true, unlinked: true };
  }
  if (o) await redis('HDEL', 'hd:addr:' + o.a, p.n);
  const rec = { a: addr, h: p.disp || p.h, id: p.id, t: Date.now() };
  await redis('SET', key, JSON.stringify(rec));
  await redis('HSET', 'hd:addr:' + addr, p.n, rec.h);
  await redis('SADD', 'hd:all', key);
  return { ok: true, net: p.n, h: rec.h, a: addr };
}
export async function resolve(net, h) {
  h = cleanHandle(net, h); if (!NETS[net] || !h) return null;
  const v = await redis('GET', `hd:${net}:${h.toLowerCase()}`);
  if (!v) return null;
  const r = JSON.parse(v);
  return { net, h: r.h, a: r.a, t: r.t };
}
export async function count() { return Number(await redis('SCARD', 'hd:all')) || 0; }

// ---------- X sign-in, OAuth 1.0a ("Log in with X": only the handle is read) ----------
// Env: X_API_KEY, X_API_SECRET (the X app's consumer keys). Callback URL in the X app:
//   https://www.qoge.fun/api/handles?action=x_cb
const pct = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
function oauthHeader(method, url, params, tokenSecret = '') {
  const o = { oauth_consumer_key: env.X_API_KEY, oauth_nonce: createHash('sha1').update(String(Math.random()) + Date.now()).digest('hex'),
    oauth_signature_method: 'HMAC-SHA1', oauth_timestamp: String(Math.floor(Date.now() / 1000)), oauth_version: '1.0', ...params };
  const base = method + '&' + pct(url) + '&' + pct(Object.keys(o).sort().map(k => pct(k) + '=' + pct(o[k])).join('&'));
  o.oauth_signature = createHmac('sha1', pct(env.X_API_SECRET) + '&' + pct(tokenSecret)).update(base).digest('base64');
  return 'OAuth ' + Object.keys(o).filter(k => k.startsWith('oauth_')).sort().map(k => pct(k) + '="' + pct(o[k]) + '"').join(', ');
}
export const xReady = () => !!(env.X_API_KEY && env.X_API_SECRET);
export async function xStart(callback) {
  const url = 'https://api.x.com/oauth/request_token';
  const r = await fetch(url, { method: 'POST', headers: { authorization: oauthHeader('POST', url, { oauth_callback: callback }) } });
  const q = new URLSearchParams(await r.text());
  if (!r.ok || q.get('oauth_callback_confirmed') !== 'true') throw new Error('X request_token failed (' + r.status + ')');
  await redis('SET', 'hd:xo:' + q.get('oauth_token'), q.get('oauth_token_secret'), 'EX', '900');
  return 'https://api.x.com/oauth/authenticate?oauth_token=' + encodeURIComponent(q.get('oauth_token'));
}
export async function xFinish(token, verifier) {
  const secret = await redis('GET', 'hd:xo:' + token);
  if (!secret) throw new Error('X sign-in expired, try again');
  await redis('DEL', 'hd:xo:' + token);
  const url = 'https://api.x.com/oauth/access_token';
  const r = await fetch(url, { method: 'POST', headers: { authorization: oauthHeader('POST', url, { oauth_token: token, oauth_verifier: verifier }, secret), 'content-type': 'application/x-www-form-urlencoded' }, body: 'oauth_verifier=' + pct(verifier) });
  const q = new URLSearchParams(await r.text());
  if (!r.ok || !q.get('screen_name')) throw new Error('X access_token failed (' + r.status + ')');
  return makeTicket('x', q.get('screen_name'), q.get('user_id'));   // the user's X tokens are not kept
}
