// Vercel Edge Function: "Rug Radar" — a quick safety check of any token on Quai Network.
//
//   GET /api/rug?a=0x…      -> checks of one ERC-20 token (edge-cached 10 min)
//   GET /api/rug?q=TICKER   -> tokens whose name or ticker matches (to pick the address)
//   GET /api/rug?list=1     -> every token on Quai for the QOGE Screener (see api/_screener.js)
//   GET /api/rug?backers=1  -> donations to the project wallet ("Supported the mission" on the main page)
//   GET /api/rug?hist=1     -> history of the Screener header numbers (liquidity, volume, QUAI price, pulse)
//   GET /api/rug?chart=…    -> price candles of one market for the Screener
//   GET /api/rug?info=…     -> token page extras: trades, holders, 1h/6h/24h/7d changes
//   GET /api/rug?sparks=…   -> 30-day mini charts for up to 40 tokens of the Screener list
//   GET /api/rug?sat=1      -> moves of 2009-2010 mining rewards for the news page (see api/_satoshi.js); ?sat=run scans now
//
// What is checked (public on-chain data only, nothing is stored):
//   1. Contract powers: the function list is read from the deployed bytecode (works for unverified contracts too) and
//      matched against known dangerous functions (mint, pause, blacklist, fees, limits, trading switch, upgrade,
//      burning other people's tokens, withdrawing). Unknown function ids are looked up in the public signature
//      database (openchain.xyz). Minimal-proxy clones are followed to their implementation; EIP-1967 proxies are flagged.
//   2. Who controls it: owner() -> none / renounced / a live address.
//   3. Holders: the biggest wallets as % of the supply; pools, burn addresses and other contracts are excluded.
//   4. Liquidity: the AMM pool (Quainance, or any Uniswap-V2-style pair among the holders), its size and how much of
//      the LP tokens is burned (cannot be withdrawn). Tokens still on a bonding curve keep liquidity inside the curve.
//   5. Age of the token, creator wallet and its share, verified source.
// The verdict is a hint, not a guarantee: a contract can hide risks we do not detect (e.g. a sell block in custom code).
export const config = { runtime: 'edge' };
import { scan as satScan, state as satState } from './_satoshi.js';   // Satoshi-era coin watcher: ?sat=1, ?sat=run
import { build as screenerList, candles as screenerCandles, sparks as screenerSparks, info as screenerInfo, INTERVALS, listFromCache, listToCache, fuelEvents, histGet, backers } from './_screener.js';   // QOGE Screener: ?list=1, ?chart=

const RPC = 'https://rpc.quai.network/cyprus1';
const EXP = 'https://explorer.qu.ai/api';
const SCAN = 'https://quaiscan.io/api/v2';
const QNC = 'https://www.quainance.com/api';
const SIGDB = 'https://api.openchain.xyz/signature-database/v1/lookup';
const UA = { accept: 'application/json', 'user-agent': 'qoge-site-rugradar/1.0 (+https://www.qoge.fun/radar/)' };
const ZERO = '0x0000000000000000000000000000000000000000';
const BURN = new Set([ZERO, '0x000000000000000000000000000000000000dead', '0x0050af0000000000000000000000000000000000']);   // last one: SOAP burn
const lc = s => String(s || '').toLowerCase();
// Exchange hot wallets (same list as api/quai-whales.js) and well-known system tokens.
const EXCH = { '0x007e2f1a4709b812f339f22e18032118fbcc8987': 'Gate', '0x006243e4ee6c2cf6f993036f27f0a88f265ddb4a': 'MEXC', '0x0075b7f9f9b07c9cb9797926399f7298edf5e182': 'Kraken' };
const KNOWN = { '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb': 'wrapped', '0x002b2596ecf05c93a31ff916e8b456df6c77c750': 'wrapped', '0x0049f7cbca3556c2dfae62aafa7015f99de1b8f5': 'bridged' };
const json = (o, status = 200, cache = 'public, max-age=60, s-maxage=600, stale-while-revalidate=1800') =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache, 'access-control-allow-origin': '*' } });

// Keccak-256 (Ethereum) on BigInt lanes: EIP-55 checksums (the Quai RPC refuses addresses with a wrong one) and code fingerprints.
const RC = ['0x1','0x8082','0x800000000000808a','0x8000000080008000','0x808b','0x80000001','0x8000000080008081','0x8000000000008009','0x8a','0x88','0x80008009','0x8000000a','0x8000808b','0x800000000000008b','0x8000000000008089','0x8000000000008003','0x8000000000008002','0x8000000000000080','0x800a','0x800000008000000a','0x8000000080008081','0x8000000000008080','0x80000001','0x8000000080008008'].map(BigInt);
const ROT = [[0,36,3,41,18],[1,44,10,45,2],[62,6,43,15,61],[28,55,25,21,56],[27,20,39,8,14]];
const M64 = (1n << 64n) - 1n;
const rol = (x, n) => n ? ((x << BigInt(n)) | (x >> BigInt(64 - n))) & M64 : x;
function f(A) {
  for (const rc of RC) {
    const C = [0,1,2,3,4].map(x => A[x][0] ^ A[x][1] ^ A[x][2] ^ A[x][3] ^ A[x][4]);
    const D = [0,1,2,3,4].map(x => C[(x + 4) % 5] ^ rol(C[(x + 1) % 5], 1));
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x][y] ^= D[x];
    const B = [[],[],[],[],[]];
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y][(2 * x + 3 * y) % 5] = rol(A[x][y], ROT[x][y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x][y] = B[x][y] ^ ((~B[(x + 1) % 5][y] & M64) & B[(x + 2) % 5][y]);
    A[0][0] ^= rc;
  }
}
function keccak256(bytes) {
  const r = 136, b = [...bytes, 1];
  while (b.length % r) b.push(0);
  b[b.length - 1] |= 0x80;
  const A = [0,1,2,3,4].map(() => [0n,0n,0n,0n,0n]);
  for (let i = 0; i < b.length; i += r) {
    for (let j = 0; j < r / 8; j++) { let v = 0n; for (let k = 7; k >= 0; k--) v = (v << 8n) | BigInt(b[i + 8 * j + k]); A[j % 5][Math.floor(j / 5)] ^= v; }
    f(A);
  }
  let hex = '';
  for (let j = 0; j < 4; j++) { let v = A[j % 5][Math.floor(j / 5)]; for (let k = 0; k < 8; k++) { hex += (v & 0xffn).toString(16).padStart(2, '0'); v >>= 8n; } }
  return hex;
}
function checksum(a) {
  const s = a.toLowerCase().replace(/^0x/, ''), h = keccak256([...s].map(c => c.charCodeAt(0)));
  return '0x' + [...s].map((c, i) => parseInt(h[i], 16) >= 8 ? c.toUpperCase() : c).join('');
}

