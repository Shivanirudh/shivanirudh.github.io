/* Site behaviour. Everything here is progressive enhancement: the page is
   fully readable and navigable without JavaScript. */
(function () {
  'use strict';

  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Small shared API used by the feature scripts ---------- */
  var Site = window.Site = window.Site || {};
  Site.reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  var toastEl = $('#toast'), toastTimer;
  Site.toast = function (msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2400);
  };

  Site.copyText = function (text) {
    return new Promise(function (resolve, reject) {
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        ok ? resolve() : reject();
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(resolve, fallback);
      else fallback();
    });
  };

  Site.goToSection = function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: Site.reduceMotion ? 'auto' : 'smooth', block: 'start' });
    try { history.replaceState(null, '', '#' + id); } catch (e) {}
  };

  /* Scroll to a project card and flash it. Clears the filter first if the card is hidden. */
  Site.goToProject = function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    if (el.hidden) { var all = $('.filter[data-filter="all"]'); if (all) all.click(); }
    el.classList.add('is-in', 'is-flash');
    el.scrollIntoView({ behavior: Site.reduceMotion ? 'auto' : 'smooth', block: 'center' });
    setTimeout(function () { el.classList.remove('is-flash'); }, 2400);
  };

  Site.toggleTheme = function () { var b = $('#theme-toggle'); if (b) b.click(); };

  /* ---------- Footer year ---------- */
  var year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Old hash-router URLs (/#/about, /#/projects, …) ---------- */
  (function legacyHashes() {
    var map = { '/': '#top', '/about': '#about', '/projects': '#work', '/cv': '#experience', '/contact': '#contact' };
    if (location.hash.indexOf('#/') !== 0) return;
    var target = map[location.hash.slice(1)];
    if (!target) return;
    try { history.replaceState(null, '', location.pathname + location.search + target); } catch (e) {}
    var el = $(target);
    if (el) requestAnimationFrame(function () { el.scrollIntoView(); });
  })();

  /* ---------- Theme ---------- */
  var themeBtn = $('#theme-toggle');
  function currentTheme() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function syncThemeButton() {
    if (!themeBtn) return;
    var dark = currentTheme() === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  }
  syncThemeButton();
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      syncThemeButton();
    });
  }
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    var follow = function (e) {
      var stored = null;
      try { stored = localStorage.getItem('theme'); } catch (err) {}
      if (stored === 'light' || stored === 'dark') return; // an explicit choice wins
      root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
      syncThemeButton();
    };
    if (mq.addEventListener) mq.addEventListener('change', follow);
  }

  /* ---------- Header: scrolled state, mobile menu, scroll-spy ---------- */
  var nav = $('#nav');
  function onScroll() { if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 8); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var burger = $('#nav-toggle'), links = $('#nav-links');
  function setMenu(open) {
    if (!burger || !links) return;
    links.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  if (burger && links) {
    burger.addEventListener('click', function () { setMenu(burger.getAttribute('aria-expanded') !== 'true'); });
    $$('a', links).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setMenu(false); burger.focus(); } });
    document.addEventListener('click', function (e) {
      if (links.classList.contains('is-open') && !links.contains(e.target) && !burger.contains(e.target)) setMenu(false);
    });
    window.addEventListener('resize', function () { if (window.innerWidth > 920) setMenu(false); });
  }

  if ('IntersectionObserver' in window) {
    var navLinks = $$('.nav__links ul a');
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) {
          if (a.getAttribute('href') === '#' + en.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section[id]').forEach(function (s) { spy.observe(s); });
    var hero = $('#top');
    if (hero) new IntersectionObserver(function (e) {
      if (e[0].isIntersecting) navLinks.forEach(function (a) { a.removeAttribute('aria-current'); });
    }, { rootMargin: '-45% 0px -50% 0px' }).observe(hero);
  }

  /* ---------- Scroll reveal ---------- */
  var reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Project filter ---------- */
  var filters = $$('.filter'), cards = $$('#project-grid .card:not(.card--cta)');
  filters.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.getAttribute('data-filter');
      filters.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      cards.forEach(function (c) {
        c.classList.add('is-in'); // never leave a card faded out after it is re-shown
        c.hidden = !(f === 'all' || c.getAttribute('data-cat') === f);
      });
    });
  });

  /* ---------- Copy email ---------- */
  var copyBtn = $('#copy-email'), status = $('#copy-status');
  if (copyBtn) {
    var label = $('span', copyBtn), use = $('use', copyBtn), timer;
    var done = function () {
      label.textContent = 'Copied!';
      use.setAttribute('href', '#i-check');
      if (status) status.textContent = 'Email address copied to clipboard';
      clearTimeout(timer);
      timer = setTimeout(function () {
        label.textContent = 'Copy email';
        use.setAttribute('href', '#i-copy');
      }, 2200);
    };
    copyBtn.addEventListener('click', function () {
      var email = copyBtn.getAttribute('data-email');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(done, fallback);
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = email; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { if (document.execCommand('copy')) done(); } catch (e) {}
        document.body.removeChild(ta);
      }
    });
  }

  /* ---------- Easter egg: Pokémon or package? ---------- */
  var game = $('#game');
  if (game) {
    var POKEMON = ['Ditto', 'Sawk', 'Vulpix', 'Feebas', 'Onix', 'Ekans', 'Metapod'];
    var REAL = ['Python', 'ggplot', 'Shiny', 'Spark', 'Hadoop', 'Keras', 'Neo4j', 'Flask', 'D3', 'lodash', 'OpenCV', 'Unity', 'Jupyter', 'pandas'];
    var board = $('#game-board'), count = $('#game-count'), msg = $('#game-msg'), reset = $('#game-reset');
    var found = 0, wrong = 0;

    var cheers = ['Gotcha!', 'Correct.', 'Yep, that one is a Pokémon.', 'Nice eye.', 'Right again.', 'Almost there.'];

    function shuffle(a) {
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    }

    function build() {
      found = 0; wrong = 0;
      count.textContent = '0';
      msg.textContent = 'Tap a chip to make your guess.';
      board.innerHTML = '';
      var items = POKEMON.map(function (n) { return { n: n, p: true }; })
        .concat(REAL.map(function (n) { return { n: n, p: false }; }));
      shuffle(items).forEach(function (it) {
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'gchip'; b.textContent = it.n;
        b.setAttribute('data-p', it.p ? '1' : '0');
        li.appendChild(b); board.appendChild(li);
      });
    }

    board.addEventListener('click', function (e) {
      var b = e.target.closest('.gchip');
      if (!b || b.disabled) return;
      if (b.getAttribute('data-p') === '1') {
        b.classList.add('is-found'); b.disabled = true; found++;
        count.textContent = String(found);
        if (found === POKEMON.length) {
          $$('.gchip', board).forEach(function (c) { c.disabled = true; });
          msg.textContent = (wrong === 0 ? 'Flawless, all seven. ' : 'All seven, with ' + wrong + ' wrong ' + (wrong === 1 ? 'guess' : 'guesses') + '. ') +
            'You’re hired. (Or at least, you should email me.)';
        } else {
          msg.textContent = cheers[Math.min(found - 1, cheers.length - 1)] + ' ' + (POKEMON.length - found) + ' to go.';
        }
      } else {
        wrong++;
        b.classList.remove('is-wrong'); void b.offsetWidth; b.classList.add('is-wrong');
        msg.textContent = 'Nope. ' + b.textContent + ' is a real tool, not a Pokémon.';
      }
    });
    reset.addEventListener('click', build);

    build();
    game.hidden = false;
  }
})();
