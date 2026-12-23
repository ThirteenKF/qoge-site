# Quai Gift draft (not live)
/gift/ keeps only the QR gift (same logic as the old Gift: create, fund with Pelagus/Blip/any wallet,
claim by #k=..., My gifts, take back, thank-you note), restyled light and clean: no characters, no snow,
no themes, no QOGE branding, no $QOGE option for new gifts (old $QOGE gifts can still be claimed). EN/RU.
Pay-by-@handle was dropped on 2026-12-23 (works only on our site, Pelagus has no names).

To go live:
1. gift-index.html -> gift/index.html; og.jpg -> gift/og.jpg (link preview 1200x630, QR points to qoge.fun/gift);
   qr-index.html -> gift/qr/index.html (redirects to /gift/ keeping #k=, so every printed QR keeps working).
2. publish.bat.
Not needed any more (safe to delete by hand): api/handles.mjs (a 404 stub), api/_handles.mjs, gift/qr/ copy,
and in this folder handles.mjs, _handles.mjs, discord.mjs, gshare.js. The @noble/curves line in package.json is harmless.
