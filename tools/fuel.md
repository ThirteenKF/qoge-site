# QOGE Fuel — full guide for Claude (state on 2026-12-20, Fuel v2)

## !!! Fuel is HIDDEN since 2026-12-21 (owner's decision: no miners yet, may come back later)
Nothing was deleted; contracts keep working on chain. To bring Fuel back, undo these switches:
- index.html: `window.QOGE_FUEL=false` + `<style id="fuel-off">` in <head> (hides #fuelhub with the CRT/MARS-OS,
  nav links, header Fuel price, FUEL tab + bridge strip in tokenomics, ticker demo ad line, footer link).
- vercel.json: redirects /fuel and /fuel/ → / (the page files in fuel/ are untouched).
- api/_screener.js: `export const FUEL_ON = false` (Fuel not listed, pool not fetched).
- api/ai.mjs: Fuel described as paused; links removed; `fuelContext()` call commented out.
Discord /pass and /vote still exist in the bot; the owner's Pass stays valid until 2027-01-18.

## !!! Fuel v2 since 2026-12-20 (v1 retired)
- Owner decided: same mechanics, but NO starting pool. Contracts `FuelV2.sol` + `ReactorV2.sol` (+ the same Furnace)
  in qoge-fuel, tests `test/V2.test.js`, deploy `scripts/deploy-v2.js` (`npm run v2-check` / `v2-deploy`), state in
  `deploy-v2.json`. Deployer = NEW wallet 0x006CE5e5F93b7Ec7ED066F30fB586CA073945e77 (role erased at launch).
- FuelV2: nothing minted at deploy, max 21,024,000 (all mined). ReactorV2: extra immutable `minPoolQuai` = 100 QUAI,
  `poolReady()` (0x301871b7); `buyback()` reverts `PoolNotReady` until the pool holds ≥100 WQUAI. Storage slots unchanged.
- The Fuel/WQUAI pair was created EMPTY. First liquidity (pool.exe, via router addLiquidityETH 0xf305d719) sets the price;
  LP goes to the Reactor (locked forever) or to the adder (withdraw via removeLiquidityETH 0x02751cec in pool.exe → My LP).
- Without a pool: no price → swap, Pass and ads say "no pool yet" (APIs throw `no_pool: …`).
- v1 (0x0063269A…, reactor 0x0011BB45…, furnace 0x004F88A8…, pool 0x002F4B9e…) is removed from the site, screener
  (filtered out) and AI. Its 210,000 FUEL + 1,000 QUAI start pool stays locked in the v1 reactor forever.
- Redis keys for v2: scr:fuel2:pts (chart points), scr:fuel2:ev (fuelscan events).
- LiquidityLock (90 days) was written for v1 and never deployed; pool.exe v2 does not use it.


Read `CLAUDE.md` and `tools/HISTORY.md` first. This file is the memory of the Fuel ecosystem:
the mineable token, the site page, the NFT collection and everything paid in Fuel.
This repo is public: never write keys, seed phrases or secrets here.

## Two folders on the owner's PC
- `C:\Users\0x13kf\Desktop\qoge-site-main` — this site (qoge.fun, Vercel). Publish = `tools\publish.bat`.
- `C:\Users\0x13kf\Desktop\qoge-fuel` — the Fuel contracts + scripts (Hardhat-style, Node). NOT in this repo.
  - `deploy-final.json` — mainnet addresses. `scripts/deploy-quai.js` (`--mode final`, `--check` prints address+balance).
  - npm scripts: `check`, `mine` (mainnet CLI miner, `--fuel 0x0063…`), `mine-test` (Orchard testnet),
    `status`, `buyback` (`--mode final`), `*-test` variants. `scripts/tools.js` has `spend`.
  - `.env` holds the deployer key. NEVER read or print it (only size/mtime). The owner signs and runs everything himself.
  - `nft/` — QOGE RIGS art: qoge-rigs.zip (images, pfp.png, traits.csv, generator), banner 1500×500, metadata zip.

