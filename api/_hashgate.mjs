// Proof-of-work gate for qoge.fun on the Quai work facilitator (x402 v2, scheme "work").
// Not a Vercel function (file name starts with "_"). Stateless: the facilitator issues the
// challenge (POST /requirements) and checks + settles the proof (POST /settle). No API key.
// Browser side: assets/hashgate-fetch.js (HashGate 0.1.0 client, Apache-2.0) solves the challenge.
// Docs: https://x402.qu.ai/llms.txt
//
// gate(request, resourceUrl) returns:
//   { paid: true, headers }   -> serve the request, attach headers (payment-response)
//   Response (402)            -> send it as is
//   throws                    -> facilitator unavailable; the caller decides (ai.mjs lets the request through)

function b64decodeJson(b64) {
  const bin = atob(String(b64).trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}
function b64encodeJson(o) {
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function createWorkGate({
  payTo,
  amount = '256',
  profile = 'quai/scrypt-v1',
  facilitatorUrl = 'https://x402.qu.ai/v1/facilitator',
  description = 'QOGE AI question',
  fetchImpl = (...a) => fetch(...a),
} = {}) {
  if (!/^0x00[0-9a-fA-F]{38}$/.test(String(payTo || ''))) throw new Error('payTo must be a Cyprus-1 address');
  const base = facilitatorUrl.replace(/\/$/, '');
  const minAmount = Number(amount);
  const post = (path, body) => fetchImpl(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  return async function gate(request, resourceUrl) {
    // 1) a proof was sent: check that it pays OUR offer (address, price, profile, resource), then settle
    const sig = request.headers.get('payment-signature');
    if (sig) {
      let p = null;
      try { p = b64decodeJson(sig); } catch (e) { /* malformed -> new challenge */ }
      const a = p && p.accepted;
      const resUrl = p && p.resource && (p.resource.url || p.resource);
      const ours = a && a.scheme === 'work'
        && String(a.payTo || '').toLowerCase() === payTo.toLowerCase()
        && Number(a.amount) >= minAmount
        && a.extra && a.extra.profile === profile
        && (!resUrl || resUrl === resourceUrl);
      if (ours) {
        const r = await post('/settle', { x402Version: 2, paymentPayload: p, paymentRequirements: a });
        if (r.status >= 500) throw new Error('facilitator /settle ' + r.status);
        const j = await r.json().catch(() => ({}));
        if (j && j.success === true) {
          return { paid: true, headers: { 'payment-response': j.paymentResponseHeader || b64encodeJson(j) } };
        }
      }
    }
    // 2) no valid proof: get a fresh challenge and answer 402
    const r = await post('/requirements', { payTo, amount: String(amount), profile, resource: { url: resourceUrl, description, mimeType: 'text/plain' } });
    if (!r.ok) throw new Error('facilitator /requirements ' + r.status);
    const j = await r.json();
    if (!j || !j.paymentRequired) throw new Error('facilitator returned no paymentRequired');
    return new Response(JSON.stringify(j.paymentRequired), {
      status: 402,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'payment-required': j.paymentRequiredHeader || b64encodeJson(j.paymentRequired),
        'cache-control': 'private, no-store',
      },
    });
  };
}
