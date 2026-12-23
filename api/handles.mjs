// @Pay API is not live yet. The draft is in tools/pay-draft/ (handles.mjs, _handles.mjs, gift-index.html, discord.mjs).
export default function handler(req, res) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).json({ error: 'not available yet' }); }