## Mainnet contracts (Quai, zone Cyprus-1, chain 9, RPC https://rpc.quai.network/cyprus1, quai_* methods)
| What | Address |
|---|---|
| Fuel (FUEL) | 0x001D13A75728b29cc0b76e7CB7f1dd86Ed95DBA9 |
| Reactor | 0x0039862C66E4b2c89F0463087462DB793be2853B |
| Furnace | 0x005D29AB351b77aeb619B850De338a8AcB1AE67D |
| Pool Fuel/WQUAI (token0 = Fuel) | 0x005b56252777f1585c16c24b9e61E85f443EFc29 |
| WQUAI | 0x006C3e2AaAE5DB1bCd11A1a097cE572312EADdBB |
| Quainance V2 router | 0x002b6c6BD946D78307824A7a73DF2207d6B9928e |
| $QOGE | 0x0048848cA70eA1560577B4725A84b23B6bC589e2 |
| QOGE/WQUAI pool | 0x001dac18C8702f07D18b1bCdca45E85c6b8364a6 |
- Mining (v2) opened 2026-12-20 07:06:35 UTC (v1 had opened 2026-12-19 06:02:20 UTC). Start difficulty 2^228 (~268M hashes/block), target 60 s/block,
  retarget every 1024 blocks (max ×4), stall rescue after 1024×60 s.
- v1 deployer 0x004d46bb…1Dfe (v2 deployer: 0x006CE5e5…5e77): role erased, contracts have no owner. That key was exposed in a screenshot earlier →
  this address must not hold value; advise moving funds and transferring RIGS ownership / HASHGATE_PAY_TO to a new wallet.
- v2 has no start pool. (The v1 start pool LP, 210,000 FUEL + 1,000 QUAI, is locked in the v1 reactor forever.)