// Known function ids -> category:name. Categories: M mint, K burn other people's tokens, P pause/freeze, B blacklist,
// F fees/taxes, L tx/wallet limits, T trading switch, U upgrade, W withdraw from the contract, X fee/limit exemptions,
// O ownership, S standard/harmless.
const SIGS = {"40c10f19":"M:mint","a0712d68":"M:mint","449a52f8":"M:mintTo","6a627842":"M:mint","cc872b66":"M:issue","4e6ec247":"M:_mint","f0dda65c":"M:mintTokens","484b973c":"M:ownerMint","e58306f9":"M:adminMint","b921e163":"M:increaseSupply","40753a76":"M:addSupply","68573107":"M:batchMint","279a669e":"M:airdropMint","7a43e23f":"M:rebase","e30443bc":"M:setBalance","8456cb59":"P:pause","3f4ba83a":"P:unpause","16c38b3c":"P:setPaused","1031e36e":"P:pauseTrading","8d1fdf2f":"P:freeze","e724529c":"P:freezeAccount","f435f5a7":"P:lock","9fe9f623":"P:setTransferEnabled","f9f92be4":"B:blacklist","75e3661e":"B:unblacklist","44337ea1":"B:addToBlacklist","537df3b6":"B:removeFromBlacklist","153b0d1e":"B:setBlacklist","455a4396":"B:blacklistAddress","9cfe42da":"B:addBlacklist","342aa8b5":"B:setBot","9c0db5f3":"B:setBots","d34628cc":"B:addBots","273123b7":"B:delBot","00b8cf2a":"B:blockBots","d01dd6d2":"B:setBlacklisted","9155e083":"B:updateBlacklist","a0e38492":"B:setIsBlacklisted","0ecb93c0":"B:addBlackList","e4997dc5":"B:removeBlackList","f3bdc228":"B:destroyBlackFunds","ca6507af":"B:setSniper","c5377ae5":"B:manageBots","c57f8cfb":"B:setAntiBot","69fe0e2d":"F:setFee","0b78f9c0":"F:setFees","cec10c11":"F:setFees","c4081a4c":"F:setTaxFee","061c82d0":"F:setTaxFeePercent","0cc835a3":"F:setBuyFee","8b4cee08":"F:setSellFee","dc1052e2":"F:setBuyTax","8cd09d50":"F:setSellTax","2e5bb6ff":"F:setTax","c647b20e":"F:setTaxes","6db79437":"F:updateFees","8095d564":"F:updateBuyFees","c17b5b8c":"F:updateSellFees","8ee88c53":"F:setLiquidityFeePercent","625e764c":"F:setMarketingFee","45596e2e":"F:setFeeRate","8f02bb5b":"F:setTransferFee","59acbe4e":"F:setSwapFees","21ecff5b":"F:changeFees","7ce3489b":"F:setFeePercent","52f7c988":"F:setFee","9012c4a8":"F:updateFee","5cb23e12":"F:setTaxRates","ec1f3f63":"F:reduceFee","efdcd974":"F:setFeeReceiver","5d098b38":"F:setMarketingWallet","ea414b28":"F:setTaxWallet","ec28438a":"L:setMaxTxAmount","d543dbeb":"L:setMaxTxPercent","ea1644d5":"L:setMaxWalletSize","5d0044ca":"L:setMaxWallet","27a14fc2":"L:setMaxWalletAmount","203e727e":"L:updateMaxTxnAmount","c18bc195":"L:updateMaxWalletAmount","bc337182":"L:setMaxTx","751039fc":"L:removeLimits","c4590d3f":"L:setLimits","e99c9d09":"L:setMaxSellAmount","4fc3f41a":"L:setCooldown","8a8c523c":"T:enableTrading","c9567bf9":"T:openTrading","c2e5ec04":"T:setTradingEnabled","8f70ccf7":"T:setTrading","293230b8":"T:startTrading","0d295980":"T:tradingStatus","21c03a97":"T:setTradingOpen","01339c21":"T:launch","e01af92c":"T:setSwapEnabled","17700f01":"T:disableTrading","97a98955":"T:closeTrading","3659cfe6":"U:upgradeTo","4f1ef286":"U:upgradeToAndCall","d784d426":"U:setImplementation","17a68dd8":"U:changeImplementation","3ccfd60b":"W:withdraw","2e1a7d4d":"W:withdraw","49df728c":"W:withdrawTokens","9e281a98":"W:withdrawToken","57376198":"W:rescueTokens","8980f11f":"W:recoverERC20","8cd4426d":"W:rescueERC20","db2e21bc":"W:emergencyWithdraw","cb963728":"W:withdrawStuckTokens","364333f4":"W:clearStuckBalance","51bc3c85":"W:manualSwap","6fc3eaec":"W:manualsend","01681a62":"W:sweep","437823ec":"X:excludeFromFee","ea2f0b37":"X:includeInFee","6612e66f":"X:setExcludedFromFee","c0246668":"X:excludeFromFees","658d4b7f":"X:setIsFeeExempt","7571336a":"X:excludeFromMaxTransaction","53d6fd59":"X:setWhitelist","e43252d7":"X:addToWhitelist","8da5cb5b":"O:owner","f2fde38b":"O:transferOwnership","715018a6":"O:renounceOwnership","893d20e8":"O:getOwner","79ba5097":"O:acceptOwnership","06fdde03":"S:name","95d89b41":"S:symbol","313ce567":"S:decimals","18160ddd":"S:totalSupply","70a08231":"S:balanceOf","a9059cbb":"S:transfer","dd62ed3e":"S:allowance","095ea7b3":"S:approve","23b872dd":"S:transferFrom","39509351":"S:increaseAllowance","a457c2d7":"S:decreaseAllowance","42966c68":"S:burn","79cc6790":"S:burnFrom","d505accf":"S:permit","7ecebe00":"S:nonces","3644e515":"S:DOMAIN_SEPARATOR","84b0196e":"S:eip712Domain","01ffc9a7":"S:supportsInterface","e30c3978":"S:pendingOwner","5c975abb":"S:paused","355274ea":"S:cap","54fd4d50":"S:version","248a9ca3":"S:getRoleAdmin","91d14854":"S:hasRole","2f2ff15d":"S:grantRole","d547741f":"S:revokeRole","36568abe":"S:renounceRole","a217fddf":"S:DEFAULT_ADMIN_ROLE","d5391393":"S:MINTER_ROLE","e63ab1e9":"S:PAUSER_ROLE","49bd5a5e":"S:uniswapV2Pair","1694505e":"S:uniswapV2Router","e8a3d485":"S:contractURI","52d1902d":"S:proxiableUUID","5c60da1b":"S:implementation","9dc29fac":"K:burn","13af4035":"O:setOwner","30adf81f":"S:PERMIT_TYPEHASH","03ee438c":"S:metadataURI","16eebd1e":"S:launcher","02d05d3f":"S:creator","88d695b2":"S:batchTransfer"};
// Names from the signature database -> category (setters only: getters such as isBlacklisted() are skipped).
const RULES = [
  ['U', /^(upgradeTo|upgradeToAndCall|setImplementation|changeImplementation)$/i],
  ['M', /mint|^issue$|increaseSupply|addSupply|^rebase$|^setBalance$/i],
  ['P', /^(pause|unpause|setPaused|freeze|unfreeze|freezeAccount|lockAccount|setTransferEnabled|setTransfersEnabled)$/i],
  ['B', /black|bot|sniper|^(ban|block)\w*/i],
  ['F', /fee|tax/i],
  ['L', /maxTx|maxWallet|maxSell|maxBuy|limits?$|cooldown/i],
  ['T', /trading|^launch$|swapEnabled/i],
  ['W', /withdraw|rescue|recover|stuck|sweep|^manual(swap|send)$/i],
  ['O', /owner/i],
];
// Launchpad templates (survey of the 150 biggest ERC-20s on Quai, 2026-11-29). Key = fingerprint of the bytecode with
// long constants (addresses, hashes, metadata) blanked, so tokens made from one template match; clones = EIP-1167 implementation.
const TEMPLATES = {
  'a432d7f6f8b792f7': { lp: 'Quainance', n: 46, ex: ['QOGE', 'QMON', 'BDELTA'] },
  'c664b3c0d8a0e403': { lp: null, n: 32, ex: ['BOSS', 'TRUMP', 'QPEPE'] },
  'b314bf166f84005b': { lp: null, n: 19, ex: ['SY', 'SAILOR', 'HADOUQI'] },
  '2f053ee33e98ebcd': { lp: null, n: 5, ex: ['POOP', 'QSWAP', 'JOULE'] },
  'clone:0x0059af4b7441e15e06e4686bd2f4cc5dff5aaa0a': { lp: null, n: 13, ex: ['QAXE', 'HRT', 'KISHORE'] },
  'clone:0x007a8fc000eb5d353b1f3c5c7019efeaaa3d5d03': { lp: null, n: 2, ex: ['HBOME', 'CAMEL'] },
};
function fingerprint(hex) {
  const b = String(hex || '').replace(/^0x/, ''); let o = '';
  for (let i = 0; i < b.length;) {
    const op = parseInt(b.substr(i, 2), 16); o += b.substr(i, 2); i += 2;
    if (op >= 0x60 && op <= 0x7f) { const n = op - 0x5f, d = b.substr(i, n * 2); o += n >= 20 ? '0'.repeat(d.length) : d; i += n * 2; }
  }
  if (o.length % 2) o += '0';
  const bytes = []; for (let i = 0; i < o.length; i += 2) bytes.push(parseInt(o.substr(i, 2), 16));
  return keccak256(bytes).slice(0, 16);
}
const isGetter = n => /^(is|get|has|view|_?is)[A-Z_]/.test(n) || /^[A-Z0-9_]+$/.test(n) || /^(minted|mintable|totalMinted|mintCount|mintPrice|mintedBy|max|min|total)/i.test(n);

