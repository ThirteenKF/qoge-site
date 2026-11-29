// Rug Radar background: a dim "rain" of hex digits, contract fragments and tickers; now and then a red RUG? falls by.
// Pure canvas, ~30 fps, pauses in hidden tabs, off for prefers-reduced-motion.
(function(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var c = document.createElement('canvas'); c.id = 'crtbg'; c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';
  document.body.insertBefore(c, document.body.firstChild);
  var x = c.getContext('2d'), W, H, dpr = Math.min(2, window.devicePixelRatio || 1), cols = [], STEP = 22;
  var G = '57,255,106', R = '255,77,79', HEX = '0123456789abcdef';
  var TICK = ['$QOGE', '$QUAI', '$POOP', '$BOSS', '$QAXE', '$SOON', 'RUG?', 'SAFU', 'mint()', 'pause()', '0x00', 'LP', 'DEV', '[OK]', '[WARN]'];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function size() {
    W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    STEP = W < 600 ? 26 : 22; cols = [];
    for (var i = 0, n = Math.ceil(W / STEP); i < n; i++) cols.push({ y: rnd(-H, H), s: rnd(30, 90) });
    x.fillStyle = '#020a04'; x.fillRect(0, 0, W, H);
  }
  size(); addEventListener('resize', size);
  var last = performance.now(), acc = 0;
  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt;
    if (!document.hidden && acc >= 1 / 30) {
      var d = acc; acc = 0;
      x.fillStyle = 'rgba(2,10,4,0.16)'; x.fillRect(0, 0, W, H);
      x.font = '14px "JetBrains Mono", ui-monospace, monospace';
      for (var i = 0; i < cols.length; i++) {
        var col = cols[i]; col.y += col.s * d;
        if (col.y > H + 200) { col.y = rnd(-300, 0); col.s = rnd(30, 90); }
        var word = Math.random() < 0.035, ch = word ? TICK[Math.floor(Math.random() * TICK.length)] : HEX[Math.floor(Math.random() * 16)];
        x.fillStyle = ch === 'RUG?' ? 'rgba(' + R + ',0.85)' : 'rgba(' + G + ',' + (word ? 0.7 : 0.38) + ')';
        x.fillText(ch, i * STEP, col.y);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
