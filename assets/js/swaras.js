/* Raaga.ai card: press a swara to hear it, play the whole scale, or switch on a
   drone. Sound is synthesised with the Web Audio API (no audio files), only after
   a click or tap, and silenced when the tab is hidden.

   The scale is Shankarabharanam (Sa Ri2 Ga3 Ma1 Pa Dha2 Ni3), tuned in just
   intonation. Change SA_HZ to move the whole thing up or down. */
(function () {
  'use strict';

  var stage = document.getElementById('raaga-stage');
  if (!stage) return;
  var Site = window.Site = window.Site || {};

  var SA_HZ = 261.63;                                   // C4
  var RATIOS = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2];
  var NAMES = ['Sa', 'Ri', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni', 'Sa'];
  var SEQUENCE = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0];   // arohanam, then avarohanam
  var STEP = 0.46;                                      // seconds per note

  var btns = Array.prototype.slice.call(stage.querySelectorAll('.swara-btn'));
  var dots = Array.prototype.slice.call(stage.querySelectorAll('circle[data-swara]'));
  var hint = stage.querySelector('.art-hint');
  var playBtn = document.getElementById('play-scale');
  var droneBtn = document.getElementById('drone-toggle');
  if (btns.length !== 7 || dots.length !== 7) return;

  var ctx = null, master = null, wave = null, scaleBus = null, drone = null;
  var playing = false, timers = [], lit = 0;

  function ensureCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.8;
      var comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
      var imag = new Float32Array([0, 1, 0.5, 0.3, 0.18, 0.1, 0.06]);
      wave = ctx.createPeriodicWave(new Float32Array(imag.length), imag);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function tone(freq, when, dur, vol, dest) {
    var o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.setPeriodicWave(wave);
    o.frequency.value = freq;
    f.type = 'lowpass';
    f.frequency.value = Math.min(freq * 6, 4800);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(f); f.connect(g); g.connect(dest || master);
    o.start(when);
    o.stop(when + dur + 0.05);
  }

  function light(i, ms) {
    var d = dots[i % 7], b = btns[i % 7];
    d.classList.add('is-playing'); b.classList.add('is-playing');
    stage.classList.add('is-sounding'); lit++;
    setTimeout(function () {
      d.classList.remove('is-playing'); b.classList.remove('is-playing');
      if (--lit <= 0) { lit = 0; stage.classList.remove('is-sounding'); }
    }, ms);
  }

  function hideHint() { if (hint) hint.classList.add('is-hidden'); }

  function playSwara(i) {
    if (!ensureCtx()) return;
    hideHint();
    tone(SA_HZ * RATIOS[i], ctx.currentTime + 0.01, 1.6, 0.34);
    light(i, 480);
  }

  function setPlayBtn(on) {
    if (!playBtn) return;
    playBtn.querySelector('span').textContent = on ? 'Stop' : 'Hear the scale';
    playBtn.querySelector('use').setAttribute('href', on ? '#i-stop' : '#i-play');
    playBtn.setAttribute('aria-pressed', String(on));
  }

  function stopScale() {
    timers.forEach(clearTimeout);
    timers = [];
    if (scaleBus && ctx) {
      var bus = scaleBus; scaleBus = null;
      bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      setTimeout(function () { try { bus.disconnect(); } catch (e) {} }, 400);
    }
    playing = false;
    setPlayBtn(false);
  }

  function playScale() {
    if (playing) { stopScale(); return; }
    if (!ensureCtx()) return;
    hideHint();
    playing = true;
    setPlayBtn(true);
    scaleBus = ctx.createGain();
    scaleBus.connect(master);
    var t0 = ctx.currentTime + 0.08;
    SEQUENCE.forEach(function (idx, k) {
      var when = t0 + k * STEP;
      tone(SA_HZ * RATIOS[idx], when, STEP * 2.4, 0.3, scaleBus);
      timers.push(setTimeout(function () { light(idx, STEP * 850); }, Math.max(0, (when - ctx.currentTime) * 1000)));
    });
    timers.push(setTimeout(stopScale, (SEQUENCE.length * STEP + 0.5) * 1000));
  }

  function setDrone(on) {
    if (on && !drone) {
      if (!ensureCtx()) return;
      hideHint();
      var bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, ctx.currentTime);
      bus.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.9);
      bus.connect(master);
      var oscs = [];
      // tanpura-like: Pa (below), Sa, Sa (slightly detuned), low Sa
      [[SA_HZ * 0.75, 0.5, 0], [SA_HZ, 0.45, -4], [SA_HZ, 0.45, 4], [SA_HZ / 2, 0.6, 0]].forEach(function (p) {
        var o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
        o.type = 'triangle'; o.frequency.value = p[0]; o.detune.value = p[2];
        g.gain.value = p[1] * 0.5;
        lp.type = 'lowpass'; lp.frequency.value = 900;
        o.connect(lp); lp.connect(g); g.connect(bus);
        o.start(); oscs.push(o);
      });
      drone = { bus: bus, oscs: oscs };
    } else if (!on && drone) {
      var d = drone; drone = null;
      d.bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
      setTimeout(function () { d.oscs.forEach(function (o) { try { o.stop(); } catch (e) {} }); try { d.bus.disconnect(); } catch (e) {} }, 1000);
    }
    if (droneBtn) {
      droneBtn.setAttribute('aria-pressed', String(!!drone));
      droneBtn.querySelector('span').textContent = drone ? 'Drone: on' : 'Drone: off';
    }
  }

  btns.forEach(function (b, i) { b.addEventListener('click', function () { playSwara(i); }); });
  if (playBtn) playBtn.addEventListener('click', playScale);
  if (droneBtn) droneBtn.addEventListener('click', function () { setDrone(!drone); });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopScale(); setDrone(false); }
  });

  Site.playScale = function () { if (!playing) playScale(); };
  Site.audioState = function () { return ctx ? ctx.state : 'none'; };
  Site.swaraNames = NAMES;
})();
