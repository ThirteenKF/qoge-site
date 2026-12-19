# QOGE site — work history, decisions and state (for any Claude account)

Read `CLAUDE.md` first (project map, how we work), then this file: it is the memory of what was built, why, what the
owner liked or rejected, and what is open. Task guides: `tools/quai-dashboard.md` (QUAI Live dashboard),
`tools/qnn-weekly.md` (weekly digest), `tools/mars-saga.md` (daily video series for X).
This repo is public: never write secrets, keys or private data here.

## Owner and working style
- Owner writes Russian (sometimes on an English layout: "'nj yflj" = «это надо»). Answer in Russian, short, practical.
- Posts for X/Telegram: ALWAYS give EN + RU versions. Do not mention "series/episode" in posts unless asked.
- The owner is not a developer. Claude writes and tests the code, puts files into the local folder, writes
  `tools/commit-message.txt`; the owner runs `tools/publish.bat`. After a publish, verify on the live site.
- The owner wants things checked deeply before handover ("ты каждый раз находишь мелочи"): run
  `python3 tools/quai-deep-test.py <repo>` (84 renders: 6 scenarios × RU/EN × 7 widths, must be all OK) and real-data
  checks; do not hand over untested changes.
- The owner does not want to handle other people's money: no custody, no deposits, no real-money betting.
- When the owner asks "what else is useful", many generic ideas were rejected (see "Rejected ideas"). Ask what result
  matters before brainstorming; research real pain points instead of guessing.
- Be honest about limits and risks (e.g. regional bans of AI providers); do not help hide a user's country from providers.

## What exists (by area)

### Main site (index.html, "Breaking News" design, EN/RU)
- Live $QOGE metrics, 7-day chart, news ticker (assets/news.js), ship's log of the day (assets/journal.js, 365 entries,
  day 1 = 2026-10-04, day 365 = liftoff), visit streak with ranks and X share cards (/m → api/share.js, api/og.js),
  NFT banner (QOGE Mars Gum, mint for holders), roadmap and rocket tracker tied to holder counts.
