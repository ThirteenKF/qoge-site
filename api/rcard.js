// Vercel Edge Function: share card PNG (1200x675) for one Rug Radar check.
// GET /api/rcard?a=0x…&l=<en|ru>&v=<hour>
// The result is computed here from /api/rug (never taken from the URL, so nobody can make a card with a fake score).
// Shared through /r?a=&l= (api/rshare.js) so X/Telegram show the card under the link.
import { ImageResponse } from '@vercel/og';

export const config = { runtime: 'edge' };

// retro radar screen, same look as radar/index.html
const BG = '#020a04', PAPER = '#d8ffdd', TXT2 = '#9fe6aa', MUTE = '#4fa25e', G = '#39ff6a', RED = '#e3262b';
const COL = { green: '#39ff6a', yellow: '#e8ff3a', red: '#ff4d4f' }, DOT = { bad: '#ff4d4f', warn: '#e8ff3a', ok: '#39ff6a', info: '#59b8ff' };
const TAG = { bad: '[RUG?]', warn: '[WARN]', ok: '[OK]' };

const T = {
  en: {
    tag: 'QNN · RUG RADAR', sub: 'QUAI NETWORK TOKEN CHECK', site: 'qoge.fun/radar', at: 'checked',
    v: { green: 'No obvious risks found', yellow: 'Some things to watch', red: 'High risk' },
    cnt: c => c.bad + ' risks · ' + c.warn + ' warnings · ' + c.ok + ' OK', good: 'What is fine',
    c: {
      power_M: 'Creator can mint new tokens', power_K: "Can burn others' tokens", power_P: 'Transfers can be paused', power_B: 'Has a blacklist',
      power_F: 'Taxes can be changed', power_L: 'Trade limits can be set', power_T: 'Trading switch', power_U: 'Code can be replaced', power_W: 'Can withdraw from contract',
      proxy: 'Upgradeable proxy', owner: c => ({ owner: 'Contract has an owner', renounced: 'Ownership renounced', none: 'No owner', roles: 'Admin roles' })[c.status], powers: 'No dangerous functions', top1: c => 'Top wallet holds ' + c.pct + '%',
      top10: c => 'Top 10 wallets hold ' + c.pct + '%', creator: c => 'Creator holds ' + c.pct + '%', holders: c => c.n + ' holders',
      liq_size: c => 'Liquidity ≈ $' + Math.round(c.usd || 0).toLocaleString('en-US'), liq_lock: c => c.pct >= 90 ? c.pct + '% of liquidity burned' : 'One wallet can pull ' + c.top + '% of liquidity',
      liq_curve: 'Liquidity locked in the curve', liq_none: 'No liquidity pool found', sells: c => c.sellers >= 2 ? c.sellers + ' wallets sold recently' : 'Few or no recent sells',
      links: c => c.members + ' linked wallets hold ' + c.pct + '%', fresh: c => c.n + ' of ' + c.of + ' top wallets are new', dev: c => 'Creator sent ' + c.gave + '% to other wallets',
      template: 'Standard launchpad contract', age: c => c.days + ' days old',
    },
  },
  ru: {
    tag: 'QNN · RUG RADAR', sub: 'ПРОВЕРКА ТОКЕНА QUAI NETWORK', site: 'qoge.fun/radar', at: 'проверено',
    v: { green: 'Явных рисков не найдено', yellow: 'Есть на что обратить внимание', red: 'Высокий риск' },
    cnt: c => 'рисков: ' + c.bad + ' · предупреждений: ' + c.warn + ' · в порядке: ' + c.ok, good: 'Что в порядке',
    c: {
      power_M: 'Создатель может печатать токены', power_K: 'Может сжигать чужие токены', power_P: 'Переводы можно остановить', power_B: 'Есть чёрный список',
      power_F: 'Налоги можно менять', power_L: 'Можно ставить лимиты', power_T: 'Есть выключатель торговли', power_U: 'Код можно подменить', power_W: 'Можно выводить с контракта',
      proxy: 'Обновляемый прокси', owner: c => ({ owner: 'У контракта есть владелец', renounced: 'Владелец отказался от прав', none: 'Владельца нет', roles: 'Есть админские роли' })[c.status], powers: 'Опасных функций нет', top1: c => 'Крупнейший кошелёк: ' + c.pct + '%',
      top10: c => 'Топ-10 кошельков: ' + c.pct + '%', creator: c => 'У создателя ' + c.pct + '%', holders: c => 'Держателей: ' + c.n,
      liq_size: c => 'Ликвидность ≈ $' + Math.round(c.usd || 0).toLocaleString('ru-RU').replace(/ /g, ' '), liq_lock: c => c.pct >= 90 ? 'Сожжено ' + c.pct + '% ликвидности' : 'Один кошелёк может забрать ' + c.top + '% ликвидности',
      liq_curve: 'Ликвидность заперта в кривой', liq_none: 'Пул ликвидности не найден', sells: c => c.sellers >= 2 ? 'Продажи проходят: ' + c.sellers + ' кошельков' : 'Почти нет продаж',
      links: c => 'Связанных кошельков: ' + c.members + ', у них ' + c.pct + '%', fresh: c => 'Новых кошельков в топе: ' + c.n + ' из ' + c.of, dev: c => 'Создатель раздал ' + c.gave + '%',
      template: 'Стандартный контракт лаунчпада', age: c => 'Возраст: ' + c.days + ' дн.',
    },
  },
};
const R = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
function line(t, c) {
  const f = t.c[c.id];
  if (!f) return null;
  const d = { ...c }; if (d.pct != null) d.pct = R(d.pct); if (d.top != null) d.top = R(d.top);
  return typeof f === 'function' ? f(d) : f;
}