async function get(url, ms = 7000) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(url.replace(/\?.*/, '') + ' -> HTTP ' + r.status);
  return r.json();
}
async function rpc(method, params, ms = 7000) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(ms),
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(method + ': ' + (j.error.message || 'error'));
  return j.result;
}
const code = a => rpc('quai_getCode', [checksum(a), 'latest']);
const call = (to, data) => rpc('quai_call', [{ to: checksum(to), data }, 'latest']);
const pad = a => lc(a).slice(2).padStart(64, '0');
const big = h => (h && h !== '0x') ? BigInt(h) : 0n;
const word = (h, i) => '0x' + String(h || '').slice(2 + 64 * i, 2 + 64 * (i + 1));
const addrOf = w => '0x' + String(w || '').slice(-40);
const pct = (a, b) => b > 0n ? Number(a * 1000000n / b) / 10000 : 0;
function units(v, dec = 18) {
  if (v == null || v === '') return 0;
  const s = String(v);
  if (/e/i.test(s)) return Number(s) / 10 ** dec;
  const b = BigInt(s.split('.')[0]), d = 10n ** BigInt(dec);
  return Number(b / d) + Number(b % d) / Number(d);
}
const toBig = v => { const s = String(v ?? '0'); if (/e/i.test(s)) return BigInt(Math.round(Number(s)).toLocaleString('fullwide', { useGrouping: false })); return BigInt(s.split('.')[0] || '0'); };

// Function ids from the dispatcher: PUSH4 <id> directly followed by EQ (or DUP2 EQ). Push data is skipped properly.
function selectors(hex) {
  const b = String(hex || '').replace(/^0x/, ''), out = new Set();
  for (let i = 0; i < b.length;) {
    const op = parseInt(b.substr(i, 2), 16); i += 2;
    if (op >= 0x60 && op <= 0x7f) {
      const n = op - 0x5f;
      if (op === 0x63) {
        const next = b.substr(i + 8, 2), next2 = b.substr(i + 10, 2);
        if (next === '14' || (next === '81' && next2 === '14')) out.add(b.substr(i, 8));
      }
      i += n * 2;
    }
  }
  return [...out];
}
// EIP-1167 minimal proxy -> implementation address
const cloneOf = hex => { const m = /^0x363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3$/i.exec(hex || ''); return m ? '0x' + lc(m[1]) : null; };

