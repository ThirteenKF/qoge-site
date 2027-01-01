# Notes for Claude — QOGE site

Context for picking this project up in a new chat.

## Starting from another Claude account
Everything needed lives in this repo; nothing depends on a particular Claude account or chat.
1. Give Claude the project: in the Claude desktop app add the folder `C:\Users\0x13kf\Desktop\qoge-site-main`
   (or let it read the public repo https://github.com/ThirteenKF/qoge-site).
2. Claude reads this file first, then **`tools/HISTORY.md`** (what was built, decisions, owner's preferences,
   rejected ideas, open tasks), then the guide for the task:
   - QUAI Live dashboard → `tools/quai-dashboard.md` (sources, formulas, Redis history, design and EN/RU rules, backlog);
   - QNN Weekly digest → `tools/qnn-weekly.md`;
   - daily Mars videos for X/Telegram (dog + Soviet robot Elektron-1, tied to the ship's log) → `tools/mars-saga.md`.
   - QOGE Fuel (mineable token, qoge.fun/fuel, Reactor/Furnace, Fuel Pass, ticker ads, /vote, QOGE RIGS NFT, screener) → **`tools/fuel.md`**.
   Keep HISTORY.md up to date at the end of every working session (what changed, what the owner decided).
3. Secrets (Vercel env: Discord/Telegram tokens, Upstash Redis, DIGEST_SECRET) are only in Vercel, never in the repo;
   the new account does not need them to edit the site.
4. Not transferable: chats and artifacts of the old account (e.g. the dashboard design canvas). The chosen design is
   written down in `tools/quai-dashboard.md`, so nothing is lost.
Owner speaks Russian (sometimes types Russian on an English layout); answer in Russian.
Posts for X/Telegram: always give EN + RU versions.

## Project
- Landing page for the $QOGE memecoin (doge that colonized Mars).
- Repo: https://github.com/ThirteenKF/qoge-site (public, branch `main`)
- Live site: https://www.qoge.fun (Vercel; qoge.fun redirects to www). Domain bought at Masterhost
  (masterhost.ru, renews ~4190 RUB/yr, auto-renew OFF). qoge.net (GoDaddy) was cancelled.
  DNS: A @ 216.198.79.1, CNAME www d29ba9e3571f7c77.vercel-dns-017.com.
- Backup copy: https://thirteenkf.github.io/qoge-site/ (GitHub Pages via Actions workflow)
- Local folder on the owner's PC: `C:\Users\0x13kf\Desktop\qoge-site-main`
  (restored from a zip on 2026-11-06: git init + fetch from GitHub; publish via tools/publish.bat works)

## Characters (saga canon)
- The dog: Shiba in a white spacesuit with a glass helmet (Q. Oge). Stays in the spacesuit on cards and in videos.
- The robot: **Электрон-1 / Elektron-1** (Soviet-1970s style name, chosen Dec 4, 2026; earlier notes and posts
  called him NAVI — do not use that name any more). In the ship's log (assets/journal.js) he is the navigation
  computer that names itself Elektron-1 on day 78; later entries say just Elektron / Электрон. Thin grey robot, red eye, wires in the open chest.
- Prompts for generators: no real brand names (NASA, SpaceX).

## Files
- `index.html` — all markup, styles and logic (EN/RU dictionary, FAQ, roadmap,
  ticker). Exported from a design tool. Only the "Breaking News" design is kept;
  the unused hero/section variants were removed. <head> has title, description,
  Open Graph / Twitter preview tags (image: assets/og.jpg, 1200x630).
- `support.js` — generated runtime, loads React from unpkg. Do not edit.
- `assets/` — mars-bg.webp, earth-bg.webp (backgrounds; the .png originals are
  no longer used), logo.jpg (also favicon), doge.gif, og.jpg (link preview).

## Live metrics
- Tokenomics cards (market cap, price, liquidity, holders) + 7-day price chart
  (renderChart(), hand-drawn SVG, hover tooltip) load `assets/metrics.js`
  (sets window.QOGE_METRICS; works from file://). `metrics.json` = same data.
- `scripts/fetch-metrics.mjs` refreshes it from the Quainance API every 30 min
  in `.github/workflows/pages.yml`. Quainance API has no CORS, so the browser
  can't call it directly.
- Languages: en, ru — dictionaries in dict() (each has `loc` and live
  headline templates lv*); picker in renderLang() (LANGS list); first visit picks
  the browser language, choice saved in localStorage 'qoge-lang'.
- News ticker: `assets/news.js` (window.QOGE_NEWS, 146 puppy headlines per language,
  same order in every list). renderTicker() shows 8 random ones per hour plus
  ● live headlines built from metrics (holders, 24h price change, volume, mcap).
  To add news: append to both arrays in news.js.
- Vercel Hobby LIMIT: max 12 Node functions per deployment (files in api/ without `_` and without edge runtime).
  All 12 are in use (2027-01-01); a 13th makes the whole deploy fail. New endpoint = edge runtime or a route in an existing file.
- `api/eco.js` (GET /api/eco): dev activity, USDT on Quai, QTC on NEAR (own count, NEAR RPC), market caps for #qcap.
- Vercel: `api/metrics.js` is a serverless function (GET /api/metrics, edge-cached
  10 min) with the same JSON as metrics.json; the page fetches it when not on
  github.io and falls back to assets/metrics.js. `.vercelignore` hides tools/,
  scripts/, .github/, CLAUDE.md from the deployed site.
- Daily block (#daily, renderDaily()): ship's log entry of the day from `assets/journal.js`
  (window.QOGE_LOG, 365 entries per language = one year story, same order; day 1 = 2026-10-04, day 365 = liftoff), visit streak (7 ranks at 1/3/7/30/100/200/365 days) +
  ranks with original neon space-electronics SVG badges (badgeSvg(): beacon, chip, HUD, radar, satellite, station, liftoff; LCD day counter) + "Share progress on X": the post links to /m?d=&r=&s=&l=&p= (vercel.json rewrite -> api/share.js,
  a page with og/twitter tags) whose og:image is api/og.js (Edge, @vercel/og) — X shows the card with
  the log entry + badge automatically. Badges for the card: assets/badges/rank-0..6.png (static renders
  of badgeSvg()). package.json only lists @vercel/og for the functions; the site has no build step.
  "Download picture" link still makes the same card in the browser (makeShareCard(), canvas)., and "since your last visit" / last-24h deltas.
  No server: streak lives in localStorage 'qoge-visit'. To add log entries: append to every list.
- Page order (Nov 2026): hero → ticker → #legend → #mission → #buy → #tokenomics → #roadmap → #nft → #faq → #daily → community.
- Header research button: .q-res/.q-pill, ink block with yellow icon, no animation (red offset shadow on hover), text t.resBtn.
  "QUAI Live" nav item: .q-live, outlined ink box with a static red dot. Research hub Telegram button: plain yellow .btn.
- NFT teaser banner (#nft, between #roadmap and #faq): QOGE Mars Gum collection (100 rover cards,
  files in `QOGE SITE\nft\mars-gum`), image assets/mars-gum-pack.webp, texts ng* in every language.
  Mint is LIVE (holder whitelist, 99 QUAI, 1 per wallet): launchpad
  https://launchpad.bazarr.xyz/mint/0x003880cbfaeb5050edbb61dcc4f8fd226826f4d8 , trading on https://www.bazarr.xyz/ .
  Banner has "How to mint (holders only)" steps ngS1..ngS4 (buy $QOGE -> Discord #connect-wallet role ->
  /whitelist address -> owner adds the address on the launchpad manually -> mint). Buttons: ngMint, #buy, Discord, ngTrade.
- Roadmap phases auto-complete at 500/1000/2500/5000 holders; rocket tracker parts install at
  50/250/500/1000/2500/5000 holders (PART_AT in renderVals()).
- Discord whitelist bot: `api/discord.mjs` (Node function). Discord Interactions Endpoint URL =
  https://www.qoge.fun/api/discord. Slash commands /whitelist address, /whitelist-me, /wl-admin
  (status/export/close/open-next; export = CSV attachment). One Discord account = one wallet;
  QOGE Holder role required; Quai Cyprus-1 addresses only. Data in Upstash Redis (wl:users,
  wl:addrs, wl:role, wl:wave, wl:open). /api/discord?action=setup re-registers commands and finds
  the role (public, throttled). Secrets only in Vercel env vars, never in the repo.
- Giveaways (same bot): /giveaway start prize winners (Manage Server) posts an embed with a Join button
  (custom_id gw:<id>); only QOGE Holder can enter (Redis set gw:<id>:users); /giveaway draw picks random
  winners and re-checks the role via the bot token; /giveaway status. Channel #qoge-giveaway (holders read +
  react only).
- Research hub look (Nov 22, 2026): same as the QUAI dashboard — #050505 background with the animated Quai mesh (`assets/quai-bg.js`),
  dark header (#0d0d0d, red logo/buy button, mono crumb, red underline on the active language), cards #0d0d0d with 1px #232323 borders
  (red on hover), green Telegram button (#5bd16a). Yellow stays for brand accents (title, Read buttons, "New" label).
  Every report page (research/<project>/) also uses the animated mesh instead of the Mars photo (html #050505, canvas #qbg z-index -1);
  research-bg.webp is no longer used. The dashboard has no card in the hub (it has the "QUAI Live" button in the main site header).
- Newcomer course "Mission Cyprus-1" / «Миссия «Cyprus-1»» (`start/`, qoge.fun/start): static page, EN/RU (shares 'qoge-lang', `?lang=ru`), 5 steps
  unlocked in order (wallet: Blip / Pelagus / MetaMask Snap; secret phrase rules + hot wallet; Cyprus-1 address
  check via ../gift/quais.min.js; where to buy QUAI + traps "Quai Dao" ERC-20 and fake QOGE on Solana + pending
  transfer; 5-question quiz). Progress in localStorage 'qoge-start'. Guides: the dog (plain speech) and Elektron-1
  (mono caps). Every quiz question must be taught in a step above. NO reward for now (owner's decision 2026-12-04);
  a pilot "first 10 graduates get 50 QUAI" was discussed: manual, gift links sent only in DMs.
  Design: "colony map" — Quai zones drawn as colonies (Prime star, Cyprus/Paxos/Hydra regions, 3 zone moons each;
  only Cyprus-1 lit), SVG route START -> Cyprus-1 with 5 waypoints and the dog marker (drawMap(), sticky on desktop).
  Stages: Gear, Airlock key, Coordinates, Fuel, Pre-landing check; final = "Landing complete".
  Not linked from the header yet.
- Research section (`research/`): static pages, no runtime. `research/index.html` = hub (cards, one per
  report); `research/quai/index.html` = QUAI tokenomics report: slides as webp images (`en/NN.webp`,
  `ru/NN.webp`, 1600x900) + speaker notes, EN/RU toggle (shares localStorage 'qoge-lang', `?lang=ru` works),
  PDF downloads, og.jpg preview. Generated from the Claude Slides decks by a script in Claude's workspace.
  New report = new folder `research/<project>/` + a card in the hub. Main page links it via nav5 + footer.
- INJ report v2 "The Leaky Bucket / Дырявое ведро" (research/inj/, Nov 9, 2026): 30 slides EN+RU, both PDFs.
  Key facts: on-chain supply 122.9M INJ (not 100M), issuance ~5.4M/yr vs ~0.35M burned, INJC ETF live since Nov 5.
  Slides were rendered by a script in Claude's workspace (not in the repo); edit = re-render all 60 webp + PDFs.
- QUAI Live dashboard — FULL GUIDE: `tools/quai-dashboard.md`. Summary:
  QUAI Live dashboard (`research/quai-live/index.html`, Nov 21, 2026): independent live page — pulse (price, mcap,
  net inflation), supply (mined vs SOAP burned, 30 d), SOAP audit (team revenue vs on-chain burns valued at the
  burn-day price, transfers from the SOAP wallet that were not burned, gas-burner wallet), liquidity (±2% depth,
  price impact of $500/$5000), ecosystem (Hashference, x402, HashferenceStaking). EN/RU via 'qoge-lang'.
  Data: `api/quai.js` (Vercel function, GET /api/quai, edge-cached 1 h, maxDuration 60 in vercel.json) pulls
  CoinGecko, Quaiscan API, soap.qu.ai/api, supply.qu.ai/api, hashference.com/v1/stats, x402.qu.ai/v1/stats —
  none of the team APIs allow CORS. Each source fails independently; the page then uses that section from the
  snapshot `assets/quai-dash.js` (window.QUAI_DASH, same JSON) and the status line says "Snapshot".
  Key addresses: burn 0x0050AF…0000, SOAP wallet 0x0053bcdc…8D06, gas burner 0x004b00d6…Db93,
  staking 0x0009ac4b…896a. Quaiscan answers Vercel with 403, so burns/wallets/network fall back to the official explorer API
  (explorer.qu.ai/api: /address/<a>/transactions?limit=100&cursor=, /address/<a>, /stats/overview).
  Look: strict black/red (variant A from the design canvas): #050505 bg, #0d0d0d panels, #e3262b accent, semantic accents only: blue #2e97ca = inflow (SOAP revenue, mined),
  yellow #d6b42a = unlocks / warnings, green #5bd16a = good status / positive change, red = burns / risk / negative; fonts Unbounded (headings/numbers), Bai Jamjuree (text), JetBrains Mono (labels). No background image. Genesis unlocks: UNLOCKS constant in api/quai.js, copied from supply.qu.ai's JS bundle
  (GENESIS_UNLOCK_SCHEDULE; month m unlocks at block m*518400) — update it if the team changes the schedule. SOURCES in api/quai.js are plain JS, so the snapshot can be rebuilt by running them
  in a browser on each source's own origin. Card in the research hub before the QUAI report.
  Liquidity also has an on-chain row "Quainance DEX" (source `dex` in api/quai.js): QUAI/USDT pair 0x0021f5cc…2e83
  (token0 USDT 6 dec, token1 WQUAI) reserves via POST rpc.quai.network/cyprus1 quai_call getReserves (0x0902f1ac);
  impact by x*y=k with 0.3% fee; all-pool TVL + swap volume from api.llama.fi (/tvl/quainance, /summary/dexs/quainance);
  DEX share = Quainance 24h volume / (CoinGecko volume + it).
  History section (#hist): assets/quai-hist.js (window.QUAI_HIST_BASE) = backfill Jan 17 – Nov 20, 2026 of rolling-30-day
  buyback coverage (burns / (mined + max(0, other supply growth)), supply.qu.ai) and SOAP revenue (soap.qu.ai daily);
  newer days come from Redis hash quai:hist (one JSON per UTC day: p, mc, v, du, dd, dx, dxv, tvl, cov, b30, sup, lk, r30, lu,
  bs, hf, x4, tx), written by api/quai.js on every run (same KV_REST_API_* env as the bots) and returned as data.history.
  Daily Vercel cron in vercel.json hits /api/quai?save=1 at 23:50 UTC so every day gets a record. Depth and pool charts
  show a "recording since" note until 3 days exist.
  Header link: nav item "QUAI Dashboard" / "Дашборд QUAI" (t.navLive, .q-live: chart icon + red LIVE tag, tag hidden under 1280px) after Q&A in index.html; below 980px the nav is hidden, so a copy `.q-dash-m` sits next to the research pill (second header row on phones); "Buy $QOGE" header button is green #5bd16a. Layout is fluid: .wrap up to 1760px, grids auto-fit, .duo pairs panels side by side from ~1300px.
- Deploy check: if the live site does not change ~2 min after a push, look at Vercel deployments
  (GitHub API /repos/ThirteenKF/qoge-site/deployments?environment=Production). On Nov 9 Vercel skipped one push;
  a new push re-triggered it. Images written by the device bridge carry a C2PA chunk (+~5.7KB) — harmless.
- Wallet check (#qwal, under the calculator in #buy): `api/wallet.js` (Edge, GET /api/wallet?a=0x…) returns QUAI
  (explorer, backup RPC quai_getBalance), $QOGE and Mars Gum balanceOf via RPC quai_call (backup: explorer token-balances),
  other tokens. Public data only, nothing stored; last address kept in localStorage 'qoge-wallet'. Hidden on github.io/file://.
- QUAI tokenomics passport + watch: rules in `api/_tokenomics.js` (single source), watcher `api/quai-watch.js`
  (blog/docs/go-quai releases + on-chain check, Telegram buttons), warning banner on the dashboard. Details and the
  "update the passport" procedure: tools/quai-dashboard.md, "Tokenomics passport and watch".
- Whale moves on the QUAI dashboard (#whales + feed): `api/quai-whales.js`, details in tools/quai-dashboard.md, "Whale moves".
- QOGE Screener is PUBLIC since 2026-12-04: header link "Screener" (desktop .q-rr + mobile .q-mb-rr) replaced Rug Radar;
  Rug Radar is reached from the screener card and the wallet block. Screener is English only (owner: no RU, no Newcomers link).
- QOGE Screener (www.qoge.fun/screener/, `screener/index.html` + `api/_screener.js`, served by api/rug.js as
  GET /api/rug?list=1, edge-cached 5 min; no new Vercel function on purpose). Every ERC-20 on Quai: official explorer
  explorer.qu.ai/api/tokens (4 pages x200, sortBy=HOLDER_COUNT) + /stats/overview (quaiPrice, qiPrice, head block)
  + Quainance /api/trade-zone/volumes (24h volume, sparkline). Light design, English only, tabs (All, Active 30d, …), sortable columns, side card
  (bottom sheet on phones), ?t=<address> deep link, ?q= search. VERIFIED list in _screener.js (WQUAI, WQI, bridged USDT
  0x0049f7…, QOGE); a token copying a guarded ticker (USDT, WQUAI, QOGE…) is flagged "copy". Quick risk badge from
  liquidity/holders only (QOGE gets the same rules as everyone); the contract check stays in Rug Radar (?t=).
  Charts: GET /api/rug?chart=<token>&m=<market>&q=<quote>&k=AMM|CURVE&i=900|3600|14400|86400 -> candles from Quainance
  /api/trade-zone/history (only periods with trades; prices in the quote token, QUAI or Qi). Hartii markets have no
  history there (shows the 24h line or "no history").
  List mini charts: GET /api/rug?sparks=<≤40 tokens> -> 181 forward-filled 4h closes over 30 days + lt (last trade),
  loaded in fixed chunks of 40 (list order) for cache hits; active-in-30-days tokens sorted first; 30d % column.
  Card: ranges 1D/7D/30D/All (&n=count), line/candles, axes, crosshair. GET /api/rug?info=<token>&m&t&q&k[&inv=1]
  -> trades (explorer /address/<market>/token-transfers matched by tx: buy/sell/+liq/-liq), holders (explorer
  /token/<addr>: top-10, pool/creator/burn tags, whale warning), 1h/6h/24h/7d changes from 1h candles.
  Icons: explorer icon_url, shrunk by Vercel Image Optimization (/_vercel/image?url=…&w=64|128, "images" in vercel.json,
  remotePatterns explorer.qu.ai); fallback to the original file, then a letter. LP share tokens (*-V2) are skipped.
  Data reality (Dec 2026): 542 tokens, ~224 with a price, total pool liquidity ~$15K, so most tokens are "medium/high".
- Rug Radar (www.qoge.fun/radar/, `radar/index.html` + `api/rug.js` Edge): safety check of any Quai ERC-20.
  GET /api/rug?a=0x… → checks[] {id, level ok/warn/bad/info, data} + verdict green/yellow/red; ?q=TICKER → search
  (explorer.qu.ai /api/tokens?q=, backup Quaiscan). Function list is read from the deployed bytecode (PUSH4…EQ in the
  dispatcher; EIP-1167 clones followed), names from a built-in table + openchain.xyz signature DB; owner() decides
  whether the powers are live. Holders + creator from explorer.qu.ai /api/token/<a>; pools = Quainance market or any
  holder answering token0()/token1(); LP burned share via balanceOf(0x0/dead) on the pair, LP holders from the
  explorer. The Quai RPC refuses addresses without a valid EIP-55 checksum, hence the small keccak in the file.
  Texts EN/RU live in the page (T.en/T.ru, by check id). Links: main nav (desktop) and a line under the wallet check.
  v2 (Nov 29): score 0–100 (100 − 30·risk − 10·warning); sells check (latest 50 transfers: wallets selling into the
  pool vs buying — honeypot hint); linked wallets (top-10 wallets + creator, their last 100 QUAI txs and token
  transfers → union-find groups); fresh wallets (first seen after the token); creator activity (got / sold / sent away);
  launchpad template (TEMPLATES: bytecode fingerprint with ≥20-byte constants blanked, or EIP-1167 clone target;
  survey of the top-150 tokens — re-run it when a new launchpad appears). X card: /r?a=&l=&t=<hour> (api/rshare.js,
  rewrite in vercel.json) → og:image /api/rcard (Edge, @vercel/og, numbers re-read from /api/rug, never from the URL).
- Gift postcards (www.qoge.fun/gift/, `gift/index.html`, static, works on GitHub Pages too): give QUAI or $QOGE
  with a QR code. No contract, no server: the page makes a one-time "envelope" wallet in the browser (key ground until
  the address is QUAI ledger + Cyprus-1, ~1 in 512 tries), the key goes ONLY into the link fragment
  `#k=<base64url 32 bytes>&t=m|e|n&m=<wish>` (never sent to a server). Giver funds it with Pelagus (QOGE: token
  transfer + QUAI for fees = 2 confirmations) or by hand from any wallet (page polls the balance). Recipient opens the
  link, pastes a Blip/Pelagus Cyprus-1 QUAI address → page signs locally (quais) and sends: QOGE transfer first, then
  sweeps the QUAI. Fee reserve = (gas 95k QOGE + 60k QUAI) × gasPrice × 1.5, leftover goes to the friend; a dust of
  ~0.3 QUAI stays in the envelope (claimed = no QOGE and QUAI below 60k×gasPrice×1.2 and nonce>0).
  Measured 30 Nov: gasPrice ~30 000 gwei, QUAI send to a new address ~55k gas, QOGE transfer ~76k (≈4 QUAI ≈ $0.03).
  "My gifts" = localStorage 'qoge-gifts' (keys stay in that browser; lets the giver take back an unclaimed gift by
  opening its link). Blip shows only QUAI/Qi/USDT (no QRC-20 yet) → page says where to see QOGE. Blip Android = old
  version. Libraries are self-hosted on purpose (the key is in the page): `gift/quais.min.js` = esbuild bundle of
  quais 1.0.0-alpha.53 (the official UMD needs google-protobuf/buffer/secp256k1 globals, so it does not run alone) —
  rebuild: entry exporting Wallet, JsonRpcProvider, BrowserProvider, Contract, QuaiTransaction, Interface,
  getZoneForAddress, isQuaiAddress, getAddress, Zone, formatQuai, parseQuai, formatUnits, parseUnits, hexlify, getBytes,
  version; `npx esbuild entry.js --bundle --minify --platform=browser --format=iife --global-name=quais
  --define:global=globalThis`. `gift/qrcode.js` = qrcode-generator (MIT). No analytics/third-party scripts on /gift.
  Tested end-to-end on a mock chain (create → fund → claim → reopen → My gifts); first real test = owner, tiny amount.
  Link: main nav (desktop, yellow "Gift/Подарок", key navGift).
  Blip (Dec 1): Blip's in-app browser injects window.quai (aliases window.pelagus, window.ethereum) with isBlip /
  _isSwiftBlip; quai_requestAccounts returns a per-site "app wallet" (sandbox, starts empty), NOT the main vault.
  So in Blip the page: requests a top-up via blip_requestAppWalletFunding (native QUAI, need + 10%), waits for the
  balance, then quai_sendTransaction {from: app wallet, to: envelope, value}. QOGE gifts are blocked in Blip (Blip has
  no token support yet). On a phone outside Blip the page shows "Open in Blip" =
  https://blippay.me/browser?url=<encoded https://www.qoge.fun/gift/> (never put a gift key into that link).
  Claim page inside Blip hides the Pelagus button (it would fill the sandboxed app wallet). Docs: blippay.me/docs.
  Counter (Dec 1): api/gift-stats.js (Node). GET -> {created, claimed} (s-maxage 60). POST {e, a} with the envelope
  ADDRESS only (never the key); checked on chain before it counts: created = envelope holds QUAI or QOGE; claimed =
  was counted as created and nonce > 0. Redis sets gift:created / gift:claimed (same Upstash as the bot), rate limit
  60 posts / 10 min per IP (gift:rl:<ip>). The page shows the counter only from 10 created gifts (CNT_MIN) and never
  calls /api on github.io. "Brag on X" buttons after funding and after claiming open x.com/intent/post with the plain
  gift page URL (never the gift link). "My gifts" marks ready gifts older than 7 days; the create page shows a
  reminder banner for them. Claim page has a "How to see your $QOGE" guide (balance check by address, Pelagus import,
  contract address, secret-words warning) when the gift holds QOGE. Page look: Mars sky background (aurora, stars,
  ground), emerald buttons with gold glitter (owner: red buttons "бесят"), official App Store / Google Play badges.
  Link preview gift/og.jpg = "Mars Post" design (airmail envelope, the card fully visible, 3 original Soviet-style
  space stamps "ПОЧТА МАРСА"), og:image URL carries ?v=N. X caches the preview per SHARED URL for days and does not
  re-read the page; a plain /gift/?p=… link got no card at all in X. So "Brag on X" shares the light share page
  https://www.qoge.fun/g?v=N(&l=ru) (api/gshare.js, Edge, rewrite /g in vercel.json: OG tags + redirect to /gift/,
  same pattern as /r for Rug Radar). When og.jpg changes, bump ?v= in the meta tags of gift/index.html AND in xShare().
  More (Dec 1): theme p "Mars Post" (drawPost: airmail border, big stamp with the scene, Soviet-style space stamps,
  postmark); branded QR drawQR() (level Q, square modules, round logo.jpg = 20% in the center; verify with jsQR, not
  OpenCV); "Скрыть из списка" in My gifts; counter CNT_MIN=1 + backfill of older gifts; Share button on phones only.
  Thank-you notes (Dec 1): after claiming, the friend can send the sender a note (emoji + up to 140 chars). The note is
  ENCRYPTED in the browser (AES-GCM, key = sha256("qoge-thanks-v1" + gift key)), so only holders of the postcard link
  can read it. POST /api/gift-stats {e:"thanks", a, c, p, s}: s = envelope-key signature of
  sha256("qoge-thanks-v1:"+a+":"+c), checked on the server (pure-JS keccak + node crypto secp256k1), only after the
  gift was claimed (nonce > 0), one note per gift (Redis gift:thx:<addr>, SET NX, 1 year). GET ?thx=a,b (max 40)
  returns the encrypted notes. The sender sees them in My gifts (decrypted with the stored key) and a green banner
  "Тебе сказали спасибо: N" on the create page until My gifts is opened (flag g.tk). Kept inside gift-stats.js on
  purpose: no new serverless function.
  Note editor = contenteditable #tkM with QOGE sticker emojis (gift/emoji/<name>.webp, 96 px, cut from the Discord
  server emoji set: thx love 100 lfg wagmi rocket diamond fire hodl; max 10 per note). In the note they are stored as
  :name: codes and turned back into pictures when shown. New sticker = add the file + the name to EMO.
  Themes (Dec 3): n New Year, m Mars, p Mars Post, e Earth + 4 drawn fully in code (THEME_BG in index.html):
  b Birthday (party hats via partyHat()), s Soviet-style poster, l Moon, c Neon city. Kicker per theme = KICK map
  (cardToB/S/L/C). Claim page accepts t=[menpbslcd]. New theme = THEME_BG entry + tile in #themes + thX/cardToX texts.
  Theme d "Dance" is LIVE: Elektron-1 and the dog dance on the card (puppet rig: gift/dance/r-body, r-al, r-ar, r-hd,
  d-body, d-hd .webp + RIG pivots; drawDance/danceBeams/startDance). drawCard(o.part='A') = background only,
  'C' = box/stamp/texts/QR only; startDance() redraws A + dancers + C every frame. Any new drawCard() on the same
  canvas stops the loop (cv._dance). Downloads save the current frame. prefers-reduced-motion = static.
  Dance GIFs for socials were made from the Kling character sheets (not in the repo).
- Mobile layout: `@media (max-width:767px)` block in index.html helmet styles.
  Header on phones/tablets: the desktop .q-nav is hidden, so .q-mb buttons (Gift, Rug Radar) sit next to
  .q-dash-m and .q-res; on phones they form a 2x2 grid: Gift | Rug Radar / Dashboard | Research.

## QOGE Fuel ecosystem (since 2026-12-19; Fuel v2 without a starting pool since 2026-12-20) — details in tools/fuel.md
- HIDDEN since 2026-12-21: switches to undo are listed at the top of tools/fuel.md (QOGE_FUEL flag, #fuel-off style, vercel.json /fuel redirect, FUEL_ON in _screener.js, ai.mjs).
- `fuel/` = cmd-style mining page (worker.js, docs, LORE, swap.exe, pass.exe, ads.exe, reactor.exe), og.jpg preview.
- Main page `#fuelhub` = one cmd window: tokenomics, QOGE RIGS, how to get Fuel, Fuel Pass; amber ⛽ FUEL stop on the rocket rail.
- `api/ads.mjs` (ticker ads for $2 in Fuel), `api/pass.mjs` (Fuel Pass $3/30 days → Discord role "Fuel Pass" → #research),
  `api/discord.mjs` (/pass, /vote for Pass holders), `api/rigs.js` (QOGE RIGS metadata + IPFS image proxy),
  `api/_screener.js` (FUEL from on-chain pool).
- Contracts live in a separate folder `C:\Users\0x13kf\Desktop\qoge-fuel` (not in this repo).

## MARS-OS 98 monitor in the Tokenomics block (#qmon)
- The CRT monitor now lives in #tokenomics (`<div class="crt" id="qmon">`); the live price chart ({{ priceChart }})
  is the template window `.fh-win` = "chart.exe". The old Fuel hub section keeps its CRT but no #m98 (hidden anyway).
- `assets/mars98.js` mounts into `#qmon .crt-scr[data-dc-tpl]` (never before React renders). Apps:
  SWAP.EXE (QUAI<->QOGE via Quainance V2 router 0x002b6c6B…928e, pair 0x001dac18…, 3% slippage, price impact),
  LAUNCH.EXE (burn = QOGE.transfer to 0x…dEaD signed by the visitor; the rocket NEVER escapes Mars — burn ritual,
  no prizes; free test launch; stats in localStorage 'qoge-launch'), Minesweeper, MarsAmp, Notepad (DOCS_TXT inside
  mars98.js: README / LAUNCH / SWAP / RISKS), My Computer. Wallet: Pelagus (window.pelagus) or Blip.
- Tracker rail: the Tokenomics stop is replaced by a "Launch pad" station (#qmarks a.burn, pad SVG); click = scroll to
  #qmon + window.__m98open('launch'). No free test launch. Section #tokenomics: dark bg + canvas #asmbg (assembly listing),
  monitor stands on the section's bottom edge.
- Rocket physics: share of escape speed burnFrac(q) = 0.993*(1-exp(-log10(1+q/200)/1.25)) < 1 always; apex from
  energy conservation with Mars R 3390 km.

## QOGE Pass (burn for the vote; api/_passcore.mjs, api/pass.mjs, PASS.EXE in mars98.js)
- A wallet gets the Pass forever when the QOGE it burned (sent to 0x…dEaD, from anywhere) is worth 100 USD in total (any number of burns),
  valued at the QOGE price when each burn is first seen. The site never shows dollars: only QOGE and ≈ QUAI.
- Burns are read from the explorer (token-transfers of the dEaD address), throttled; Redis pb:* keys (see the core file).
- Discord: /pass gives https://www.qoge.fun/?pass=<uid>#qmon; the site stores the uid and adds a 9-digit tag
  (sha256 of the uid) to the last wei of every burn from LAUNCH.EXE -> the burn links that wallet to the member, and the
  bot gives the role "QOGE Pass" (falls back to an existing "Fuel Pass" role). /vote accepts the role or a linked Pass.
- GET /api/pass?action=holders = the list for future DAO votes. The old Fuel Pass (30 days for Fuel) is gone.

## Quai Gift (/gift/): QR gifts only, restyled 2026-12-23
- /gift/index.html = the old QR gift logic (create, fund via Pelagus/Blip/any wallet, claim by #k=…, My gifts, take back,
  thank-you note) in a light design: Inter / Inter Tight / JetBrains Mono, ink #0F1419, coral #FF5A36. No characters,
  no snow, no themes, no QOGE branding; new gifts are QUAI only (old $QOGE gifts still claim). EN/RU in D + Object.assign overrides.
  Card = drawCard() (canvas 1200x800: dark band with a QR motif + amount, name, wish, QR). og.jpg = new preview.
- /gift/qr/ only redirects to /gift/ (keeps #k=). Header link on the main page: "QR gift" / "QR-подарок", plain style.
- Pay-by-@handle (@Pay / X Handle) was dropped: it worked only on our site and Pelagus has no names. Leftovers that
  do nothing: api/handles.mjs (404 stub), api/_handles.mjs, tools/pay-draft/.

## Supporters ("Supported the mission")
- Project wallet for donations: 0x006CE5e5F93b7Ec7ED066F30fB586CA073945e77 (research tip boxes + main page strip).
  NEVER 0x004d46…1Dfe (leaked key).
- `assets/backers.js`: strip appended to <body> after <x-dc> (outside React) on the main page: address + copy +
  list of donors. Data `/api/rug?backers=1` (`backers()` in api/_screener.js): explorer txs + token transfers to the
  wallet, kept in Redis hash bk:tx, list cached 10 min in bk:list. Owner's own wallets are in BACKER_SKIP
  (add more there or in Vercel env SUPPORT_EXCLUDE, comma-separated).

## QOGE AI + HashGate (proof of work per question)
- `api/_hashgate.mjs` = our own small gate `createWorkGate()` on the Quai work facilitator
  `https://x402.qu.ai/v1/facilitator` (no API key): `POST /requirements` issues the 402 challenge,
  `POST /settle` {x402Version:2, paymentPayload, paymentRequirements} checks + settles the proof.
  (HashGate's own Next.js module called `/challenge`, which x402.qu.ai answers 404 — replaced 2026-12-18.)
  Before settling we check the proof pays OUR offer: payTo, amount >= ours, profile, resource URL.
- `api/ai.mjs`: gate after the seed-phrase guard, before the per-IP rate limit and the model call.
  Any facilitator error -> fail-open (chat works without the check). Response header `x-hashgate`
  shows the state: off:… | init-error:… | fail-open:… | paid | challenge (402).
- Browser: `assets/qoge-ai.js` `aiFetch()` — on 402 lazy-loads `assets/hashgate-fetch.js` (HashGate 0.1.0
  `packages/fetch/index.mjs`, unchanged, Apache-2.0; Scrypt WASM in Web Workers) and retries with `PAYMENT-SIGNATURE`.
- Vercel env: `HASHGATE_ENABLED=1` (off when missing), `HASHGATE_PAY_TO=0x006CE5e5F93b7Ec7ED066F30fB586CA073945e77` (was the leaked 0x004d46…1Dfe — never use it),
  optional `HASHGATE_AMOUNT` (default 256 ≈ 1 s on a PC; 1024 ≈ 4 s), optional `HASHGATE_FACILITATOR_URL` (tests).
  `HASHGATE_COOKIE_SECRET` is set but no longer used. Turn off: delete HASHGATE_ENABLED + Redeploy.
- The work is real Quai block-template work (a workshare lottery ticket) — bot protection, not income.
- Check from the workspace: `curl -si -X POST https://www.qoge.fun/api/ai -d '{"messages":[{"role":"user","content":"hi"}]}'`
  -> expect 402 + `payment-required` header.

## QNN Daily (www.qoge.fun/news)
- Daily digest page: `news/index.html` (static, no function). Content per day in `news/data/YYYY-MM-DD.js`
  (`QNN_DAY({...})`), list of days in `news/data/index.js` (`QNN_INDEX([...])`), works from file:// too.
  `?d=YYYY-MM-DD` opens an archive day. Prices (BTC/ETH/QUAI, market cap, BTC dominance, watchlist 16 coins)
  come live in the browser from CoinGecko + alternative.me (Fear & Greed) — never written into issues.
- Format: Axios-style "What happened / Why it matters", our view labelled separately ("Наш взгляд"),
  EN + RU, light/dark theme, faint static candles behind the page head.
- Process: `tools/qnn-daily.md` is the single instruction. Claude writes the day file + index + commit message
  into the local folder; the owner publishes with tools/publish.bat (= approval). No secrets in prompts,
  no X API (owner does not want to pay). Linked as "News" in the main header, screener and Rug Radar.
- Weekly tab: header switch Daily | Weekly. `news/?w` = latest QNN Weekly, `?w=N` = issue N, rendered in the same design
  from GET /api/telegram?action=issues (Redis archive the bot fills on publish; Russian only). /weekly and /weekly/N
  now redirect there (vercel.json redirects); api/weekly.mjs is kept but no longer routed.
- Satoshi-era watch: card "Coins from Satoshi's era" in the news rail + fallback for the breaking bar. `api/_satoshi.js`
  (routed via api/rug.js: GET /api/rug?sat=1 for the page, ?sat=run to scan). Reads new BTC blocks raw from mempool.space,
  finds spends of 2009-2010 coinbase P2PK outputs, "Patoshi?" = block <= 54,316 with nonce LSB 0-9/19-58 (estimate, never
  "Satoshi moved"). State in Upstash Redis (sat:*). Telegram alert to the owner (no public posts) if Patoshi-like or >= 500 BTC
  in one tx; the bar shows such a move for 24 h unless a news item with bk is active. Trigger: `.github/workflows/satoshi-watch.yml`
  every 10 min (owner copies it from tools/ — the bridge can't write .github) + lazy scan on page load if the last scan is > 12 min old.

## Visitor stats
- Vercel Web Analytics (free Hobby: 50K events/month, private dashboard on vercel.com -> project -> Analytics).
  Every page has the tag `<script defer src="/_vercel/insights/script.js">` before </head>; new pages need it too.
  It must be switched on once in the Vercel project (Analytics tab -> Enable). No public counter on the site (owner's call).

## Links
- X: https://x.com/QOGEofficial
- Telegram: https://t.me/QOGEofficial
- Contract (Quai Network): 0x0048848cA70eA1560577B4725A84b23B6bC589e2
- Discord: https://discord.gg/YgM6HKaQzG (permanent invite, never expires; replaced the old Chart button)
- Quainance button (replaced DexScreener — it does not list Quai Network yet)
- Wallets in how-to-buy: Pelagus https://www.pelaguswallet.io/ , Blip https://blippay.me/

## How we work
- Claude cannot push to GitHub directly. Claude edits files in the local folder
  and writes the commit message to `tools/commit-message.txt`.
- The owner runs `tools/publish.bat` (asks for the SSH key passphrase) →
  commit + push → Pages redeploys in ~1 min.
- Keep `main` working; commit messages short, imperative, English.

## Weekly digest (QNN Weekly, Telegram)
- FULL INSTRUCTIONS: `tools/qnn-weekly.md` (single source of truth; public raw URL
  https://raw.githubusercontent.com/ThirteenKF/qoge-site/main/tools/qnn-weekly.md — any Claude account can follow it).
- Every Monday 7:30 Europe/Samara a scheduled Claude task prepares the RU digest + EN X thread and sends them
  to the owner; the owner pastes the text to the bot -> draft with "Опубликовать" -> channel.
- Structure: Главное (3, up to 5) + $QOGE line -> Цифра недели -> Мир -> Watchlist -> Слух недели (verdict +
  last week's rumor) -> Ещё за неделю -> $QOGE/Quai -> Календарь -> one CTA (rotation). <= 3900 chars.
- The $QOGE/Quai block also carries 1–2 numbers from the QUAI dashboard (GET /api/quai: SOAP revenue, coverage, next unlock, depth) + link.
- Watchlist: QUAI, INJ, STRK, NEAR, QRL/QTC, AVAX, ICP, ALGO, ZEC, LINK, DASH, ATOM, KSM, DOT, LTC, RUNE.
- Memory: every published digest is archived by api/telegram.mjs (Redis tg:issues, numbered from the
  "QNN Weekly #N" first line). Public: GET /api/telegram?action=issues&limit=N (JSON) and /weekly, /weekly/N
  (api/weekly.mjs, rewrites in vercel.json).
- Direct delivery: POST /api/telegram?action=draft (DIGEST_SECRET) -> owner approves in a private chat.
- Optional cover image: add "image" (https URL, e.g. /assets/xxx.png on the site)
  and "title" (short caption shown on the photo) to the draft JSON. Published as
  photo + text pair; the image survives text corrections from the owner.

## Ideas for later (not built)
- **QOGE utility: trade inside the screener with a fee that burns QOGE** (discussed 2026-12-25, owner said "not now,
  remember for when we do token utility"). A contract `QogeSwap`: buy/sell any token with a Quainance V2 WQUAI pool
  (factory 0x004658A54bFb73Db3cFDc40b0e087dbD9ab1A9A3) from the screener; fee taken only in QUAI (0.3–0.5%, hard cap 1%),
  kept as WQUAI; anyone calls `buyback()` once per hour -> buys QOGE in the QOGE/WQUAI pool and sends it to 0x…dEaD.
  No owner, no withdraw, no upgrade; buyback capped at 0.5% of the pool, skipped if price is >5% off TWAP (same idea as
  Fuel ReactorV2). UNTESTED draft: `C:\Users\0x13kf\Desktop\qoge-fuel\drafts\QogeSwap.sol` (outside contracts/, so it
  is not compiled). Before use: tests (hardhat + @uniswap/v2-core, like test/V2.test.js), rehearsal with small sums,
  owner deploys from a NEW wallet. Reality check at the time: whole Quai token volume ≈ $823/day, so fees would be
  cents-to-dollars per day — mostly a marketing story. No price promises in marketing.
- Screener now has a plain "Buy / sell on Quainance" link instead (no fee, no contract).

## DeFi Geek News (partner source, permission given 2027-01-01, always credited with a link)
- `/api/eco`: `buzz` (sentiment.json: mood, chatter, bots), `whales` (positions read by us from api.hyperliquid.xyz, wallet list = his selection),
  `?feed=1&h=36` = X posts parsed from his public page (author, text, link). Never use his "pre-pump" signals. His `_serverFn` calls answer 403: do not use.
- /news boxes: #sdB "Who said what" (daily field `said`), #bzB mood, #whB whales. Rules for the issues: tools/qnn-daily.md 3а, tools/qnn-weekly.md 3.12.
