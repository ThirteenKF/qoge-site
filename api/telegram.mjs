// QOGE Telegram bot: posts the weekly "QNN Weekly" digest to the QOGE Telegram channel.
//
// Flow (safe by default): Claude prepares the digest every Monday -> POST /api/telegram?action=draft
// (or the owner pastes the text to the bot)
// -> the bot sends the draft to the owner in a private chat with buttons
//    [✅ Опубликовать] [🗑 Отклонить]  -> one tap posts it to the channel.
// To fix a draft: send the bot the corrected full text as a normal message -> new draft with buttons.
// Every published digest is archived in Redis (tg:issues) -> public archive:
//   GET /api/telegram?action=issues&limit=N  (JSON, newest first; the weekly Claude task reads it as memory)
//   https://www.qoge.fun/weekly  (HTML archive, api/weekly.mjs)
// Set TELEGRAM_AUTOPUBLISH=1 to skip the approval step and post straight to the channel.
//
// Vercel env vars (Project -> Settings -> Environment Variables):
//   TELEGRAM_BOT_TOKEN       token from @BotFather (secret, never commit it)
//   TELEGRAM_CHANNEL         channel id, e.g. -1004432723119 (or @ChannelUsername)
//   TELEGRAM_OWNER_ID        your Telegram user id (the bot tells it to you on /start)
//   TELEGRAM_WEBHOOK_SECRET  any random string (protects the webhook)
//   DIGEST_SECRET            random string shared with the weekly Claude task (allows sending drafts)
//   TELEGRAM_AUTOPUBLISH     optional, "1" = publish without approval
//   KV_REST_API_URL + KV_REST_API_TOKEN (already set for the Discord bot)
//
// After the env vars are set and the site is deployed, open once:
//   https://www.qoge.fun/api/telegram?action=setup
// (registers the webhook). Then write /start to the bot.

export const config = { runtime: 'nodejs' };

const env = process.env;
const CHANNEL = env.TELEGRAM_CHANNEL || '-1004432723119';
const OWNER = String(env.TELEGRAM_OWNER_ID || '');