// Max supply for the screener, read from the contract itself:
//   cap() / maxSupply() / MAX_SUPPLY() set -> that number ('cap')
//   no mint function in the code            -> the supply can never grow: max = total ('fixed')
//   mint function, owner renounced, no roles -> nobody can mint any more: max = total ('renounced')
//   mint function and someone can call it    -> no limit ('mint');  EIP-1967 upgradeable proxy -> can change ('proxy')
const MINT_IDS = Object.keys(SIGS).filter(id => /^M:/.test(SIGS[id]));
const CAP_IDS = ['355274ea', 'd5abeb01', '32cb6b0c'];   // cap(), maxSupply(), MAX_SUPPLY()
const SLOT_1967 = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
async function maxSupplyOf(a, total, dec) {
  const [hex0, slot, own] = await Promise.all([code(a), rpc('quai_getStorageAt', [checksum(a), SLOT_1967, 'latest']).catch(() => null),
    call(a, '0x8da5cb5b').catch(() => null)]);
  if (!hex0 || hex0 === '0x') return null;
  if (slot && big(slot) !== 0n) return { k: 'proxy' };
  const impl = cloneOf(hex0), hex = impl ? (await code(impl).catch(() => null)) || hex0 : hex0;
  const ids = new Set(selectors(hex));
  for (const id of CAP_IDS) if (ids.has(id)) {
    const v = big(await call(a, '0x' + id).catch(() => null));
    if (v > 0n) return { v: units(v.toString(), dec), k: 'cap' };
  }
  if (!MINT_IDS.some(id => ids.has(id))) return { v: total, k: 'fixed' };
  if (!ids.has('2f2ff15d') && own && own !== '0x' && big(own) === 0n) return { v: total, k: 'renounced' };
  return { k: 'mint' };
}
// Screener extras (all read-only, each one optional: a failure just leaves the field out)
// LP lock: how much of the pool's LP tokens is burned, and how much one wallet (the creator?) can pull out.
async function addLp(r, m, k) {
  if (!m || k === 'CURVE') return;
  try {
    const [ts, b0, bd, lp] = await Promise.all([call(m, '0x18160ddd'), call(m, '0x70a08231' + pad(ZERO)).catch(() => null),
      call(m, '0x70a08231' + pad('0x000000000000000000000000000000000000dead')).catch(() => null), get(`${EXP}/token/${m}`, 5000).catch(() => null)]);
    const tot = big(ts);
    if (tot <= 0n) return;
    const cr = r.meta && r.meta.creator;
    const lph = (lp && lp.holders || []).map(h => ({ a: lc(h.address), raw: toBig(h.balance) })).filter(h => !BURN.has(h.a) && h.raw > 0n);
    const crRaw = lph.filter(h => h.a === cr).reduce((x, h) => x + h.raw, 0n);
    r.lp = { burned: pct(big(b0) + big(bd), tot), top: lph[0] ? pct(lph[0].raw, tot) : 0, topA: lph[0] ? lph[0].a : null,
      topIsCreator: !!(lph[0] && lph[0].a === cr), creator: pct(crRaw, tot), providers: lph.length };
  } catch (e) {}
}
// Creator: what the deployer wallet got, sold into the pool, sent elsewhere, holds now, and when it last moved.
async function addCreator(r, a, m) {
  const cr = r.meta && r.meta.creator, dec = r.meta && r.meta.dec || 18, total = r.supply && r.supply.total;
  if (!cr) return;
  try {
    const [j, bal] = await Promise.all([get(`${EXP}/address/${cr}/token-transfers?limit=100&token=${a}`, 6000), call(a, '0x70a08231' + pad(cr)).catch(() => null)]);
    const it = (j && j.items || []).filter(x => lc(x.token_address) === a);
    const pools = new Set([lc(m), lc(r.meta.market)].filter(Boolean));
    const ts = x => { const v = x.timestamp; const n = Number(v); return isFinite(n) && n > 0 ? (n > 1e12 ? n / 1000 : n) : Date.parse(v) / 1000 || 0; };
    let got = 0, sold = 0, bought = 0, sent = 0, last = 0;
    for (const x of it) {
      const v = units(x.value, dec), f = lc(x.from_addr), t = lc(x.to_addr);
      if (t === cr && f !== cr) { if (pools.has(f)) bought += v; else got += v; }
      if (f === cr && t !== cr) { if (pools.has(t)) sold += v; else sent += v; }
      last = Math.max(last, ts(x));
    }
    const now = bal != null ? units(big(bal).toString(), dec) : null;
    r.creator = { a: cr, now, nowPct: now != null && total ? now / total * 100 : null, got, bought, sold, sent, last: last || null, n: it.length, more: !!(j && j.hasMore) };
  } catch (e) {}
}
// Launch curve (Quainance): how far the token is from moving into a normal pool.
async function addCurve(r, a, k) {
  if (k !== 'CURVE') return;
  try {
    const j = await get(`${QNC}/quai-explorer/trade-zone/token?address=${a}&view=summary`, 6000);
    const t = j && j.token || {}, mk = t.market || {};
    const bps = [mk.graduationProgressBps, t.graduationProgressBps, j && j.graduationProgressBps].find(v => v != null);
    const col = [mk.collateralQuai, t.collateralQuai].find(v => v != null);
    if (bps == null) return;
    r.curve = { pct: Math.max(0, Math.min(100, Number(bps) / 100)), quai: col != null ? Number(col) : null };
  } catch (e) {}
}
// Portfolio import: tokens come from the address's token transfers (explorer), balances straight from the contracts.
// ABI string (or bytes32) return value -> text
function strOf(h) {
  if (!h || h.length < 66) return '';
  const hex = h.slice(2);
  let bytes = hex;
  if (hex.length >= 192 && parseInt(hex.slice(0, 64), 16) === 32) { const n = parseInt(hex.slice(64, 128), 16); bytes = hex.slice(128, 128 + n * 2); }
  else bytes = hex.slice(0, 64).replace(/(00)+$/, '');
  try { return decodeURIComponent(bytes.replace(/../g, '%$&')).replace(/[^\x20-\x7e]/g, '').slice(0, 16); } catch (e) { return ''; }
}
async function walletTokens(w) {
  const seen = new Map();
  let cursor = null, more = false;
  for (let i = 0; i < 8; i++) {
    const j = await get(`${EXP}/address/${w}/token-transfers?limit=100${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`, 7000);
    for (const x of j && j.items || []) {
      if (/721|1155/.test(String(x.token_type || ''))) continue;
      const ta = lc(x.token_address);
      if (/^0x[0-9a-f]{40}$/.test(ta) && !seen.has(ta)) seen.set(ta, { d: Number(x.token_decimals) || 18, s: x.token_symbol || '' });
    }
    more = !!(j && j.hasMore && j.nextCursor);
    if (!more) break;
    cursor = j.nextCursor;
  }
  const list = [...seen].slice(0, 200), out = [];
  for (let i = 0; i < list.length; i += 10) {
    await Promise.all(list.slice(i, i + 10).map(async ([ta, m]) => {
      const b = big(await call(ta, '0x70a08231' + pad(w)).catch(() => null));
      if (b <= 0n) return;
      const row = { a: ta, s: m.s, bal: units(b.toString(), m.d) };
      // an AMM pair (LP token): its share of both reserves, so the page can value it
      const t0 = await call(ta, '0x0dfe1681').catch(() => null);
      if (t0 && t0.length >= 66) {
        const [t1, res, ts] = await Promise.all([call(ta, '0xd21220a7').catch(() => null), call(ta, '0x0902f1ac').catch(() => null), call(ta, '0x18160ddd').catch(() => null)]);
        const A0 = lc(addrOf(t0)), A1 = t1 ? lc(addrOf(t1)) : null, tot = big(ts);
        if (A1 && res && tot > 0n) {
          const [d0, d1] = await Promise.all([A0, A1].map(x => call(x, '0x313ce567').then(v => Number(big(v))).catch(() => 18)));
          const sh = Number(b * 1000000000n / tot) / 1e9;
          row.lp = { share: sh, t0: A0, t1: A1, a0: units(big(word(res, 0)).toString(), d0) * sh, a1: units(big(word(res, 1)).toString(), d1) * sh };
          const [s0, s1] = await Promise.all([A0, A1].map(x => (seen.get(x) || {}).s || call(x, '0x95d89b41').then(strOf).catch(() => '')));
          row.lp.s0 = s0; row.lp.s1 = s1;
        }
      }
      out.push(row);
    }));
  }
  const q = await rpc('quai_getBalance', [checksum(w), 'latest']).catch(() => null);
  return { w, quai: q != null ? units(big(q).toString(), 18) : null, tokens: out, partial: more, at: Date.now() };
}
async function addMax(r, a) {
  const S = r && r.supply;
  if (!S) return;
  if (S.max) { S.maxK = 'cap'; return; }
  const x = await maxSupplyOf(a, S.total, r.meta && r.meta.dec || 18).catch(() => null);
  if (x) { S.max = x.v || null; S.maxK = x.k; }
}

