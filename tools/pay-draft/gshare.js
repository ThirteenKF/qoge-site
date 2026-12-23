// Vercel Edge Function: light share page for the gift postcards, served at /g (rewrite in vercel.json).
// X/Telegram read the Open Graph tags here and show gift/og.jpg; people who open the link land on /gift/qr/ (the QR gift maker; /gift/ is @Pay now).
// Bump ?v= (in xShare() of gift/index.html) whenever gift/og.jpg changes: X caches the card per shared URL.
// Never put a gift key into this link: it is only for "brag" posts.
export const config = { runtime: 'edge' };

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export default async function handler(req) {
  const url = new URL(req.url), q = url.searchParams;
  const l = q.get('l') === 'ru' ? 'ru' : 'en';
  const v = (q.get('v') || '4').replace(/[^\w.-]/g, '').slice(0, 12) || '4';
  const page = url.origin + '/gift/qr/' + (l === 'ru' ? '?lang=ru' : '');
  const img = url.origin + '/gift/og.jpg?v=' + v;
  const title = l === 'ru' ? 'Подарок с Марса: QUAI или $QOGE в одном QR-коде' : 'A gift from Mars: QUAI or $QOGE in one QR code';
  const desc = l === 'ru' ? 'Положи QUAI или $QOGE в открытку. Друг сканирует QR, вставляет адрес Blip и забирает монеты.'
    : 'Put QUAI or $QOGE into a postcard. A friend scans the QR, pastes a Blip address and takes the coins.';
  const html = '<!doctype html><html lang="' + l + '"><head><meta charset="utf-8">' +
    '<title>' + esc(title) + '</title><meta name="description" content="' + esc(desc) + '">' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="$QOGE">' +
    '<meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '">' +
    '<meta property="og:url" content="' + esc(url.href) + '">' +
    '<meta property="og:image" content="' + esc(img) + '"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@QOGEofficial">' +
    '<meta name="twitter:title" content="' + esc(title) + '"><meta name="twitter:description" content="' + esc(desc) + '">' +
    '<meta name="twitter:image" content="' + esc(img) + '">' +
    '<meta http-equiv="refresh" content="0;url=' + esc(page) + '"></head>' +
    '<body style="background:#0b0e1d;color:#f4f0ec;font-family:sans-serif"><a href="' + esc(page) + '" style="color:#ffcf4a">QOGE Gift</a>' +
    '<script>location.replace(' + JSON.stringify(page) + ')</script></body></html>';
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300, s-maxage=600' } });
}