## Tokenomics (as shown on the site)
- 10 FUEL per block: 7.5 miner, 2.5 Reactor. Halving every 1,051,200 blocks (~2 years). Max from mining 21,024,000.
- Reactor: anyone may call `buyback()` once an hour; sells ≤0.5% of pool reserve of Fuel → WQUAI → buys $QOGE and keeps
  it forever (no send function) = the $QOGE BURN. Docs/site/AI call it "burned" (2026-12-20, owner's wish);
  explain once that it sits on the Reactor address, not 0xdead, and explorers may count it. Skips if spot differs >5% from average. Caller gets 0.5% of the batch.
  Gas of one buyback ≈ 12.3 QUAI → worth it when ~0.5% of pool (~553 FUEL) waits in the Reactor.
- Furnace `spend(amount,itemId)` (selector 0xb3a49eae), event Spent(user,itemId,amount,burned,toReactor),
  topic0 0xe8591e9373e8c4801ffc5bb031277889e3e771aee8c55961028bfc65728c9ba9: 50% burned, 50% to the Reactor.
  Needs approve (0x095ea7b3) first; allowance 0xdd62ed3e.
- Verified against contracts/Reactor.sol: TWAP is measured since the previous buyback() call in BOTH pools
  (Fuel/WQUAI and QOGE/WQUAI); a skipped call (Skipped event) still restarts the 1-hour cooldown; step 2 buys $QOGE
  with at most 0.5% of the QOGE pool's WQUAI reserve, leftover WQUAI waits; caller reward only if Fuel was sold.
  Halving counts rewards (epochs), not time; max 64 eras. Anyone can burn their own Fuel (ERC20Burnable).
- The full user-facing explanation is fuel/#docs/TOKENOMICS.TXT (11 sections, EN/RU). The owner wants docs complete,
  with every nuance; when mechanics change, update that file first.
- Fuel price = getReserves (0x0902f1ac) of the pool; QUAI in USD = QOGE price_usd / market.priceQuote (Quainance API).
- Honest note: one found block costs ~2–3 QUAI gas and gives 7.5 FUEL → at current prices browser mining likely costs
  more than it earns. Site says "gas is paid by you"; never call mining "free" or profitable.
- The owner bought ~99,000 FUEL from the deployer address early (concentration; RISKS.TXT mentions big holders).

## Site page qoge.fun/fuel (fuel/index.html, fuel/worker.js, logo*.png, og.jpg)
- Style: Windows cmd window / .bat ("C:\MARS-BASE> …"), IBM Plex Mono, amber #ffb000 / green #3dff6e on black.
  The owner chose this ("старая школа, как запуск батника"); keep every Fuel-related UI in this style.
- Blocks: dir docs (collapsible: per-file "▲ Свернуть файл" + whole box "— Свернуть", remembered in
  localStorage 'fuel-docs-min'; links `#docs/FILE` open it), LORE (LOGS\ENTRY_01..06 unlock at blocks 0,1,100,1024,5000,20000),
  status.exe (price, pool), miner.exe (mining only on button press; background miner log runs only while mining),
  hardware.exe (GPU "coming soon"), powergrid.exe, swap.exe (router buy/sell, 2% slippage), pass.exe, ads.exe,
  reactor.exe (Fuel waiting vs 0.5% of pool, buyback button), how.txt, contracts.
- Docs (EN/RU JSON `var DOCS`): README, HOWTO_MINE, HOWTO_BUY, TOKENOMICS, REACTOR.SYS, FURNACE.SYS, PASS, CONTRACTS, RISKS, FAQ.
- `?net=orchard` switches to the testnet build. Page has `translate="no"` (browser auto-translate mixed languages).
- Lore canon (tools/mars-saga.md): hero is **QOGE** (never "the dog/собака"), abandoned colony, robot Elektron-1, liftoff day 365.

## Main page Fuel hub (index.html, section #fuelhub, CSS `.fh-*`)
- One cmd-style window "fuel-hub.bat": 01 tokenomics (flow mining → spending → furnace → reactor → $QOGE + stats),
  02 QOGE RIGS, 03 how to get Fuel (mine / buy), 04 Fuel Pass (+ "Soon: new features").
  Texts in the dict: fh*, gf*, pm* keys (EN + RU).
- Rocket rail: hidden nav link `<a href="#fuelhub" class="q-navfu">⛽ FUEL</a>` makes a highlighted amber pulsing stop (`#qmarks a.fu`).
- Header button FUEL (q-fu), mobile "FUEL · MINE", footer link.
- Ticker: paid ads with label AD/РЕКЛАМА → fuel/#ads; when < 3 paid ads run, a demo line sells the slot itself.

## Paid in Fuel
### Ticker ads — api/ads.mjs
- $1 in Fuel per 24 h (was $2 until 2026-12-19 evening), text 10–90 chars, filter (no links/@/wallet/seed words), max 3 at once (then queue).
- GET active; `?action=quote&text=` → itemId = keccak("qoge-ad:"+text) + Fuel amount; POST {tx,text} verifies receipt +
  Spent log (≥85% of price, ≤3 h old, tx used once via SET NX); `?action=remove&id&key=ADS_ADMIN_KEY`.
### Fuel Pass — api/pass.mjs + /pass in Discord
- $3 in Fuel for 30 days, symbolic support "instead of a donation"; gives Discord role **Fuel Pass** → private #research,
  votes (/vote), "new closed products soon". Not an investment: no share, no income — always say so.
- itemId = keccak("qoge-pass:"+discordUid). GET quote/status/supporters (+ hourly sweep removes expired roles);
  POST {tx,uid} verifies like ads, extends from max(now, current end), gives role via bot (PUT member role).
- Discord setup done 2026-12-19: role "Fuel Pass", role "QOGE Bot" (Manage Roles, above Fuel Pass, given to the bot),
  private channel #research in category RESEARCH (Fuel Pass, Team, Moderator, QOGE Bot). First Pass bought by the owner
  (active until 2027-01-18, role given).
- Guide: fuel/#docs/PASS.TXT. Discord announcement EN/RU was drafted in chat.
### Votes — /vote in api/discord.mjs
- `/vote start question options:"A | B | C"` (2–5, Manage Server), buttons vt:<id>:<n>; only Fuel Pass (role or active
  pass:exp) can vote, one vote, can change; live results on the card; `/vote end`, `/vote status`. Redis vt:*.
- After changing commands open https://www.qoge.fun/api/discord?action=setup (throttled 1/min).

## QOGE RIGS NFT (Bazarr launchpad, zora-721)
- Collection 0x0037d09dfd651bb52ce7543f26b0132ce3bb3308, 1,998, 250 QUAI, max 5 per wallet, royalty 5%, no seasons.
  Mint: https://launchpad.bazarr.xyz/mint/0x0037d09dfd651bb52ce7543f26b0132ce3bb3308 (live; #1 minted by the owner).
- Collectible only. Owner's promise: 80% of mint money he buys Fuel by hand, 20% team. It is NOT in the contract —
  always write it as a manual team promise.
- Metadata served by api/rigs.js: /rigs/meta/:id and /rigs/meta/collection; images /rigs/img/N.webp proxied from IPFS
  (Pinata free tier blocked) — CID images bafybeidn2q6a5q663n35jzfpkhza5pkyosrjscdlkcw3sbytkhwzf547bq/images/,
  cover bafybeicqfhardhcfoppdgsawzr7jg4pxtxkib5sqkecd5a7pebw7wd2hoy. Cards say "■ 1 OF 1,998" (old "LIFETIME PASS" art removed).

## Screener (api/_screener.js + screener/index.html)
- FUEL is added from on-chain pool data (fuelPool(): getReserves + totalSupply) because explorer/Quainance do not index it;
  src 'qoge', buy button → ../fuel/#swapSec, no chart until Quainance indexes the pool.

## Quainance
- Token page exists but empty (no market). The owner must ask Quainance to add the pool to Trade Zone
  (text with token/pool/router addresses was given). Until then swap.exe trades through the same router.

## Legal / safety lines (keep)
- No paid raffles or "Fuel for a chance to win NFT" (Russian criminal code art. 171.2). Giveaways stay free (QOGE Holder).
- No promises of price or income. Mining only on button press. Never touch CAPTCHAs.
- Claude never signs, sends or deploys anything; never asks for or reads keys/seed phrases.

## Open / next
- Owner: run publish.bat after each change; move funds off the exposed deployer; transfer RIGS ownership; pay Pinata or
  move images; warm /rigs/img/41..1998 cache; ask Quainance for Trade Zone; first Reactor buyback at ~553 FUEL;
  test selling in swap.exe with a small amount; post first content in #research; start the first /vote.
- Ideas the owner liked but not built: Pass perks on the site (QOGE AI without limits, screener/Rug Radar premium,
  free premium Gift cards, ads discount, Pass badge on share cards, supporters wall), premium Gift cards for Fuel
  (themes Terminal / Dump / Reactor, $0.5), crafting game (no paid chance), GPU miner, making mining worth the gas.

## Reactor price check (learned on launch day)
- Both first buyback() calls were Skipped: Fuel spot was 26% / 8.9% away from the TWAP since the previous call
  (the owner's own small buys move the tiny pool >5%). A skipped call still restarts the 1-hour cooldown.
- reactor.exe recomputes the check in the browser from storage: OZ 5.6 ReentrancyGuard is namespaced, so Reactor
  slot0 = lastBuyback, slot1 = fuelCumLast, slot2 = qogeCumLast, slot3 = obsTime (verified in a hardhat test).
  It shows "will be SKIPPED ... passes in ~N min" or "goes through", checks QUAI for gas before sending, and after the
  receipt tells Skipped vs Buyback (data words: fuelSold, quaiOut, quaiSpent, qogeBought, reward).
- LiquidityLock (contracts/LiquidityLock.sol in qoge-fuel, 8 tests): pool.exe adds liquidity only through it, locked
  90 days, unlock by the same wallet returns Fuel + QUAI. Site has `var LOCK=''` until the owner runs `npm run lock-deploy`;
  then put the address into LOCK (fuel/index.html) and into POOL.TXT.