async function font(family, text) {
  const css = await (await fetch('https://fonts.googleapis.com/css2?family=' + family + '&text=' + encodeURIComponent(text), { signal: AbortSignal.timeout(2500) })).text();
  const mm = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
  if (!mm) throw new Error('font ' + family);
  return (await fetch(mm[1], { signal: AbortSignal.timeout(2500) })).arrayBuffer();
}
const el = (type, style, ...children) => {
  const props = { style: { display: 'flex', ...style } };
  if (children.length === 1) props.children = children[0]; else if (children.length > 1) props.children = children;
  return { type, props };
};

export default async function handler(req) {
  const url = new URL(req.url), q = url.searchParams, origin = url.origin;
  const L = q.get('l') === 'ru' ? 'ru' : 'en', t = T[L], a = (q.get('a') || '').toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(a)) return Response.redirect(origin + '/radar/og.jpg', 302);
  let D = null;
  try { D = await (await fetch(origin + '/api/rug?a=' + a, { signal: AbortSignal.timeout(8000) })).json(); } catch (e) {}
  if (!D || D.error || !D.token) return Response.redirect(origin + '/radar/og.jpg', 302);

  // worst first, then the good news, max 6 lines
  const order = { bad: 0, warn: 1, ok: 2 };
  const rows = D.checks.filter(c => c.level !== 'info' && c.id !== 'source').sort((x, y) => order[x.level] - order[y.level])
    .map(c => ({ level: c.level, text: line(t, c) })).filter(r => r.text).slice(0, 6);
  const col = COL[D.verdict] || PAPER, score = String(D.score ?? '—');
  const name = ('$' + (D.token.symbol || '?')).slice(0, 16), full = String(D.token.name || '').slice(0, 34);
  const at = t.at + ' ' + new Date(D.updatedAt || Date.now()).toLocaleDateString(L === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  const allText = ['[RUG?][WARN][OK] RUG-SCORE', t.tag, t.sub, name, full, score, '/100', t.v[D.verdict], t.cnt(D.counts), ...rows.map(r => r.text), t.site, at, '$QOGE', '0123456789·%'].join('');
  const fonts = [];
  try {
    const [black, bold, num, mono] = await Promise.all([font('Inter:wght@900', allText), font('Inter:wght@700', allText), font('Unbounded:wght@700', allText), font('IBM+Plex+Mono:wght@500', allText)]);
    fonts.push({ name: 'Inter', data: black, weight: 900, style: 'normal' }, { name: 'Inter', data: bold, weight: 700, style: 'normal' },
      { name: 'Num', data: num, weight: 700, style: 'normal' }, { name: 'Mono', data: mono, weight: 500, style: 'normal' });
  } catch (e) {}

  const nSize = name.length <= 8 ? 76 : name.length <= 12 ? 60 : 46;
  const tree = el('div', { width: 1200, height: 675, position: 'relative', backgroundColor: BG, color: PAPER, fontFamily: 'Inter', flexDirection: 'column', padding: '44px 64px 0 64px' },
    el('div', { position: 'absolute', left: 0, top: 0, width: 14, height: 675, backgroundColor: G }),
    el('div', { alignItems: 'center' },
      el('div', { backgroundColor: G, color: '#001a06', padding: '6px 16px', fontSize: 22, fontWeight: 900 }, t.tag),
      el('div', { marginLeft: 20, fontFamily: 'Mono', fontSize: 19, color: MUTE }, t.sub)),
    el('div', { marginTop: 30, alignItems: 'flex-start', justifyContent: 'space-between', width: 1072 },
      el('div', { flexDirection: 'column', width: 560 },
        el('div', { fontFamily: 'Num', fontSize: nSize, fontWeight: 700, lineHeight: 1.05, color: G }, name),
        el('div', { marginTop: 8, fontSize: 26, fontWeight: 700, color: TXT2 }, full),
        el('div', { marginTop: 26, alignSelf: 'flex-start', border: '5px solid ' + col, padding: '4px 16px', fontSize: t.v[D.verdict].length > 20 ? 24 : 34, fontWeight: 900, color: col, transform: 'rotate(-3deg)' }, t.v[D.verdict].toUpperCase()),
        el('div', { marginTop: 10, fontFamily: 'Mono', fontSize: 20, color: MUTE }, t.cnt(D.counts))),
      el('div', { width: 300, height: 300, borderRadius: 150, border: '3px solid ' + G, backgroundImage: 'radial-gradient(circle, #063d12 0%, #021006 72%)', boxShadow: '0 0 40px rgba(57,255,106,0.35)', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' },
        el('div', { fontFamily: 'Num', fontSize: 110, fontWeight: 700, color: col, lineHeight: 1 }, score),
        el('div', { fontFamily: 'Mono', fontSize: 22, color: TXT2, marginTop: 6 }, '/100 · RUG-SCORE'))),
    el('div', { position: 'absolute', left: 64, top: 418, width: 1072, flexWrap: 'wrap' },
      ...rows.map(r => el('div', { width: 536, paddingRight: 16, alignItems: 'center', marginBottom: 14, fontSize: 22, fontWeight: 700, color: TXT2 },
        el('div', { width: 86, flexShrink: 0, fontFamily: 'Mono', fontSize: 20, color: DOT[r.level] }, TAG[r.level]), r.text))),
    el('div', { position: 'absolute', left: 64, right: 64, bottom: 28, justifyContent: 'space-between', alignItems: 'center', fontFamily: 'Mono', fontSize: 20, color: MUTE },
      el('div', {}, t.site + ' · ' + at),
      el('div', { fontFamily: 'Inter', fontSize: 30, fontWeight: 900, color: RED }, '$QOGE')));

  try {
    const png = await new ImageResponse(tree, { width: 1200, height: 675, fonts: fonts.length ? fonts : undefined }).arrayBuffer();
    if (!png || !png.byteLength) throw new Error('empty image');
    return new Response(png, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=600, s-maxage=1800' } });
  } catch (e) {
    if (q.has('debug')) return new Response('rcard render error: ' + (e && (e.stack || e.message) || e), { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
    return Response.redirect(origin + '/radar/og.jpg', 302);
  }
}