async function search(q) {
  // official explorer first (Quaiscan sometimes refuses Vercel), Quaiscan as a backup
  try {
    const j = await get(`${EXP}/tokens?q=${encodeURIComponent(q)}`, 5000);
    const r = (j.items || []).filter(x => /ERC-?20/i.test(x.type || '')).sort((x, y) => (y.holder_count || 0) - (x.holder_count || 0))
      .map(x => ({ address: lc(x.contract_address), name: x.name, symbol: x.symbol, holders: x.holder_count || 0 })).slice(0, 10);
    if (r.length) return r;
  } catch (e) {}
  const j = await get(`${SCAN}/search?q=${encodeURIComponent(q)}`);
  return (j.items || []).filter(x => x.type === 'token' && /ERC-?20/i.test(x.token_type || ''))
    .map(x => ({ address: lc(x.address), name: x.name, symbol: x.symbol })).slice(0, 10);
}

export default async function handler(req, ctx) {
  const u = new URL(req.url), q = (u.searchParams.get('q') || '').trim();
  if (u.searchParams.has('sat')) {
    try {
      if (u.searchParams.get('sat') === 'run') return json(await satScan(15000), 200, 'no-store'); // edge: answer within 25 s; blocks are fetched 4 at a time
      return json(await satState(), 200, 'public, max-age=60, s-maxage=120, stale-while-revalidate=600');
    } catch (e) { return json({ error: String(e.message || e) }, 502, 'no-store'); }
  }
  if (u.searchParams.has('info')) {
    const A = /^0x[0-9a-f]{40}$/, g = n => lc(u.searchParams.get(n) || '');
    const a = g('info'), m = g('m'), t = g('t'), q = g('q'), k = (u.searchParams.get('k') || 'AMM').toUpperCase();
    if (!A.test(a) || (m && (!A.test(m) || !A.test(t) || !A.test(q))) || !/^(AMM|CURVE|FUEL)$/.test(k)) return json({ error: 'bad_request' }, 400, 'no-store');
    try { const r = await screenerInfo({ a, m: m || null, t, q, k, inv: u.searchParams.get('inv') === '1' }); await Promise.all([addMax(r, a), addLp(r, m, k), addCreator(r, a, m), addCurve(r, a, k)]); return json(r, 200, 'public, max-age=60, s-maxage=120, stale-while-revalidate=600'); }
    catch (e) { return json({ error: 'sources_down' }, 502, 'no-store'); }
  }
  if (u.searchParams.has('wallet')) {   // portfolio: every ERC-20 a Quai address holds now (read-only, nothing is stored)
    const w = lc(u.searchParams.get('wallet') || '');
    if (!/^0x[0-9a-f]{40}$/.test(w)) return json({ error: 'bad_request' }, 400, 'no-store');
    try { return json(await walletTokens(w), 200, 'public, max-age=30, s-maxage=60, stale-while-revalidate=300'); }
    catch (e) { return json({ error: 'sources_down' }, 502, 'no-store'); }
  }
  if (u.searchParams.has('sparks')) {
    const list = [...new Set(lc(u.searchParams.get('sparks')).split(',').filter(x => /^0x[0-9a-f]{40}$/.test(x)))].slice(0, 40);
    if (!list.length) return json({ error: 'bad_request' }, 400, 'no-store');
    try { const r = await screenerSparks(list, undefined, 'https://' + (u.host || 'www.qoge.fun') + '/api/rug?list=1'); return json(r, 200, r.fail && r.fail.length ? 'public, max-age=60, s-maxage=120' : 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400'); }
    catch (e) { return json({ error: 'sources_down' }, 502, 'no-store'); }
  }
  if (u.searchParams.get('fuel') === 'stats') {   // fuelscan.exe: Fuel contract events (miners, buybacks, skips, Furnace spends, pool trades)
    try { return json(await fuelEvents(), 200, 'public, max-age=30, s-maxage=60, stale-while-revalidate=300'); }
    catch (e) { return json({ error: 'sources_down', detail: String(e && e.message || e).slice(0, 200) }, 502, 'no-store'); }
  }
  if (u.searchParams.has('chart')) {
    const A = /^0x[0-9a-f]{40}$/, p = k => lc(u.searchParams.get(k) || '');
    const token = p('chart'), market = p('m'), quote = p('q'), kind = (u.searchParams.get('k') || 'AMM').toUpperCase(), interval = Number(u.searchParams.get('i') || 86400);
    const count = Math.max(10, Math.min(300, Number(u.searchParams.get('n')) || 300));
    if (!A.test(token) || !A.test(market) || !A.test(quote) || !['AMM', 'CURVE', 'FUEL'].includes(kind) || !INTERVALS.includes(interval)) return json({ error: 'bad_request' }, 400, 'no-store');
    try { const cc = kind === 'FUEL' ? 'public, max-age=60, s-maxage=60' : interval >= 14400 ? 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600' : 'public, max-age=60, s-maxage=120, stale-while-revalidate=600'; return json(await screenerCandles({ token, market, quote, kind, interval, count }), 200, cc); }
    catch (e) { return json({ error: 'sources_down', detail: kind === 'FUEL' ? String(e && e.message || e).slice(0, 200) : undefined }, 502, 'no-store'); }
  }
  if (u.searchParams.has('backers')) {
    try { return json(await backers(), 200, 'public, max-age=120, s-maxage=300, stale-while-revalidate=3600'); }
    catch (e) { return json({ error: 'backers_down' }, 502, 'no-store'); }
  }
  if (u.searchParams.has('hist')) {
    try { return json(await histGet(), 200, 'public, max-age=120, s-maxage=240, stale-while-revalidate=3600'); }
    catch (e) { return json({ error: 'hist_down' }, 502, 'no-store'); }
  }
  if (u.searchParams.has('list')) {
    // The list takes ~5 s to build from the explorer. Serve the last good copy from Redis at once and rebuild it
    // in the background when it is older than 4 min; build in the request only when there is no copy younger than 2 days.
    const LIST_CC = 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400';
    const c = await listFromCache(), age = c ? Date.now() - c.t : Infinity;
    const rebuild = () => screenerList().then(listToCache).catch(() => {});
    if (c && age < 240000) return json({ ...c.v, cachedAt: c.t }, 200, LIST_CC);
    // an older copy (up to 2 days, e.g. after a quiet night) is still served at once; the page asks again in a few
    // seconds when cachedAt is old, and gets the copy rebuilt here in the background
    // keep the function alive for the background rebuild: ctx.waitUntil when given, else Vercel's request context
    // (what @vercel/functions' waitUntil uses); without either, fall through and build in the request as before
    const wu = ctx && typeof ctx.waitUntil === 'function' ? p => ctx.waitUntil(p) : (() => { try { const rc = globalThis[Symbol.for('@vercel/request-context')]; const w = rc && rc.get && rc.get(); return w && typeof w.waitUntil === 'function' ? p => w.waitUntil(p) : null; } catch (e) { return null; } })();
    if (c && age < 48 * 3600e3 && wu) { wu(rebuild()); return json({ ...c.v, cachedAt: c.t }, 200, 'public, max-age=10, s-maxage=20'); }
    try { const v = await screenerList(); await listToCache(v); return json(v, 200, LIST_CC); }
    catch (e) {
      if (c) return json(c.v, 200, 'public, max-age=60, s-maxage=60');
      return json({ error: 'sources_down', detail: String(e && e.message || e).slice(0, 200) }, 502, 'no-store');
    }
  }
  if (q && !/^0x[0-9a-f]{40}$/i.test(q)) {
    if (q.length < 2 || q.length > 40) return json({ error: 'bad_query' }, 400, 'no-store');
    try { return json({ results: await search(q) }); } catch (e) { return json({ error: 'search_down' }, 502, 'no-store'); }
  }
  const a = lc(u.searchParams.get('a') || q);
  if (!/^0x[0-9a-f]{40}$/.test(a)) return json({ error: 'bad_address' }, 400, 'no-store');

  const errors = [], err = (k, e) => errors.push(k + ': ' + String(e && e.message || e).slice(0, 140));
  const safe = async (k, p) => { try { return await p; } catch (e) { err(k, e); return null; } };

  // 1) everything that only needs the address, in parallel
  const [tk, info, contract, bytecode, own, slot, qnc, stats] = await Promise.all([
    safe('token', get(`${EXP}/token/${a}`)),
    safe('address', get(`${EXP}/address/${a}?includeTransactions=false`)),
    safe('contract', get(`${EXP}/contract/${a}`)),
    safe('code', code(a)),
    call(a, '0x8da5cb5b').catch(() => call(a, '0x893d20e8')).catch(() => null),   // no owner() = nobody owns it
    safe('proxy', rpc('quai_getStorageAt', [checksum(a), '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc', 'latest'])),
    get(`${QNC}/quai-explorer/trade-zone/token?address=${a}&view=summary`, 6000).catch(() => null),
    get(`${EXP}/stats/overview`, 5000).catch(() => null),
  ]);
  if (!bytecode || bytecode === '0x') {
    if (bytecode === '0x') return json({ error: 'not_contract', address: a }, 404, 'public, s-maxage=600');
    return json({ error: 'sources_down', errors }, 502, 'no-store');
  }
  const t = tk && tk.token;
  if (!t || !/ERC-?20/i.test(t.type || '')) return json({ error: 'not_erc20', address: a, type: t && t.type || null }, 404, 'public, s-maxage=600');

  const dec = Number(t.decimals ?? 18), supply = toBig(t.total_supply);
  const out = { address: a, updatedAt: new Date().toISOString(), errors,
    token: { name: t.name, symbol: t.symbol, decimals: dec, supply: units(t.total_supply, dec), holders: Number(t.holder_count) || 0,
      creator: lc(t.creator_address) || null, createdBlock: Number(t.created_at_block) || null,
      firstSeen: info && info.info && info.info.first_seen || null, verified: !!(contract && contract.contract && contract.contract.verified),
      icon: t.icon_url ? 'https://explorer.qu.ai' + t.icon_url : null },
    checks: [] };
  const add = (id, level, data = {}) => out.checks.push({ id, level, ...data });

  // 2) functions in the bytecode (follow a minimal-proxy clone to its implementation)
  let hex = bytecode, impl = cloneOf(bytecode);
  if (impl) hex = await safe('impl', code(impl)) || hex;
  const ids = selectors(hex), named = {};
  for (const id of ids) if (SIGS[id]) named[id] = SIGS[id];
  const unknown = ids.filter(id => !named[id]);
  if (unknown.length) {
    const j = await get(`${SIGDB}?function=${unknown.map(x => '0x' + x).join(',')}&filter=true`, 4000).catch(() => null);
    const f = j && j.result && j.result.function || {};
    for (const id of unknown) {
      const sig = (f['0x' + id] || [])[0]; if (!sig) continue;
      const name = sig.name.split('(')[0], hasArgs = !/\(\)$/.test(sig.name);
      if (/^(ERC20|Ownable|Invalid|Unauthorized)/.test(name)) continue;   // custom error ids, not functions
      const rule = RULES.find(([, re]) => re.test(name));
      named[id] = (rule && !isGetter(name) && (hasArgs || /^(pause|unpause|enableTrading|openTrading|launch|removeLimits|withdraw|renounceOwnership|disableTrading)/i.test(name)) ? rule[0] : 'S') + ':' + name;
    }
  }
  const tpl = TEMPLATES[impl ? 'clone:' + impl : fingerprint(hex)] || null;
  const fns = Object.values(named).map(s => ({ cat: s[0], name: s.slice(2) }));
  const byCat = c => [...new Set(fns.filter(x => x.cat === c).map(x => x.name))];
  out.template = tpl;
  out.functions = { total: ids.length, unknown: ids.filter(id => !named[id]).length, risky: fns.filter(x => !'SOX'.includes(x.cat)), clone: impl };

  // 3) control
  const ownerAddr = own && own.length >= 66 ? addrOf(word(own, 0)) : null;
  const hasRoles = ids.includes('2f2ff15d');   // grantRole: role-based access (minters, admins)
  const proxyImpl = slot && big(slot) !== 0n ? addrOf(slot) : null;
  const control = ownerAddr == null ? (hasRoles ? 'roles' : 'none') : BURN.has(ownerAddr) ? 'renounced' : 'owner';
  out.control = { status: control, owner: control === 'owner' ? ownerAddr : null, proxy: proxyImpl };
  const live = control === 'owner' || control === 'roles';   // someone can still press the buttons
  const RISK = { M: 'bad', K: 'bad', P: 'bad', B: 'bad', U: 'bad', F: 'warn', L: 'warn', T: 'warn', W: 'warn' };
  const powers = Object.keys(RISK).map(c => ({ c, names: byCat(c) })).filter(x => x.names.length);
  if (proxyImpl) add('proxy', live || control === 'none' ? 'bad' : 'warn', { impl: proxyImpl });
  if (!powers.length) add('powers', 'ok');
  else for (const p of powers) {
    // nobody owns the contract any more -> the button exists but nobody can press it (unless custom access rules)
    const level = live ? RISK[p.c] : control === 'renounced' ? 'ok' : 'warn';
    add('power_' + p.c, level, { names: p.names, control });
  }
  add('owner', control === 'owner' ? (powers.length ? 'warn' : 'info') : control === 'roles' ? 'warn' : 'ok', { owner: out.control.owner, status: control });

  // 4) holders: top 100 from the explorer; contracts among the top 12 are checked (pools, curve, vesting, staking)
  const hs = (tk.holders || []).map(h => ({ a: lc(h.address), raw: toBig(h.balance) }));
  const top = hs.slice(0, 12);
  const codes = await Promise.all(top.map(h => BURN.has(h.a) ? '0x' : code(h.a).catch(() => null)));
  const market = qnc && qnc.token && qnc.token.market || null;
  const marketAddr = market && lc(market.marketAddress);
  // a contract holder that answers token0()/token1() with our token is an AMM pair
  const pairs = [];
  await Promise.all(top.map(async (h, i) => {
    if (!codes[i] || codes[i] === '0x') return;
    const [t0, t1] = await Promise.all([call(h.a, '0x0dfe1681').catch(() => null), call(h.a, '0xd21220a7').catch(() => null)]);
    if (t0 && t1) { const x = addrOf(t0), y = addrOf(t1); if (x === a || y === a) pairs.push({ pair: h.a, quote: x === a ? y : x, tokenIs0: x === a }); }
  }));
  if (marketAddr && market.phase === 'amm' && !pairs.find(p => p.pair === marketAddr)) pairs.push({ pair: marketAddr, quote: lc(market.quoteAddress), tokenIs0: null });
  const kindOf = (h, i) => BURN.has(h.a) ? 'burn' : pairs.find(p => p.pair === h.a) || h.a === marketAddr ? 'pool' : h.a === out.token.creator ? 'creator'
    : EXCH[h.a] ? 'exchange' : h.a === a ? 'self' : codes[i] && codes[i] !== '0x' ? 'contract' : 'wallet';
  out.holders = top.map((h, i) => ({ a: h.a, pct: pct(h.raw, supply), kind: kindOf(h, i) }));
  const wallets = out.holders.filter(h => h.kind === 'wallet' || h.kind === 'creator');
  const top1 = wallets[0] ? wallets[0].pct : 0, top10 = wallets.slice(0, 10).reduce((s, h) => s + h.pct, 0);
  const burned = out.holders.filter(h => h.kind === 'burn').reduce((s, h) => s + h.pct, 0);
  // concentration alone is common for young memecoins: red only when extreme
  add('top1', top1 > 25 ? 'bad' : top1 > 10 ? 'warn' : 'ok', { pct: top1, a: wallets[0] && wallets[0].a });
  add('top10', top10 > 70 ? 'bad' : top10 > 40 ? 'warn' : 'ok', { pct: Math.round(top10 * 100) / 100 });
  const cr = hs.find(h => h.a === out.token.creator), crPct = cr ? pct(cr.raw, supply) : 0;
  if (out.token.creator) add('creator', crPct > 15 ? 'bad' : crPct > 5 ? 'warn' : 'ok', { pct: crPct, a: out.token.creator });
  if (burned > 0.01) add('burned', 'info', { pct: Math.round(burned * 100) / 100 });
  add('holders', out.token.holders < 30 ? 'warn' : 'ok', { n: out.token.holders });

  // 5) liquidity
  const quaiUsd = stats && Number(stats.quaiPrice) > 0 ? Number(stats.quaiPrice) : null;
  const WQUAI = '0x006c3e2aaae5db1bcd11a1a097ce572312eaddbb';
  out.liquidity = { phase: market ? market.phase : null, source: market ? market.source : null, usd: market && market.liquidityUsd != null ? Number(market.liquidityUsd) : null,
    priceUsd: qnc && qnc.token && qnc.token.price_usd != null ? Number(qnc.token.price_usd) : null, pools: [] };
  if (market && market.phase && market.phase !== 'amm') {
    add('liq_curve', 'ok', { usd: out.liquidity.usd });
  } else if (!pairs.length) {
    add('liq_none', 'warn');
  } else {
    for (const p of pairs.slice(0, 3)) {
      const [ts, b0, bd, res, lp] = await Promise.all([call(p.pair, '0x18160ddd').catch(() => null), call(p.pair, '0x70a08231' + pad(ZERO)).catch(() => null),
        call(p.pair, '0x70a08231' + pad('0x000000000000000000000000000000000000dead')).catch(() => null), call(p.pair, '0x0902f1ac').catch(() => null),
        get(`${EXP}/token/${p.pair}`, 5000).catch(() => null)]);
      const lpTotal = big(ts), lpBurn = big(b0) + big(bd);
      // who can pull the rest: the biggest LP holder (not burned) as % of the whole pool
      const lph = (lp && lp.holders || []).map(h => ({ a: lc(h.address), raw: toBig(h.balance) })).filter(h => !BURN.has(h.a));
      const topLp = lph[0] && lpTotal > 0n ? { a: lph[0].a, pct: pct(lph[0].raw, lpTotal), creator: lph[0].a === out.token.creator } : null;
      let quaiSide = null;
      if (res && p.quote === WQUAI) {
        const t0 = p.tokenIs0 != null ? p.tokenIs0 : lc(addrOf(await call(p.pair, '0x0dfe1681').catch(() => ZERO))) === a;
        quaiSide = units(big(word(res, t0 ? 1 : 0)).toString(), 18);
      }
      const usd = p.pair === marketAddr && out.liquidity.usd != null ? out.liquidity.usd : quaiSide != null && quaiUsd ? 2 * quaiSide * quaiUsd : null;
      out.liquidity.pools.push({ pair: p.pair, quote: p.quote, burnedPct: lpTotal > 0n ? pct(lpBurn, lpTotal) : null, quai: quaiSide, usd,
        topLp, providers: lph.length || null, creatorLp: lph.some(h => h.a === out.token.creator) });
    }
    const main = out.liquidity.pools.slice().sort((x, y) => (y.usd || 0) - (x.usd || 0))[0];
    const usd = main.usd;
    add('liq_size', usd == null ? 'info' : usd < 300 ? 'bad' : usd < 2000 ? 'warn' : 'ok', { usd, pair: main.pair });
    if (main.burnedPct != null) {
      // burned LP cannot be withdrawn; otherwise what matters is how much one wallet (worst: the creator) can pull at once
      const top = main.topLp ? main.topLp.pct : 0;
      const level = main.burnedPct >= 90 ? 'ok' : (main.creatorLp && top > 20) || top > 50 ? 'bad' : top > 20 ? 'warn' : 'ok';
      add('liq_lock', level, { pct: Math.round(main.burnedPct * 10) / 10, top: Math.round(top * 10) / 10, topA: main.topLp && main.topLp.a, creator: !!main.creatorLp, providers: main.providers, pair: main.pair });
    }
  }

  // 6) trading: real sells in the latest 50 transfers (honeypots let people buy but not sell)
  const poolSet = new Set([...pairs.map(p => p.pair), marketAddr].filter(Boolean));
  const trs = (tk.transfers || []).map(x => ({ f: lc(x.from_addr), t: lc(x.to_addr), ts: x.timestamp }));
  const buys = trs.filter(x => poolSet.has(x.f) && !poolSet.has(x.t)), sells = trs.filter(x => poolSet.has(x.t) && !poolSet.has(x.f) && !BURN.has(x.f));
  const sellers = new Set(sells.map(x => x.f)), buyers = new Set(buys.map(x => x.t));
  const since = trs.length ? trs[trs.length - 1].ts : null;
  out.trading = { buys: buys.length, sells: sells.length, buyers: buyers.size, sellers: sellers.size, since };
  if (poolSet.size) {
    if (sellers.size >= 2) add('sells', 'ok', { sellers: sellers.size, buyers: buyers.size, since });
    else if (buyers.size >= 5 && sellers.size === 0) add('sells', 'bad', { sellers: 0, buyers: buyers.size, since });
    else if (buyers.size >= 3 && sellers.size <= 1) add('sells', 'warn', { sellers: sellers.size, buyers: buyers.size, since });
    else add('sells', 'info', { sellers: sellers.size, buyers: buyers.size, since });
  }

  // 7) people: links between the biggest wallets and the creator, fresh wallets, what the creator did with the tokens
  const big10 = wallets.filter(h => h.kind === 'wallet').slice(0, 10);
  const people = [...new Set([...big10.map(h => h.a), out.token.creator].filter(Boolean))];
  const [infos, txs, tts] = await Promise.all([
    Promise.all(people.map(p => get(`${EXP}/address/${p}?includeTransactions=false`, 5000).then(j => j.info || null).catch(() => null))),
    Promise.all(people.map(p => get(`${EXP}/address/${p}/transactions?limit=100`, 6000).then(j => j.items || []).catch(() => null))),
    Promise.all(people.map(p => get(`${EXP}/address/${p}/token-transfers?limit=100`, 6000).then(j => (j.items || []).filter(x => lc(x.token_address) === a)).catch(() => null))),
  ]);
  const idx = new Map(people.map((p, i) => [p, i])), parent = people.map((_, i) => i);
  const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const links = [];
  const link = (x, y, kind) => { if (!idx.has(x) || !idx.has(y) || x === y) return; links.push({ x, y, kind }); parent[find(idx.get(x))] = find(idx.get(y)); };
  people.forEach((p, i) => {
    for (const tx of txs[i] || []) if (Number(tx.value) > 0) link(lc(tx.from_addr), lc(tx.to_addr), 'quai');
    for (const tr of tts[i] || []) link(lc(tr.from_addr), lc(tr.to_addr), 'token');
  });
  const pctOf = p => (out.holders.find(h => h.a === p) || {}).pct || (p === out.token.creator ? crPct : 0);
  const groups = {};
  people.forEach((p, i) => { const r = find(i); (groups[r] = groups[r] || []).push(p); });
  const clusters = Object.values(groups).filter(g => g.length > 1).map(g => ({ members: g, pct: Math.round(g.reduce((s, p) => s + pctOf(p), 0) * 100) / 100, creator: g.includes(out.token.creator) }))
    .sort((x, y) => y.pct - x.pct);
  const seenLinks = new Set();
  out.links = links.filter(l => { const k = [l.x, l.y].sort().join() + l.kind; if (seenLinks.has(k)) return false; seenLinks.add(k); return true; }).slice(0, 20);
  out.clusters = clusters;
  const cl = clusters[0];
  if (!people.length) { /* no wallets among the top holders */ }
  else if (!cl) add('links', 'ok', { n: people.length });
  // linked wallets act as one holder: the creator's group is the main worry
  else add('links', cl.creator ? (cl.pct > 20 ? 'bad' : cl.pct > 10 ? 'warn' : 'info') : cl.pct > 20 ? 'warn' : 'info',
    { pct: cl.pct, members: cl.members.length, creator: cl.creator, n: people.length, groups: clusters.length });
  // fresh wallets: appeared on Quai after the token was created
  const born = out.token.firstSeen ? Date.parse(out.token.firstSeen) : null;
  const fresh = born ? big10.filter(h => { const inf = infos[people.indexOf(h.a)]; return inf && inf.first_seen && Date.parse(inf.first_seen) >= born; }) : [];
  for (const h of out.holders) { const i = people.indexOf(h.a); if (i >= 0) { h.fresh = fresh.includes(h); h.linked = clusters.some(c => c.members.includes(h.a)); } }
  if (big10.length >= 3 && born) {
    const fpct = Math.round(fresh.reduce((s, h) => s + h.pct, 0) * 100) / 100;
    add('fresh', fresh.length >= big10.length / 2 && fpct > 20 ? 'warn' : 'ok', { n: fresh.length, of: big10.length, pct: fpct });
  }
  // creator: received at launch, sold into the pool, sent to other wallets (from its latest 100 transfers of this token)
  const ci = out.token.creator ? people.indexOf(out.token.creator) : -1;
  if (ci >= 0 && tts[ci]) {
    let got = 0, sold = 0, gave = 0;
    for (const tr of tts[ci]) {
      const v = units(tr.value, dec), f = lc(tr.from_addr), to = lc(tr.to_addr);
      if (to === out.token.creator) got += v;
      else if (f === out.token.creator) { if (poolSet.has(to)) sold += v; else if (!BURN.has(to)) gave += v; }
    }
    const sup = out.token.supply || 1, p = v => Math.round(v / sup * 10000) / 100;
    out.creatorActivity = { got: p(got), sold: p(sold), gave: p(gave), now: crPct };
    add('dev', p(gave) > 5 ? 'warn' : 'info', { got: p(got), sold: p(sold), gave: p(gave), now: Math.round(crPct * 100) / 100 });
  }

  // 8) code template: standard launchpad contract vs hand-made code
  add('template', tpl ? 'ok' : 'info', tpl ? { lp: tpl.lp, n: tpl.n, ex: tpl.ex } : {});

  // 9) age and source
  const ageDays = out.token.firstSeen ? (Date.now() - Date.parse(out.token.firstSeen)) / 864e5 : null;
  if (ageDays != null) add('age', ageDays < 1 ? 'warn' : 'ok', { days: Math.floor(ageDays) });
  add('source', out.token.verified ? 'ok' : 'info');

  // wrapped/bridged system tokens: a central issuer is by design, so the verdict is capped at yellow
  if (KNOWN[a]) { out.known = KNOWN[a]; for (const c of out.checks) if (c.level === 'bad' && /^power_|^owner$|^liq_lock$/.test(c.id)) c.level = 'warn'; }
  const n = l => out.checks.filter(c => c.level === l).length;
  out.verdict = n('bad') ? 'red' : n('warn') ? 'yellow' : 'green';
  out.counts = { bad: n('bad'), warn: n('warn'), ok: n('ok') };
  // 0-100 like other scanners: every risk costs 30, every warning 10
  out.score = Math.max(0, Math.min(100, 100 - 30 * n('bad') - 10 * n('warn')));
  return json(out);
}