- Header (Nov 2026): dark floating glass bar (variant "J") with $QOGE price + holders in green and the QUAI price
  (#qstat/#qstatm scripts). The 4 anchor nav links (scandal, rocket, numbers, Q&A) are hidden, not deleted.
  Tracker rail shows section marks; the rocket is drawn above the dots.
- QOGE calculator in #buy; **wallet check** under it (#qwal, `api/wallet.js`): QUAI (explorer, backup RPC),
  $QOGE and Mars Gum via balanceOf (RPC quai_call), other tokens; last address in localStorage 'qoge-wallet'.
- Footer link to the weekly archive https://www.qoge.fun/weekly.
- **Rug Radar** (Nov 29, www.qoge.fun/radar/): paste a token address or ticker → traffic-light verdict with checks
  (contract powers from bytecode + owner, top holders/creator share, pool size, burned LP / how much one wallet can
  pull, age, source). `api/rug.js` + `radar/index.html`, og image radar/og.jpg. Chosen by the owner as the first of
  three ideas (1 Rug Radar → 2 names `.qoge` + wallet "passport" page qoge.fun/@name → 3 pay links qoge.fun/pay/name).
  Verdict rules: a dangerous power (mint, pause, blacklist, upgrade, burning others' tokens) with a live owner/roles,
  extreme concentration (top wallet > 25 %, top-10 > 70 %,
  creator > 15 %), liquidity < $300 or one wallet able to pull > 50 % of the pool (creator > 20 %) → red. Wrapped
  QUAI/Qi and bridged USDT are capped at yellow with an explanation.
  v2 the same day after a survey of RugCheck, Token Sniffer, Honeypot.is, GoPlus, Bubblemaps, GMGN (owner: "взять все
  лучшее"): score 0–100, "can people sell" (real sells in the latest transfers), linked wallets (Bubblemaps-style,
  creator's group is the main worry), brand-new wallets in the top, creator got/sold/sent away, launchpad template
  check (most Quai tokens are launchpad templates; the QOGE template = Quainance, 46+ tokens — owner confirmed QOGE was
  launched on Quainance), per-token X card. Live v1 check: /api/rug answers in ~1 s, Quainance data works from Vercel.
  Design (owner chose B of 3 mockups: A Breaking News, B retro radar, C Doge inspector): green CRT screen with
  scanlines, rotating radar with the score and blips, checks as a log [OK]/[WARN]/[RUG?]/[INFO] (tap = explanation),
  rubber-stamp verdict; the X card uses the same look.
  Background (owner chose 1 of 3 demos: code rain / synthwave grid / wallet network): radar/bg.js, a dim rain of
  hex digits and tickers with a rare red RUG?, canvas ~30 fps, off for prefers-reduced-motion.
  Next (not done): 24h volume/trades, Telegram alert when a creator sells or pulls liquidity, creator's previous tokens.

### Research section (research/)
- Hub research/index.html; reports: QUAI tokenomics, NEAR, Starknet, INJ, Chainlink, Noah's Ark, THORChain, ZEC.
  Slides as webp (en/ru) + PDFs. On mobile the hub shows full report covers (owner chose covers over icon variants).
- ZEC YouTube script was written as a Claude Doc (not in the repo).

### QUAI Live dashboard (research/quai-live/, api/quai.js) — details in tools/quai-dashboard.md
- Data: SOAP revenue (soap.qu.ai), burns (explorer), supply (supply.qu.ai), market (CoinGecko → CoinPaprika →
  explorer price), order books, Quainance DEX, Hashference (demand series = official numbers), x402, Redis history.
- Resilience: retries/timeouts, 7-day Redis cache per source, Hashference day archive, browser `quai-last` fallback,
  `health()` + `sanity()` cross-checks → daily Telegram alert to the owner.
- Sections: Feed (events incl. burns, unlocks, leaks, Hashference records, price days, forks, whale moves), Pulse,
  Hashference, Supply, SOAP audit, Liquidity, **Whales**, History, Ecosystem, Method; glossary (compact "3rd look").
- SOAP audit summary (Nov 28): one block — "SOAP earned $X" + "burned N%" + breakdown bar with 4 labelled parts
  (burned / via gas / other wallets → link to table / untraced). The owner chose variant B (bar) over cards.
- X share cards: `.shr` buttons → menu (Post on X one click with card warm-up / download / copy link).
  /q?k=&l=&t=<hour> (api/qshare.js) → og:image /api/qcard (Edge, @vercel/og). Lesson: X fetches the card once per
  link and gives up on a slow image; hence the warm-up, time limits and the hour param in the link.
- **Tokenomics passport + watch** (Nov 27): rules in `api/_tokenomics.js` (unlock schedule after Singularity and
  Polaris forks, FORKS, AFFECTS, UPDATED_AT); `api/quai-watch.js` watches the qu.ai blog sitemap, docs.qu.ai
  tokenomics pages, go-quai releases and an on-chain check (chainCheck: scheduled unlocks must appear in supply).
  Findings → Telegram with buttons «Это важно» / «Ложная тревога» (api/telegram.mjs) and a yellow/red banner on the
  dashboard. Procedure "обнови паспорт токеномики" is in tools/quai-dashboard.md.
- **Whale moves** (Nov 28): `api/quai-whales.js` watches top-200 holders (Quaiscan) + Gate/MEXC/Kraken; balance-change
  detection → large native transfers, kinds toEx/fromEx/move/exex, "address from the network launch" flag;
  thresholds tied to order-book depth; feed lines ≥ ~$6k; Telegram ≥ $20k. Wording rule: "sent to Gate", never
  "whale sells". Section #whales (tab «Киты»).
- Scheduling: scripts/fetch-metrics.mjs (GitHub Actions every 30 min) also pokes /api/quai-watch?run=1 and
  /api/quai-whales?run=1. `.github/workflows/pages.yml` cannot be edited through the device bridge (protected).
  Vercel crons: /api/quai?save=1 23:50 UTC, /api/quai-watch?run=1 12:10 UTC.

### QNN Weekly (Telegram digest) — tools/qnn-weekly.md
- Scheduled Claude task «QNN Weekly черновик» (old account, id trig_011RsR6vSTj1fynzScrWU1tF) every Monday 07:30
  Europe/Samara: fetches tools/qnn-weekly.md from GitHub raw, writes the issue, POSTs it to
  /api/telegram?action=draft (Bearer DIGEST_SECRET) → the bot sends the owner a draft with «Опубликовать / Отклонить».
  Archive /weekly; memory via /api/telegram?action=issues. Structure includes «Слух недели».
- **Scheduled tasks belong to a Claude account and do not move.** A new account must create its own weekly task
  (same prompt; ask the owner for DIGEST_SECRET from Vercel — it is never stored in the repo) and the old one should
  be switched off to avoid double drafts.

### Discord bot (api/discord.mjs)
- /whitelist for Mars Gum (holders only, Quai Cyprus-1 addresses), giveaways. Env names: DISCORD_APP_ID,
  DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, DISCORD_PUBLIC_KEY, HOLDER_ROLE_NAME.

### Env variables (names only; values live in Vercel)
KV_REST_API_URL / KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_*), TELEGRAM_BOT_TOKEN, TELEGRAM_OWNER_ID,
TELEGRAM_CHANNEL, TELEGRAM_WEBHOOK_SECRET, TELEGRAM_AUTOPUBLISH, DIGEST_SECRET, COINGECKO_API_KEY (optional),
Discord ones above.

## Decisions and lessons
- Quaiscan works from Vercel for /addresses (whales); some endpoints may 403 → explorer.qu.ai fallbacks everywhere.
- Hashference: use `demand.*` (received requests) — `summary/daily` are measured-only and undercount.
- Week-over-week numbers use complete days only (partial today flipped verdicts).
- Explorer `totalTransactions` can be null → hide the tile instead of showing 0.
- Feed dates: use T12:00Z to avoid timezone shifts.
- Edge OG images cannot be rendered locally (no satori): stub-test the handler, verify live with `?debug`.
- Kling AI video text often has typos → fix overlays with ffmpeg drawtext (Inter Black), keep Kling watermark.

## Rejected ideas (do not re-propose without a new reason)
Generic tools: best-price calculator across exchanges, open data API page, Qi↔QUAI rate tracker, miner profitability,
onboarding quest, bounty board, RU hub, builder of the month, ecosystem directory, public alert bot, embeddable
widget (all "не интересно" / "это все есть"). Own Windows AI app — Hashference already has a chat
(hashference.com/chat, installable as an app); the owner liked the idea of an official "Hashference Desktop" by the
Quai team; a proposal to the team was offered, not written yet.

## Open / next
- Names `.qoge` (owner chose the ending .qoge, Nov 29; ONLY .qoge — the owner rejected a neutral `.quai`).
  Plan: open contract name → address and address → name (ENS-style), no admin keys, testnet first; paid names
  (price by length, paid in QUAI) — the QUAI goes straight to a public "burn treasury" wallet and the OWNER buys back
  and burns $QOGE by hand (no auto-buyback, owner's decision); optional pay in QOGE = burned at once; reserved names
  (quai, qoge, pelagus, exchanges, admin…); 1 name per wallet; one-time fee; Mars Gum holders discount; burn counter
  on the site; profile qoge.fun/@name; pay links qoge.fun/pay/name; later ask Pelagus to support .qoge in "send to"
  (prepare the integration for them). Idea to check demand first: poll + free pre-reservation list.
  Status 30 Nov: asked in Quai Discord + support ticket (owner writes as "community member, not a developer, builds
  with AI"; he does not want boasting or a request for the ecosystem page). Matt (Quai) answered: the team has a
  proof-of-concept name service but deprioritized it; Alan (Quai) has details; Matt "not sure what's possible right
  now", waiting for Alan. NOT started — wait for Alan; aim to be compatible with / build on the team's PoC.
- Pay links (step 3, discussed 30 Nov, NOT started): feasible on Quai without a contract — page qoge.fun/pay?to=&amount=
  &token=QUAI|QOGE&note= → "Pay with Pelagus" (window.pelagus, quai_requestAccounts, quais BrowserProvider →
  sendTransaction; QOGE via transfer() on the token) + QR with the address for phones; Cyprus-1 addresses only;
  money goes wallet to wallet, the site holds nothing. Pelagus is desktop-only (browser extension).
  Finding: BlipPay (official mobile Quai wallet, iOS) already has "send and receive by name or QR" and "payment links
  anyone can pay with a tap" (App Store text) — so QUAI pay links and in-app names already exist there. Our niche:
  $QOGE payments, desktop/Pelagus, open .qoge names readable by any wallet. Blip deep-link format is not public.
  Idea for later (owner: "пока нет"): write to the Blip team — add $QOGE / support .qoge names.
- Gift postcards /gift (built 30 Nov, owner: "делай"): QUAI or $QOGE in a QR postcard with the dog and the robot
  (cut out from the clean Kling sheets), 3 backgrounds (Mars, Earth, New Year). Idea: onboard non-crypto friends via
  Blip, X giveaways (first to scan wins), QR easter eggs in saga videos, New Year series, Discord rewards, printed cards.
  Rule told to the owner: a gift is like cash — personal gifts only in DMs; a QR in a public post is a giveaway.
  Blip limits found: only QUAI/Qi/USDT shown (QOGE arrives but is invisible in Blip), current app iOS only, deep-link
  format not public. Owner asked why write to Blip → explained (show QRC-20 tokens + one-tap "Take in Blip"); not now.
  Next: owner publishes, then a real test with a tiny amount (e.g. 1 QUAI + 100 QOGE) created on PC, claimed in Blip.
  Dec 1: works live, also from the Blip in-app browser (app-wallet top-up flow, see CLAUDE.md). Added since: festive
  New Year design (snow, garland, tree + Santa hat cut from the owner's Kling image, scarf on the dog, smaller dog),
  big postcard + full-screen QR, plain-words steps with rounded fee, "Open in Blip" on phones, Share button
  (navigator.share with the PNG + link), recipient name on the card ("Кому: …", link param N), confetti when the gift
  is filled/claimed, name+wish in the link as base64url UTF-8 (N/M, old n/m still read) so the QR stays light.
  No "Happy New Year" greetings anywhere yet (owner) — wording is "New Year gift / Новогодний подарок".
  X post written (EN + RU, hero text style) with qoge-gift-card.png / og banner. Header button simplified (tree + garland).
  Dec 1 (later): Mars sky background, emerald glitter buttons (owner picked green "A" after rejecting red), store
  badges (old dark pills looked like a scam to the owner), Rug Radar link removed from /gift, full star on the tree.
  Design mockups rejected by the owner: A party on Mars, B wrapping paper, C Mars post, D Soviet poster, E 60s
  postcard, F magazine cover ("все не то"): he likes the card itself, disliked only background and buttons.
  Then: gift counter (api/gift-stats.js), "Brag on X", unclaimed-gift reminder, "How to see $QOGE" guide.
  Other ideas offered, not done: gift packs for giveaways, unclaimed-gift reminder, "how to see $QOGE" guide,
  animated video postcard, mobile layout (form higher), NFT postcard as a souvenir (later).
- Mars saga daily videos: see tools/mars-saga.md — use the sheet → keyframe → video workflow there. Parts 1–3 are
  out (part 2 posted on X 29 Nov with the text "Dead ship. Dead silence. Dead robot. …or not."). Next: the lab.
  The owner bought a Kling subscription; Google Flow is not available on his account. Offer: weekly pack of prompts.
- Posts written in the chat (not in the repo): Monero support posts (cypherpunk tone, several variants), a post about
  the ZEC research. X posts: owner schedules them on x.com (calendar icon in the composer); $QUAI cashtag picked from
  the suggestion list adds a live price card.
- Prediction game: owner wants SPORTS, points only (no money); waiting for his choice of sports/leagues and who can
  play (all Discord vs holders). Free sports data API key must be registered by the owner (Vercel env).
- Flop Labs testnet (Arthur Hayes, AI agents): owner interested in mining; needs NVIDIA GPU ≥ 23,774 MiB (24 GB),
  Ubuntu, Docker, public DNS with 80/443; agent role is free. Docs: docs.flop.network. Beware scam sites.
- Optional: make the dashboard header sticky (a parent has overflow-x:hidden); reorder dashboard sections.

### 2026-12-10 fixes
- Screener mobile: stat tiles overflowed the screen (grid 1fr min-content) → page scrolled sideways. Now
  minmax(0,1fr), labels wrap, icons hidden ≤420px, html/body overflow-x hidden ≤640px.
- News page: two «QOGE в Telegram» buttons on phones (sidebar + under the issue). Now one per layout
  (#tgA hidden ≤1020px, #tgB hidden on desktop).
- Satoshi watcher was ~800 blocks (~5.5 days) behind (1 block per ~7 s, one at a time) → card showed 0 BTC/24h and
  missed most of the Dec 2–5 sweep (The Block: 9,450 BTC; we had 4,050). Now 4 blocks in parallel, all inputs per tx
  (old cap was 20), Patoshi check 1 request, every tx counted once (sat:x:<txid>), state returns behind/ht and the card
  shows «Догоняем: проверено до блока N». Old under-count for Dec 4–5 fills in as it catches up.
- Daily task «QNN Daily» was bound to the owner's PC and got suspended (device_absent) on Dec 7 → recreated as a
  cloud task. No daily issue has ever been published via the bot (qnn:daily:index empty) — drafts need the button.
- Weekly #3 (Dec 7) never reached the bot.

### 2026-12-19 — QOGE Fuel launch day (full map: tools/fuel.md)
- Fuel tested on Orchard, then deployed to mainnet; mining opened 06:02:20 UTC. Owner bought ~99k FUEL early.
- qoge.fun/fuel built in cmd/.bat style (owner rejected the first design; liked "старая школа, батник").
  Background "rain" was too harsh → miner log, shown only while mining. Docs + lore (hero = QOGE, not "собака").
  Docs collapsible; HOWTO_BUY.TXT added; own link preview fuel/og.jpg; translate="no".
- QOGE RIGS NFT (1,998 × 250 QUAI) live on Bazarr; metadata/images via api/rigs.js because Pinata free tier blocked.
  Owner: 80% of mint money → buys Fuel by hand (team promise, not code), 20% team.
- Paid in Fuel: ticker ads (api/ads.mjs, demo line when slots free), Fuel Pass (api/pass.mjs + /pass; owner bought
  the first one), /vote for Pass holders. Discord: roles Fuel Pass + QOGE Bot, private #research.
- Main page: one Fuel hub in cmd style (#fuelhub) + highlighted FUEL stop on the rocket rail.
- Screener shows FUEL from on-chain pool data. Quainance has an empty token page; owner must ask them for Trade Zone.
- Postponed by the owner: premium Gift cards, game with NFT prizes (only free/crafting, art. 171.2), GPU miner.

