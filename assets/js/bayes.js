/* A small interactive Bayesian update, in the spirit of my paper on
   uncertainty. A Gaussian belief about a hidden number is updated by each
   observation (Gaussian likelihood, known noise). Not the paper's method:
   just the intuition that uncertainty should shrink as evidence arrives. */
(function () {
  'use strict';

  var root = document.getElementById('bayes-demo');
  if (!root) return;

  var $ = function (s) { return root.querySelector(s); };
  var plot = $('#bayes-plot'), svg = $('#bayes-svg');
  var elN = $('#bd-n'), elMean = $('#bd-mean'), elRange = $('#bd-range'), msg = $('#bd-msg');
  var bAdd = $('#bd-add'), bAdd10 = $('#bd-add10'), bReveal = $('#bd-reveal'), bReset = $('#bd-reset');
  var slider = $('#bd-sigma'), sigmaOut = $('#bd-sigma-out');

  var NS = 'http://www.w3.org/2000/svg';
  var XMIN = -6, XMAX = 6, MU0 = 0, SD0 = 2.5;
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  var W = 640, H = 280, PAD = 18, TOP = 24, BOT = 78;
  var state = { pts: [], sigma: 1, truth: newTruth(), reveal: false, ghost: null };
  var disp = { m: MU0, s: SD0 }, target = { m: MU0, s: SD0 }, raf = 0;

  function newTruth() { return Math.round((Math.random() * 5 - 2.5) * 10) / 10; }
  function gauss() { // Box-Muller
    var u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function pdf(x, m, s) { var z = (x - m) / s; return Math.exp(-0.5 * z * z) / (s * Math.sqrt(2 * Math.PI)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }

  function posterior() {
    var t0 = 1 / (SD0 * SD0), s2 = state.sigma * state.sigma, n = state.pts.length;
    var sum = state.pts.reduce(function (a, b) { return a + b; }, 0);
    var t = t0 + n / s2;
    return { m: (t0 * MU0 + sum / s2) / t, s: 1 / Math.sqrt(t) };
  }

  function x2px(x) { return PAD + (x - XMIN) / (XMAX - XMIN) * (W - 2 * PAD); }
  function px2x(px) { return XMIN + (px - PAD) / (W - 2 * PAD) * (XMAX - XMIN); }

  function el(name, attrs, text) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }

  function curve(m, s, yOf) {
    var N = 160, d = '';
    for (var i = 0; i <= N; i++) {
      var x = XMIN + (XMAX - XMIN) * i / N;
      d += (i ? 'L' : 'M') + x2px(x).toFixed(1) + ',' + yOf(pdf(x, m, s)).toFixed(1);
    }
    return d;
  }

  function render() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    var base = H - BOT;
    var peak = Math.max(pdf(disp.m, disp.m, disp.s), pdf(MU0, MU0, SD0)) * 1.12;
    var yOf = function (d) { return base - d / peak * (base - TOP); };
    var step = W < 480 ? 4 : 2;

    for (var x = XMIN; x <= XMAX; x += step) {
      svg.appendChild(el('path', { 'class': 'a-grid', d: 'M' + x2px(x).toFixed(1) + ',' + TOP + ' V' + base }));
      svg.appendChild(el('text', { 'class': 'a-label', x: x2px(x).toFixed(1), y: base + 18, 'text-anchor': 'middle' }, String(x)));
    }
    svg.appendChild(el('path', { 'class': 'a-axis', d: 'M' + PAD + ',' + base + ' H' + (W - PAD) }));

    // prior (what the model believed before any evidence)
    svg.appendChild(el('path', { 'class': 'a-dash', fill: 'none', d: curve(MU0, SD0, yOf) }));

    // current belief
    var line = curve(disp.m, disp.s, yOf);
    svg.appendChild(el('path', { 'class': 'a-area', d: line + ' L' + x2px(XMAX).toFixed(1) + ',' + base + ' L' + x2px(XMIN).toFixed(1) + ',' + base + ' Z' }));
    svg.appendChild(el('path', { 'class': 'a-line', fill: 'none', d: line }));

    // 95% range bracket
    var lo = clamp(disp.m - 1.96 * disp.s, XMIN, XMAX), hi = clamp(disp.m + 1.96 * disp.s, XMIN, XMAX);
    var by = base + 38;
    svg.appendChild(el('path', { 'class': 'd-range', fill: 'none', d: 'M' + x2px(lo).toFixed(1) + ',' + (by - 6) + ' V' + by + ' H' + x2px(hi).toFixed(1) + ' V' + (by - 6) }));
    svg.appendChild(el('text', { 'class': 'a-label', x: ((x2px(lo) + x2px(hi)) / 2).toFixed(1), y: by + 16, 'text-anchor': 'middle' }, '95% range'));

    // observations (rug plot)
    state.pts.forEach(function (p) {
      var px = x2px(clamp(p, XMIN, XMAX)).toFixed(1);
      svg.appendChild(el('path', { 'class': 'd-rug', d: 'M' + px + ',' + base + ' v-16' }));
      svg.appendChild(el('circle', { 'class': 'd-pt', cx: px, cy: base, r: 4.5 }));
    });

    if (state.reveal) {
      var tx = x2px(state.truth).toFixed(1);
      svg.appendChild(el('path', { 'class': 'd-truth', d: 'M' + tx + ',' + (TOP - 4) + ' V' + base }));
      svg.appendChild(el('text', { 'class': 'a-label d-truth-label', x: tx, y: TOP - 8, 'text-anchor': 'middle' }, 'hidden value ' + f1(state.truth)));
    }
    if (state.ghost != null) {
      var gx = x2px(state.ghost).toFixed(1);
      svg.appendChild(el('path', { 'class': 'd-ghost', d: 'M' + gx + ',' + TOP + ' V' + base }));
    }
    if (!state.pts.length && !state.reveal) {
      // sits in the top padding, above the curve's peak, so it never crosses the line
      svg.appendChild(el('text', { 'class': 'a-label d-hint', x: W / 2, y: TOP - 8, 'text-anchor': 'middle' }, W < 480 ? 'Tap the plot to add data' : 'Click the plot to add an observation'));
    }
  }

  function readout() {
    var p = posterior(), n = state.pts.length;
    var lo = p.m - 1.96 * p.s, hi = p.m + 1.96 * p.s;
    elN.textContent = n;
    elMean.textContent = f2(p.m);
    elRange.textContent = f1(lo) + ' to ' + f1(hi);
    var text;
    if (!n) {
      text = 'No evidence yet, so the model admits it could be almost anywhere. That honesty is the point.';
    } else {
      text = n + (n === 1 ? ' observation' : ' observations') + '. Best guess ' + f2(p.m) + ', 95% range ' + f1(lo) + ' to ' + f1(hi) + ' (width ' + f1(hi - lo) + ').';
      if (n < 4 && !state.reveal) text += ' Still unsure, so add more.';
    }
    if (state.reveal) {
      var inside = state.truth >= lo && state.truth <= hi;
      text += ' The hidden value was ' + f1(state.truth) + (n ? ', ' + (inside ? 'inside' : 'outside') + ' that range.' : '.');
    }
    msg.textContent = text;
    svg.setAttribute('aria-label', 'Plot of the model’s belief about a hidden value. ' + text);
  }

  function step() {
    raf = 0;
    var dm = target.m - disp.m, ds = target.s - disp.s;
    disp.m += dm * 0.22; disp.s += ds * 0.22;
    if (Math.abs(dm) < 1e-3 && Math.abs(ds) < 1e-3) { disp.m = target.m; disp.s = target.s; render(); return; }
    render();
    raf = requestAnimationFrame(step);
  }

  function update() {
    target = posterior();
    if (reduce) { disp.m = target.m; disp.s = target.s; render(); }
    else if (!raf) raf = requestAnimationFrame(step);
    readout();
  }

  function addPoint(x) { state.pts.push(clamp(x, XMIN, XMAX)); update(); }
  function addRandom() { addPoint(state.truth + state.sigma * gauss()); }

  function layout() {
    W = Math.max(300, Math.round(plot.clientWidth));
    H = Math.round(clamp(W * 0.38, 240, 340));
    render();
  }

  function xFromEvent(e) {
    var r = svg.getBoundingClientRect();
    return px2x((e.clientX - r.left) * (W / r.width));
  }

  svg.addEventListener('click', function (e) { addPoint(xFromEvent(e)); });
  svg.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    state.ghost = clamp(xFromEvent(e), XMIN, XMAX);
    if (!raf) render();
  });
  svg.addEventListener('pointerleave', function () { state.ghost = null; if (!raf) render(); });

  bAdd.addEventListener('click', addRandom);
  bAdd10.addEventListener('click', function () { for (var i = 0; i < 10; i++) state.pts.push(clamp(state.truth + state.sigma * gauss(), XMIN, XMAX)); update(); });
  slider.addEventListener('input', function () {
    state.sigma = parseFloat(slider.value);
    sigmaOut.textContent = f1(state.sigma);
    update();
  });
  bReveal.addEventListener('click', function () {
    state.reveal = !state.reveal;
    bReveal.setAttribute('aria-pressed', String(state.reveal));
    bReveal.textContent = state.reveal ? 'Hide hidden value' : 'Reveal hidden value';
    readout(); render();
  });
  bReset.addEventListener('click', function () {
    state.pts = []; state.truth = newTruth(); state.reveal = false; state.ghost = null;
    bReveal.setAttribute('aria-pressed', 'false'); bReveal.textContent = 'Reveal hidden value';
    update();
  });

  if (window.ResizeObserver) new ResizeObserver(layout).observe(plot); else window.addEventListener('resize', layout);
  layout();
  readout();

  if (window.Site) Site._bayes = { state: state, posterior: posterior };
})();