// ---------- Upstash Redis (same store as the Discord bot) ----------
const R_URL = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
async function redis(...cmd) {
  const res = await fetch(R_URL, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + R_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await res.json();
  if (j.error) throw new Error('redis: ' + j.error);
  return j.result;
}
const DRAFT = (id) => 'tg:draft:' + id;
const LASTIMG = 'tg:lastimg'; // sticky cover: survives text corrections from the owner
const WEEK = 7 * 24 * 3600;
const ISSUES = 'tg:issues';   // list of published digests, JSON, newest first
const ISSUE_NO = 'tg:issue_no';
const DAILY_IDX = 'qnn:daily:index';          // list of daily-issue dates, newest first
const dailyKey = (date) => 'qnn:daily:' + date; // one daily issue (QNN_DAY payload) per date

// archive a published digest; never breaks publishing
async function archive(d, msgId) {
  try {
    const head = String(d.t).split('\n')[0];
    const m = head.match(/#\s*(\d+)/);
    let n;
    if (m) {
      n = +m[1];
      const cur = +(await redis('GET', ISSUE_NO) || 0);
      if (n > cur) await redis('SET', ISSUE_NO, String(n));
    } else n = await redis('INCR', ISSUE_NO);
    const entry = { n, date: new Date().toISOString().slice(0, 10), title: (d.title || head).slice(0, 200), t: d.t, msg: msgId };
    if (d.t_en) entry.t_en = String(d.t_en);
    if (d.title_en) entry.title_en = String(d.title_en).slice(0, 200);
    await redis('LPUSH', ISSUES, JSON.stringify(entry));
    await redis('LTRIM', ISSUES, '0', '199');
  } catch (e) { console.error('archive', e); }
}
export async function listIssues(limit = 10) {
  const raw = await redis('LRANGE', ISSUES, '0', String(Math.max(0, limit - 1)));
  return (raw || []).map(v => { try { return JSON.parse(v); } catch { return null; } }).filter(Boolean);
}

// ---------- daily issue (QNN Daily on the site) ----------
// Stored in Redis only; the news page reads it via GET ?action=daily. No publish.bat needed.
async function saveDaily(issue) {
  const date = String(issue && issue.date || '').slice(0, 10);
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error('daily: bad or missing date');
  await redis('SET', dailyKey(date), JSON.stringify(issue));
  await redis('LREM', DAILY_IDX, '0', date);   // de-dupe if the same day is re-approved
  await redis('LPUSH', DAILY_IDX, date);
  await redis('LTRIM', DAILY_IDX, '0', '120'); // keep ~4 months of issues
}

// ---------- repeat check for daily drafts (shown to the owner before publishing) ----------
// Compares a new QNN Daily issue with the previous published issues and lists likely repeats:
// same story in items, the same deal in players, a far calendar event shown again, the same Quai fact.
const RC_STOP = new Set(('the and for with from that this into over after amid their about been have more than were will '
  + 'года году году после перед ради этот этой эти также более около ещё теперь своих свой своя всех будет было были '
  + 'новый новая новые сегодня неделю неделе').split(' '));
function rcWords(s) {
  return new Set(String(s || '').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/).filter((w) => w.length >= 4 && !RC_STOP.has(w))
    .map((w) => w.slice(0, 5))); // crude stem: «подняла/поднял», «bitcoin/bitcoins» match
}
function rcSim(a, b) { // Jaccard similarity of word sets
  const A = rcWords(a), B = rcWords(b);
  if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / (A.size + B.size - n);
}
function rcNums(s) { // significant numbers (3+ digits, thousands separators removed; years 2024–2028 ignored)
  const out = new Set();
  const t = String(s || '').replace(/(\d)[\s  ,.](?=\d{3}\b)/g, '$1');
  for (const m of t.matchAll(/\d+(?:[.,]\d+)?/g)) {
    const v = m[0].replace(',', '.');
    const digits = v.replace(/\D/g, '');
    if (digits.length < 3) continue;
    if (/^202[4-8]$/.test(v)) continue;
    out.add(v);
  }
  return out;
}
function rcShareNum(a, b) { const B = rcNums(b); for (const n of rcNums(a)) if (B.has(n)) return true; return false; }
// all https links of a source field: a string, or a list of [name, url] pairs
function rcUrls(s) {
  const out = new Set();
  const add = (u) => { if (typeof u === 'string' && /^https?:\/\//.test(u)) out.add(u.replace(/[?#].*$/, '').replace(/\/$/, '')); };
  if (Array.isArray(s)) for (const x of s) { if (Array.isArray(x)) x.forEach(add); else add(x); }
  else add(s);
  return out;
}
function rcSameUrl(a, b) { const B = rcUrls(b); for (const u of rcUrls(a)) if (B.has(u)) return true; return false; }
const rcTxt = (x) => (typeof x === 'string' ? x : x ? [x.h, x.w].filter(Boolean).join(' ') : '');
const rcHead = (it) => (it && (it.ru && it.ru.h)) || (it && it.en && it.en.h) || '';
const rcDays = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);

function compareDaily(issue, prev) {
  const out = [];
  const fmtD = (d) => d.slice(8, 10) + '.' + d.slice(5, 7);
  // items: same source link, or very similar headline, or similar + same significant number
  for (const it of issue.items || []) {
    let hit = null;
    for (const p of prev) {
      for (const o of p.items || []) {
        const sim = Math.max(rcSim(it.en && it.en.h, o.en && o.en.h), rcSim(it.ru && it.ru.h, o.ru && o.ru.h));
        const body = Math.max(rcSim(rcTxt(it.en), rcTxt(o.en)), rcSim(rcTxt(it.ru), rcTxt(o.ru)));
        const num = rcShareNum(rcTxt(it.en) + ' ' + rcTxt(it.ru), rcTxt(o.en) + ' ' + rcTxt(o.ru));
        if (rcSameUrl(it.s, o.s) || sim >= 0.4 || body >= 0.35 || ((sim >= 0.2 || body >= 0.2) && num)) { hit = p.date; break; }
      }
      if (hit) break;
    }
    if (hit) out.push('📰 ' + rcHead(it) + ' — похоже на новость от ' + fmtD(hit) + (it.cont ? ' (помечена как продолжение — есть ли новый факт?)' : ''));
  }
  // players: same company + same source / same numbers / similar text
  for (const pl of issue.players || []) {
    let hit = null;
    for (const p of prev) {
      for (const o of p.players || []) {
        if (String(o.n || '').toLowerCase() !== String(pl.n || '').toLowerCase()) continue;
        const same = rcSameUrl(pl.s, o.s) || rcShareNum(pl.en + ' ' + pl.ru, o.en + ' ' + o.ru)
          || Math.max(rcSim(pl.en, o.en), rcSim(pl.ru, o.ru)) >= 0.4;
        if (same) { hit = p.date; break; }
      }
      if (hit) break;
    }
    if (hit) out.push('🏦 ' + pl.n + ': ' + (pl.ru || pl.en || '') + ' — та же сделка была ' + fmtD(hit));
  }
  // calendar: a far event (> 7 days ahead) already announced; or the same event with a different date
  for (const ev of issue.next || []) {
    const ahead = rcDays(ev.d, issue.date);
    for (const p of prev) {
      const o = (p.next || []).find((x) => Math.max(rcSim(x.en && x.en.h, ev.en && ev.en.h), rcSim(x.ru && x.ru.h, ev.ru && ev.ru.h)) >= 0.5);
      if (!o) continue;
      if (o.d !== ev.d) { out.push('📅 ' + rcHead(ev) + ' — дата изменилась: было ' + fmtD(o.d) + ', теперь ' + fmtD(ev.d) + ' (проверь источник)'); break; }
      if (ahead > 7) { out.push('📅 ' + rcHead(ev) + ' (' + fmtD(ev.d) + ') — дальнее событие уже анонсировали ' + fmtD(p.date)); break; }
      break; // near event (≤ 7 days) — countdown, allowed
    }
  }
  // Quai block: the same fact as before
  if (issue.quai) {
    for (const p of prev) {
      if (!p.quai) continue;
      const sim = Math.max(rcSim(issue.quai.en, p.quai.en), rcSim(issue.quai.ru, p.quai.ru));
      if (sim >= 0.35) { out.push('⛏ Блок Quai во многом повторяет выпуск от ' + fmtD(p.date)); break; }
    }
  }
  return out;
}

// previous published issues (up to 3, older than this one) -> list of human-readable repeat warnings
async function dailyRepeats(issue) {
  const date = String(issue && issue.date || '').slice(0, 10);
  const idx = ((await redis('LRANGE', DAILY_IDX, '0', '20')) || []).filter((d) => d < date).sort().reverse().slice(0, 3);
  if (!idx.length) return [];
  const vals = (await redis('MGET', ...idx.map(dailyKey))) || [];
  const prev = [];
  for (const v of vals) { try { const o = JSON.parse(v); if (o && o.date) prev.push(o); } catch (e) {} }
  return compareDaily(issue, prev);
}

// ---------- Telegram Bot API ----------
async function tg(method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const j = await res.json();
  if (!j.ok) throw new Error(`${method}: ${j.description || res.status}`);
  return j.result;
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });
const timingSafeEq = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

// Digest texts use mini-markdown ([label](url) links, **bold**); rendered to Telegram HTML on send.
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const render = s => esc(s)
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>')
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

async function publish(d) {
  if (d.img) {
    await tg('sendPhoto', { chat_id: CHANNEL, photo: d.img, caption: render(d.title || ''), parse_mode: 'HTML' });
  }
  const m = await tg('sendMessage', { chat_id: CHANNEL, text: render(d.t), parse_mode: 'HTML', link_preview_options: { is_disabled: false } });
  await archive(d, m.message_id);
  return m;
}

// drafts are stored as JSON {t, img, title}; plain-string values from older versions still work
async function getDraft(id) {
  const v = await redis('GET', DRAFT(id));
  if (!v) return null;
  if (v.startsWith('{')) { try { const o = JSON.parse(v); return { t: o.t, img: o.img || '', title: o.title || '', t_en: o.t_en || '', title_en: o.title_en || '', daily: o.daily || null }; } catch {} }
  return { t: v, img: '', title: '', t_en: '', title_en: '', daily: null };
}

// store a draft and show it to the owner with buttons (on the cover photo when present)
// daily (QNN_DAY payload) present => the button publishes to the site, not the channel.
async function newDraft(text, source, image = '', title = '', daily = null, text_en = '', title_en = '') {
  const id = Date.now().toString(36);
  await redis('SET', DRAFT(id), JSON.stringify({ t: text, img: image, title, daily, t_en: text_en, title_en }), 'EX', WEEK);
  if (image) await redis('SET', LASTIMG, image, 'EX', WEEK);
  if (!OWNER) throw new Error('TELEGRAM_OWNER_ID is not set');
  const pubBtn = daily
    ? { text: '✅ Опубликовать (сайт + канал)', callback_data: 'pubsite:' + id }
    : { text: '✅ Опубликовать в канал', callback_data: 'pub:' + id };
  const kb = { inline_keyboard: [[ pubBtn, { text: '🗑 Отклонить', callback_data: 'del:' + id } ]] };
  if (image) {
    await tg('sendPhoto', { chat_id: OWNER, photo: image, caption: render(title || text.split('\n')[0]), parse_mode: 'HTML', reply_markup: kb });
  } else {
    await tg('sendMessage', { chat_id: OWNER, text: render(text), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: kb });
  }
  await tg('sendMessage', {
    chat_id: OWNER,
    text: daily
      ? `⬆️ Дневной выпуск (${source}), ${text.length} символов. Нажми «Опубликовать» — выпуск появится на qoge.fun/news, на главной и в канале QOGE Official Community.`
      : `⬆️ Черновик (${source}), ${text.length} символов. Нажми «Опубликовать» или пришли исправленный текст целиком — сделаю новый черновик.`,
  });
  return id;
}

// ---------- 1) draft from the weekly Claude task ----------
// Send a reminder/notification straight to the owner's Telegram (used by scheduled reminder tasks).
// Additive and independent of the digest/Discord/publish flows. Secret-protected, owner-only.
async function notifyEndpoint(request) {
  const auth = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.DIGEST_SECRET || !timingSafeEq(auth, env.DIGEST_SECRET)) return json({ ok: false, error: 'unauthorized' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'bad json' }, 400); }
  const text = String(body.text || '').trim();
  if (!text) return json({ ok: false, error: 'text required' }, 400);
  if (text.length > 4096) return json({ ok: false, error: `text too long: ${text.length} > 4096` }, 400);
  if (!OWNER) return json({ ok: false, error: 'TELEGRAM_OWNER_ID is not set' }, 500);
  const m = await tg('sendMessage', { chat_id: OWNER, text: render('🔔 ' + text), parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
  return json({ ok: true, message_id: m.message_id });
}

// ---------- add/replace the English version of an archived weekly issue ----------
// Site only: does NOT touch the Telegram channel. Used to backfill EN on older issues.
// POST ?action=issue-en  (Bearer DIGEST_SECRET)  body: { n, text_en, title_en }
async function issueEnEndpoint(request) {
  const auth = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.DIGEST_SECRET || !timingSafeEq(auth, env.DIGEST_SECRET)) return json({ ok: false, error: 'unauthorized' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'bad json' }, 400); }
  const n = parseInt(body.n, 10);
  const text_en = String(body.text_en || '').trim();
  const title_en = String(body.title_en || '').trim();
  if (!n || n < 1) return json({ ok: false, error: 'n (issue number) required' }, 400);
  if (text_en.length < 50) return json({ ok: false, error: 'text_en too short' }, 400);
  if (text_en.length > 8000) return json({ ok: false, error: `text_en too long: ${text_en.length} > 8000` }, 400);
  const raw = (await redis('LRANGE', ISSUES, '0', '199')) || [];
  let idx = -1, entry = null;
  for (let i = 0; i < raw.length; i++) {
    try { const o = JSON.parse(raw[i]); if (o && o.n === n) { idx = i; entry = o; break; } } catch {}
  }
  if (idx < 0) return json({ ok: false, error: `issue #${n} not found` }, 404);
  entry.t_en = text_en;
  if (title_en) entry.title_en = title_en.slice(0, 200);
  await redis('LSET', ISSUES, String(idx), JSON.stringify(entry));
  return json({ ok: true, n, updated: true });
}

