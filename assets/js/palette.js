/* Command palette. Ctrl/Cmd+K (or "/") opens a searchable list of sections,
   projects, skills and actions. Built on <dialog> + the ARIA combobox/listbox
   pattern, so it is keyboard- and screen-reader-friendly. */
(function () {
  'use strict';

  var dlg = document.getElementById('palette');
  var input = document.getElementById('palette-input');
  var list = document.getElementById('palette-list');
  var empty = document.getElementById('palette-empty');
  var openBtn = document.getElementById('palette-open');
  if (!dlg || !input || !list || typeof dlg.showModal !== 'function') return;

  var Site = window.Site || {};
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var copyBtn = document.getElementById('copy-email');
  var EMAIL = copyBtn ? copyBtn.getAttribute('data-email') : '';

  var isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');
  ['palette-kbd', 'footer-kbd'].forEach(function (id) {
    var e = document.getElementById(id);
    if (e) e.textContent = isMac ? '⌘ K' : 'Ctrl K';
  });
  if (openBtn) openBtn.hidden = false;
  var tip = document.getElementById('footer-tip');
  if (tip) tip.hidden = false;

  var all = null, shown = [], active = 0;

  function ext(url) { return function () { window.open(url, '_blank', 'noopener,noreferrer'); }; }

  function build() {
    var items = [];

    $$('.nav__links ul a').forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      items.push({ group: 'Go to', tag: 'Section', label: a.textContent.trim(), kw: 'section jump page', run: function () { Site.goToSection(id); } });
    });
    items.push({ group: 'Go to', tag: 'Section', label: 'Top of page', kw: 'home hero start', run: function () { Site.goToSection('top'); } });

    $$('.feature[id], .card[id]').forEach(function (el) {
      var h = el.querySelector('h3, h4');
      var meta = $$('.meta span', el).map(function (s) { return s.textContent.trim(); }).join(' · ');
      items.push({ group: 'Projects', tag: 'Project', label: h ? h.textContent.trim() : el.id, hint: meta, kw: 'project work ' + el.id + ' ' + (el.getAttribute('data-skills') || ''), run: function () { Site.goToProject(el.id); } });
    });

    if (Site.skillKeys) {
      Site.skillKeys().forEach(function (s) {
        items.push({ group: 'Skills', tag: 'Skill', label: s.label, hint: 'See where I’ve used it', kw: 'skill tool tech stack', onlyQuery: true, run: function () { Site.selectSkill(s.key); } });
      });
    }

    var actions = [
      { label: 'Toggle light / dark theme', kw: 'dark mode light appearance colours', run: function () { Site.toggleTheme(); } },
      { label: 'Download résumé', kw: 'resume cv pdf', run: function () { var a = document.querySelector('.nav__resume'); if (a) a.click(); } },
      { label: 'Copy email address', hint: EMAIL, kw: 'contact mail clipboard', run: function () { Site.copyText(EMAIL).then(function () { Site.toast('Email address copied'); }, function () { Site.toast('Couldn’t copy. It’s ' + EMAIL); }); } },
      { label: 'Send an email', kw: 'contact mail hire', run: function () { window.location.href = 'mailto:' + EMAIL; } },
      { label: 'Try the Bayesian demo', kw: 'uncertainty posterior research interactive', run: function () { Site.goToSection('bayes-demo'); } },
      { label: 'Hear the Raaga.ai scale', hint: 'Shankarabharanam', kw: 'music audio sound carnatic swara play', run: function () { Site.goToProject('raaga'); if (Site.playScale) Site.playScale(); } },
      { label: 'Play “Pokémon or package?”', kw: 'game easter egg recruiter', run: function () { Site.goToSection('game'); } },
      { label: 'Open GitHub', hint: 'github.com/Shivanirudh', kw: 'code repositories', run: ext('https://github.com/Shivanirudh') },
      { label: 'Open LinkedIn', kw: 'profile network', run: ext('https://www.linkedin.com/in/shivanirudh-s-g/') },
      { label: 'Open X', kw: 'twitter', run: ext('https://x.com/shivanirudh4') }
    ];
    actions.forEach(function (a) { a.group = 'Actions'; a.tag = 'Action'; items.push(a); });
    return items;
  }

  function subseq(hay, needle) {
    var i = 0;
    for (var k = 0; k < hay.length && i < needle.length; k++) if (hay[k] === needle[i]) i++;
    return i === needle.length;
  }

  function score(it, q) {
    var label = it.label.toLowerCase();
    var hay = label + ' ' + (it.kw || '').toLowerCase() + ' ' + it.group.toLowerCase();
    var tokens = q.toLowerCase().split(/\s+/).filter(Boolean), s = 0;
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t], at = hay.indexOf(tok);
      if (at > -1) s += 100 - Math.min(at, 60) + (label.indexOf(tok) === 0 ? 40 : 0) + (label === tok ? 60 : 0);
      else if (subseq(hay, tok)) s += 15;
      else return 0;
    }
    return s;
  }

  function setActive(i) {
    var opts = $$('[role="option"]', list);
    if (!opts.length) { input.setAttribute('aria-activedescendant', ''); return; }
    active = (i + opts.length) % opts.length;
    opts.forEach(function (o, k) {
      var on = k === active;
      o.setAttribute('aria-selected', String(on));
      o.classList.toggle('is-active', on);
    });
    input.setAttribute('aria-activedescendant', opts[active].id);
    opts[active].scrollIntoView({ block: 'nearest' });
  }

  function render(q) {
    q = (q || '').trim();
    var res;
    if (!q) res = all.filter(function (i) { return !i.onlyQuery; });
    else {
      res = all.map(function (i) { return { i: i, s: score(i, q) }; })
        .filter(function (x) { return x.s > 0; })
        .sort(function (a, b) { return b.s - a.s; })
        .slice(0, 14).map(function (x) { return x.i; });
    }
    shown = res;
    list.textContent = '';
    var last = null;
    res.forEach(function (it, idx) {
      if (!q && it.group !== last) {
        var h = document.createElement('li');
        h.setAttribute('role', 'presentation');
        h.className = 'palette__group';
        h.textContent = it.group;
        list.appendChild(h);
        last = it.group;
      }
      var li = document.createElement('li');
      li.id = 'pal-opt-' + idx;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      li.className = 'palette__item';
      var tag = document.createElement('span'); tag.className = 'palette__tag'; tag.textContent = it.tag;
      var lab = document.createElement('span'); lab.className = 'palette__label'; lab.textContent = it.label;
      li.appendChild(tag); li.appendChild(lab);
      if (it.hint) { var hn = document.createElement('span'); hn.className = 'palette__hint'; hn.textContent = it.hint; li.appendChild(hn); }
      li.addEventListener('mousemove', function () { if (active !== idx) setActive(idx); });
      li.addEventListener('click', function () { run(idx); });
      list.appendChild(li);
    });
    empty.hidden = res.length > 0;
    setActive(0);
  }

  function run(i) {
    var it = shown[i];
    if (!it) return;
    dlg.close();          // close first (restores focus), then act, all inside the same user gesture
    it.run();
  }

  function open() {
    if (dlg.open) return;
    if (!all) all = build();
    dlg.showModal();
    input.value = '';
    render('');
    input.focus();
  }

  input.addEventListener('input', function () { render(input.value); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); run(active); }
  });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  if (openBtn) openBtn.addEventListener('click', open);

  function typing(t) { return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); }
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dlg.open) dlg.close(); else open();
    } else if (e.key === '/' && !dlg.open && !typing(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      open();
    }
  });

  Site.openPalette = open;
})();
