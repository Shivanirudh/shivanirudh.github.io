/* Hero background: a slowly drifting ridgeline field.
   Terraced tea-garden slopes and density plots look alike, so the same
   drawing does double duty. Pure canvas, no dependencies. Pauses when
   off-screen or when the tab is hidden, and draws one still frame for
   people who prefer reduced motion. */
(function () {
  'use strict';

  var canvas = document.getElementById('ridges');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var hero = canvas.parentElement;

  var reduceMq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(reduceMq && reduceMq.matches);

  var w = 0, h = 0, dpr = 1, rows = 24;
  var bg = '#F3F2EA', rgb = '30, 94, 60';
  var ptr = { x: 0.72, y: 0.7, tx: 0.72, ty: 0.7, active: 0 };
  var raf = 0, visible = true, last = 0;

  var copy = hero.querySelector('.hero__copy');
  var bgRgb = null;

  function readTheme() {
    var cs = getComputedStyle(document.documentElement);
    bg = cs.getPropertyValue('--bg').trim() || bg;
    rgb = cs.getPropertyValue('--ridge').trim() || rgb;
    var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(bg);
    bgRgb = m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
  }

  // Soften the terrain behind the text column so copy stays easy to read.
  function clearBehindText() {
    if (!copy || !bgRgb) return;
    var c = canvas.getBoundingClientRect(), t = copy.getBoundingClientRect();
    var cx = t.left - c.left + t.width / 2, cy = t.top - c.top + t.height / 2;
    var sx = t.width * 0.66, sy = t.height * 0.62;
    var col = 'rgba(' + bgRgb.join(',') + ',';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, col + '0.94)');
    g.addColorStop(0.62, col + '0.90)');
    g.addColorStop(1, col + '0)');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function resize() {
    var r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rows = w < 700 ? 14 : 24;
    draw(performance.now());
  }

  function height(x, r, t) {
    // r in 0..1 (back to front). Layered sines give a believable massif;
    // the low-frequency term is weighted so ridges read as hills, not waves.
    var n = Math.sin(x * 0.0036 + r * 4.2 + t * 0.00014) * 0.50
          + Math.sin(x * 0.0094 - r * 8.1 + t * 0.00023) * 0.32
          + Math.sin(x * 0.0230 + r * 12.7 - t * 0.00031) * 0.12;
    var m1 = Math.exp(-Math.pow((x / w - (0.76 + 0.04 * Math.sin(r * 3.0))) / 0.20, 2));
    var m2 = Math.exp(-Math.pow((x / w - (0.18 + 0.05 * Math.cos(r * 2.2))) / 0.15, 2));
    return n * 0.45 + m1 * 1.15 + m2 * 0.55;
  }

  function draw(now) {
    ctx.clearRect(0, 0, w, h);
    var narrow = w < 700;
    var y0 = narrow ? h - 235 : h * 0.46, y1 = narrow ? h - 6 : h * 0.98, step = 6;
    var px = ptr.x * w, py = ptr.y * h;
    var pts = Math.ceil(w / step) + 1;

    for (var i = 0; i < rows; i++) {
      var r = i / (rows - 1);
      var base = y0 + (y1 - y0) * Math.pow(r, 1.12);
      var amp = (narrow ? 8 : 14) + (narrow ? 46 : 78) * Math.pow(r, 1.15);
      var dy = base - py;
      var infl = Math.exp(-(dy * dy) / (2 * 80 * 80)) * ptr.active;

      var xs = new Float32Array(pts), ys = new Float32Array(pts);
      for (var k = 0; k < pts; k++) {
        var x = k * step;
        var y = base - height(x, r, now) * amp;
        var dx = x - px;
        y -= 30 * infl * Math.exp(-(dx * dx) / (2 * 120 * 120));
        xs[k] = x; ys[k] = y;
      }

      // occlude what is behind this ridge
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0]);
      for (var a = 1; a < pts; a++) ctx.lineTo(xs[a], ys[a]);
      ctx.lineTo(w, h + 2); ctx.lineTo(0, h + 2); ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.fillStyle = 'rgba(' + rgb + ',' + (0.01 + 0.05 * r).toFixed(3) + ')'; // nearer slopes sit a touch deeper
      ctx.fill();

      // the ridge line itself
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0]);
      for (var b = 1; b < pts; b++) ctx.lineTo(xs[b], ys[b]);
      ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.12 + 0.38 * Math.pow(r, 1.4)).toFixed(3) + ')';
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
    clearBehindText();
  }

  function tick(now) {
    raf = 0;
    if (!visible || document.hidden || reduce) return;
    if (now - last >= 32) { // ~30fps is plenty for slow drift
      last = now;
      ptr.x += (ptr.tx - ptr.x) * 0.06;
      ptr.y += (ptr.ty - ptr.y) * 0.06;
      draw(now);
    }
    raf = requestAnimationFrame(tick);
  }
  function start() { if (!raf && !reduce && visible && !document.hidden) raf = requestAnimationFrame(tick); }

  readTheme();
  resize();

  if (window.ResizeObserver) new ResizeObserver(resize).observe(hero); else window.addEventListener('resize', resize);
  new MutationObserver(function () { readTheme(); draw(performance.now()); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start();
    }, { threshold: 0 }).observe(hero);
  }
  document.addEventListener('visibilitychange', start);

  hero.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var r = canvas.getBoundingClientRect();
    ptr.tx = (e.clientX - r.left) / r.width;
    ptr.ty = (e.clientY - r.top) / r.height;
    ptr.active = 1;
  }, { passive: true });
  hero.addEventListener('pointerleave', function () { ptr.active = 0; }, { passive: true });

  if (reduceMq && reduceMq.addEventListener) {
    reduceMq.addEventListener('change', function (e) { reduce = e.matches; if (reduce) draw(performance.now()); else start(); });
  }
  start();
})();