async function draftEndpoint(request) {
  const auth = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.DIGEST_SECRET || !timingSafeEq(auth, env.DIGEST_SECRET)) return json({ ok: false, error: 'unauthorized' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'bad json' }, 400); }
  const text = String(body.text || '').trim();
  const image = String(body.image || '').trim();
  const title = String(body.title || '').trim();
  const text_en = String(body.text_en || '').trim();   // optional English body (weekly, site only)
  const title_en = String(body.title_en || '').trim(); // optional English title
  const daily = (body.daily && typeof body.daily === 'object' && !Array.isArray(body.daily)) ? body.daily : null;
  if (text.length < 50) return json({ ok: false, error: 'text too short' }, 400);
  if (text.length > 4096) return json({ ok: false, error: `text too long: ${text.length} > 4096` }, 400);
  if (text_en && text_en.length > 8000) return json({ ok: false, error: `text_en too long: ${text_en.length} > 8000` }, 400);
  if (image && !/^https:\/\//.test(image)) return json({ ok: false, error: 'image must be an https URL' }, 400);
  if (daily) {
    if (!/^\d{4}-\d\d-\d\d$/.test(String(daily.date || ''))) return json({ ok: false, error: 'daily.date must be YYYY-MM-DD' }, 400);
    if (JSON.stringify(daily).length > 120000) return json({ ok: false, error: 'daily payload too large' }, 400);
  }
  if (env.TELEGRAM_AUTOPUBLISH === '1') {
    if (daily) {
      await saveDaily(daily);
      if (OWNER) await tg('sendMessage', { chat_id: OWNER, text: `✅ Дневной выпуск опубликован на сайте (qoge.fun/news).` });
      return json({ ok: true, published: true, site: true });
    }
    const m = await publish({ t: text, img: image, title, t_en, title_en });
    if (OWNER) await tg('sendMessage', { chat_id: OWNER, text: `✅ Дайджест опубликован в канале (сообщение ${m.message_id}).` });
    return json({ ok: true, published: true, message_id: m.message_id });
  }
  // repeat check for daily issues: compare with the last 3 published issues before the owner decides
  let repeats = [];
  if (daily) { try { repeats = await dailyRepeats(daily); } catch (e) { console.error('repeat check', e.message); } }
  const id = await newDraft(text, daily ? 'QNN Daily' : 'QNN Weekly', image, title, daily, text_en, title_en);
  if (daily && OWNER) {
    const shown = repeats.slice(0, 12);
    const msg = repeats.length
      ? '⚠️ Возможные повторы с прошлыми выпусками (' + repeats.length + '):\n\n' + shown.map((r) => '• ' + r).join('\n')
        + (repeats.length > shown.length ? '\n• …и ещё ' + (repeats.length - shown.length) : '')
        + '\n\nПроверь перед публикацией. Можно опубликовать как есть, отклонить или прислать исправленный текст.'
      : '✅ Проверка повторов: с тремя прошлыми выпусками совпадений не найдено.';
    try { await tg('sendMessage', { chat_id: OWNER, text: msg.slice(0, 4000), link_preview_options: { is_disabled: true } }); } catch (e) { console.error('repeat msg', e.message); }
  }
  return json({ ok: true, published: false, draft: id, repeats: repeats.length, repeat_list: repeats.slice(0, 20) });
}

