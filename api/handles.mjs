// @Pay API is not live yet. The draft is in tools/pay-draft/ (handles.mjs, _handles.mjs, gift-index.html, discord.mjs).
// Edge runtime on purpose: Vercel Hobby allows at most 12 Node functions per deployment, edge ones are not counted.
export const config = { runtime: 'edge' };
export default function handler() {
  return new Response(JSON.stringify({ error: 'not available yet' }), { status: 404, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
