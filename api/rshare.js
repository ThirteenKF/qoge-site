// Vercel Edge Function: share page for one Rug Radar check. Served at /r?a=0x…&l=<en|ru>&t=<hour> (rewrite in vercel.json).
// X/Telegram read the Open Graph tags and show the card from /api/rcard; people who open the link land on the radar page.
export const config = { runtime: 'edge' };

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const V = { en: { green: 'no obvious risks', yellow: 'some things to watch', red: 'high risk' }, ru: { green: 'явных рисков нет', yellow: 'есть на что обратить внимание', red: 'высокий риск' } };

export default async function handler(req) {
  const url = new URL(req.url), q = url.searchParams;
  const l = q.get('l') === 'ru' ? 'ru' : 'en', a = (q.get('a') || '').toLowerCase();
  const page = url.origin + '/radar/' + (/^0x[0-9a-f]{40}$/.test(a) ? '?t=' + a + '&lang=' + l : '?lang=' + l);
  // hour bucket in the image URL: X caches images by URL, so a later share shows a fresh check
  const v = q.get('t') || Math.floor(Date.now() / 36e5);
  const img = /^0x[0-9a-f]{40}$/.test(a) ? url.origin + '/api/rcard?a=' + a + '&l=' + l + '&v=' + encodeURIComponent(v) : url.origin + '/radar/og.jpg';
  let title = l === 'ru' ? 'Rug Radar · проверка токена Quai' : 'Rug Radar · Quai token check';
  try {   // the name and verdict in the title; short wait, the check is usually cached by then
    const d = await (await fetch(url.origin + '/api/rug?a=' + a, { signal: AbortSignal.timeout(2500) })).json();
    if (d && d.token && d.verdict) title = '$' + d.token.symbol + ' · ' + d.score + '/100 · ' + V[l][d.verdict] + ' · Rug Radar';
  } catch (e) {}
  const desc = l === 'ru' ? 'Права создателя, держатели, связанные кошельки и ликвидность. Бесплатная проверка любого токена Quai на qoge.fun/radar.'
    : 'Creator powers, holders, linked wallets and liquidity. Free check of any Quai token at qoge.fun/radar.';
  const html = '<!doctype html><html lang="' + l + '"><head><meta charset="utf-8">' +
    '<title>' + esc(title) + '</title><meta name="description" content="' + esc(desc) + '">' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="QNN · $QOGE">' +
    '<meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '">' +
    '<meta property="og:url" content="' + esc(url.href) + '">' +
    '<meta property="og:image" content="' + esc(img) + '"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="675">' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@QOGEofficial">' +
    '<meta name="twitter:title" content="' + esc(title) + '"><meta name="twitter:description" content="' + esc(desc) + '">' +
    '<meta name="twitter:image" content="' + esc(img) + '">' +
    '<meta http-equiv="refresh" content="0;url=' + esc(page) + '"></head>' +
    '<body style="background:#050505;color:#f2f2f2;font-family:sans-serif"><a href="' + esc(page) + '" style="color:#e3262b">Rug Radar</a>' +
    '<script>location.replace(' + JSON.stringify(page) + ')</script></body></html>';
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300, s-maxage=600' } });
}