// ---------- 2) Telegram webhook ----------
async function webhook(request) {
  const secret = request.headers.get('x-telegram-bot-api-secret-token') || '';
  if (!env.TELEGRAM_WEBHOOK_SECRET || !timingSafeEq(secret, env.TELEGRAM_WEBHOOK_SECRET)) return new Response('forbidden', { status: 403 });
  const u = await request.json();

  // button taps on a draft
  if (u.callback_query) {
    const q = u.callback_query;
    const from = String(q.from?.id || '');
    if (from !== OWNER) { await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Нет доступа' }); return new Response('ok'); }
    const [act, id, evId] = String(q.data || '').split(':');
    // tokenomics warning buttons from api/quai-watch.js: tk:ok:<event> = important (red banner), tk:no:<event> = false alarm (banner off)
    if (act === 'tk') {
      const raw = await redis('HGET', 'quai:tk:events', evId);
      if (!raw) { await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Событие не найдено' }); return new Response('ok'); }
      const e = JSON.parse(raw); e.status = id === 'ok' ? 'confirmed' : 'dismissed'; e.by = from; e.decidedAt = new Date().toISOString();
      await redis('HSET', 'quai:tk:events', evId, JSON.stringify(e));
      const ok = id === 'ok';
      await tg('answerCallbackQuery', { callback_query_id: q.id, text: ok ? 'Отмечено как важное: на дашборде красное предупреждение' : 'Ложная тревога: предупреждение снято' });
      await tg('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: ok ? '❗ Важно — напиши Claude обновить паспорт' : '✖ Ложная тревога, снято', callback_data: 'done' }]] } });
      return new Response('ok');
    }
    if (act === 'done') { await tg('answerCallbackQuery', { callback_query_id: q.id }); return new Response('ok'); }
    const d = await getDraft(id);
    if (!d) { await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Черновик устарел или уже обработан' }); return new Response('ok'); }
    await redis('DEL', DRAFT(id)); // one tap = one post, no double posting
    if (act === 'pub') {
      const m = await publish(d);
      await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Опубликовано ✅' });
      await tg('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: `✅ Опубликовано (№${m.message_id})`, callback_data: 'done' }]] } });
    } else if (act === 'pubsite') {
      if (!d.daily) { await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Нет данных выпуска' }); return new Response('ok'); }
      try { await saveDaily(d.daily); } catch (e) { await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Ошибка: ' + e.message }); return new Response('ok'); }
      // also post the issue to the public channel (no weekly archive). A channel failure must not undo the site publish.
      try {
        const chText = d.t + '\n\n👉 [Полный выпуск на сайте](https://www.qoge.fun/news)';
        await tg('sendMessage', { chat_id: CHANNEL, text: render(chText), parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
      } catch (e) { if (OWNER) await tg('sendMessage', { chat_id: OWNER, text: '⚠️ Выпуск на сайте, но в канал не ушёл: ' + e.message }); }
      await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Опубликовано ✅' });
      await tg('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: '✅ На сайте и в канале — открыть', url: 'https://www.qoge.fun/news' }]] } });
    } else {
      await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Черновик отклонён' });
      await tg('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: '🗑 Отклонён', callback_data: 'done' }]] } });
    }
    return new Response('ok');
  }

  // private messages
  const msg = u.message;
  if (msg && msg.chat?.type === 'private') {
    const from = String(msg.from?.id || '');
    const text = String(msg.text || '');
    if (text.startsWith('/start') || text.startsWith('/id')) {
      const own = from === OWNER;
      await tg('sendMessage', {
        chat_id: msg.chat.id,
        text: own
          ? '🐕 QOGE News bot на связи. Каждый понедельник сюда придёт черновик QNN Weekly с кнопкой «Опубликовать».'
          : `🐕 Привет! Твой Telegram ID: ${from}\nВладелец канала: впиши его в Vercel как TELEGRAM_OWNER_ID и сделай Redeploy.`,
      });
    } else if (from === OWNER && text.length >= 200) {
      const lastImg = await redis('GET', LASTIMG).catch(() => '');
      await newDraft(text, 'исправленный', typeof lastImg === 'string' ? lastImg : '');
    } else if (from === OWNER) {
      await tg('sendMessage', { chat_id: msg.chat.id, text: 'Чтобы исправить черновик, пришли его текст целиком (от 200 символов).' });
    }
  }
  return new Response('ok');
}

export async function POST(request) {
  const action = new URL(request.url).searchParams.get('action');
  try {
    if (action === 'draft') return await draftEndpoint(request);
    if (action === 'notify') return await notifyEndpoint(request);
    if (action === 'issue-en') return await issueEnEndpoint(request);
    return await webhook(request);
  } catch (e) {
    console.error(e);
    return (action === 'draft' || action === 'notify' || action === 'issue-en') ? json({ ok: false, error: e.message }, 500) : new Response('ok'); // never make Telegram retry forever
  }
}

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  if (q.get('action') === 'issues') {
    try {
      const limit = Math.min(52, Math.max(1, parseInt(q.get('limit') || '10', 10) || 10));
      const issues = await listIssues(limit);
      return new Response(JSON.stringify({ ok: true, count: issues.length, issues }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 's-maxage=300', 'access-control-allow-origin': '*' } });
    } catch (e) { return json({ ok: false, error: e.message }, 500); }
  }
  if (q.get('action') === 'daily') {
    const apiHeaders = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 's-maxage=30, stale-while-revalidate=120', 'access-control-allow-origin': '*' };
    try {
      const d = q.get('d');
      if (d) {
        if (!/^\d{4}-\d\d-\d\d$/.test(d)) return json({ ok: false, error: 'bad date' }, 400);
        const raw = await redis('GET', dailyKey(d));
        return new Response(JSON.stringify({ ok: true, day: raw ? JSON.parse(raw) : null }), { headers: apiHeaders });
      }
      const index = (await redis('LRANGE', DAILY_IDX, '0', '-1')) || [];
      const recent = index.slice(0, 10);
      const days = {};
      if (recent.length) {
        const vals = await redis('MGET', ...recent.map(dailyKey));
        recent.forEach((dt, i) => { if (vals[i]) { try { days[dt] = JSON.parse(vals[i]); } catch {} } });
      }
      return new Response(JSON.stringify({ ok: true, index, days }), { headers: apiHeaders });
    } catch (e) { return json({ ok: false, error: e.message }, 500); }
  }
  if (q.get('action') !== 'setup') return new Response('QOGE Telegram bot is alive 🐶');
  try {
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) return json({ ok: false, error: 'set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET in Vercel first' }, 400);
    const origin = new URL(request.url).origin;
    const me = await tg('getMe', {});
    await tg('setWebhook', { url: origin + '/api/telegram', secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
    let channel = null;
    try { const c = await tg('getChat', { chat_id: CHANNEL }); channel = c.title; } catch (e) { channel = 'НЕ ВИЖУ КАНАЛ: добавь бота админом канала (' + e.message + ')'; }
    return json({ ok: true, bot: '@' + me.username, webhook: origin + '/api/telegram', channel, owner_set: !!OWNER, digest_secret_set: !!env.DIGEST_SECRET, autopublish: env.TELEGRAM_AUTOPUBLISH === '1' });
  } catch (e) {
    return json({ ok: false, error: e.message }, 500);
  }
}
