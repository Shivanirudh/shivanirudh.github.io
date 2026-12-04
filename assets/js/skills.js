/* Toolkit: hover, focus or tap a skill to see which projects on this page used it.
   Skills that share projects with the selected one are softly highlighted too,
   so the pills double as a little skill graph. Data comes from the data-skill /
   data-skills attributes in index.html. */
(function () {
  'use strict';

  var out = document.getElementById('skillmap-out');
  var items = Array.prototype.slice.call(document.querySelectorAll('.stack .pills li[data-skill]'));
  if (!out || !items.length) return;

  var projects = Array.prototype.slice.call(document.querySelectorAll('[data-skills]')).map(function (el) {
    var h = el.querySelector('h3, h4');
    return { id: el.id, title: h ? h.textContent.trim() : el.id, skills: el.getAttribute('data-skills').split(/\s+/) };
  });

  var buttons = {}, pinned = null;

  function render(key) {
    out.textContent = '';
    Object.keys(buttons).forEach(function (k) { buttons[k].classList.remove('is-on', 'is-related'); });

    var p = document.createElement('p');
    p.className = 'skillmap__head';
    if (!key) {
      p.textContent = 'Hover, focus or tap a skill to see where I’ve used it.';
      out.appendChild(p);
      return;
    }

    var label = buttons[key].getAttribute('data-label');
    var hits = projects.filter(function (pr) { return pr.skills.indexOf(key) > -1; });
    buttons[key].classList.add('is-on');

    var strong = document.createElement('strong');
    strong.textContent = label;
    p.appendChild(strong);
    p.appendChild(document.createTextNode(hits.length
      ? ' · used in ' + hits.length + (hits.length === 1 ? ' project' : ' projects')
      : ' · ' + (buttons[key].getAttribute('data-note') || 'not used in a project on this page, but I’m happy to talk about it')));
    out.appendChild(p);

    if (!hits.length) return;

    var ul = document.createElement('ul');
    ul.className = 'skillmap__list';
    var related = {};
    hits.forEach(function (pr) {
      pr.skills.forEach(function (s) { if (s !== key) related[s] = true; });
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + pr.id;
      a.textContent = pr.title;
      a.className = 'skillchip';
      a.addEventListener('click', function (e) {
        if (window.Site && Site.goToProject) { e.preventDefault(); Site.goToProject(pr.id); }
      });
      li.appendChild(a);
      ul.appendChild(li);
    });
    out.appendChild(ul);
    Object.keys(related).forEach(function (k) { if (buttons[k]) buttons[k].classList.add('is-related'); });
  }

  items.forEach(function (li) {
    var key = li.getAttribute('data-skill'), label = li.textContent.trim();
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill';
    b.textContent = label;
    b.setAttribute('data-label', label);
    if (li.getAttribute('data-note')) b.setAttribute('data-note', li.getAttribute('data-note'));
    b.setAttribute('aria-pressed', 'false');
    li.textContent = '';
    li.classList.add('has-btn');
    li.appendChild(b);
    buttons[key] = b;

    b.addEventListener('mouseenter', function () { render(key); });
    b.addEventListener('focus', function () { render(key); });
    b.addEventListener('mouseleave', function () { render(pinned); });
    b.addEventListener('blur', function () { render(pinned); });
    b.addEventListener('click', function () {
      pinned = pinned === key ? null : key;
      Object.keys(buttons).forEach(function (k) {
        buttons[k].setAttribute('aria-pressed', String(k === pinned));
        buttons[k].classList.toggle('is-pinned', k === pinned);
      });
      render(pinned || key);
      if (!pinned) render(null);
    });
  });

  render(null);

  /* Used by the command palette: jump to the Toolkit and pin a skill. */
  if (window.Site) {
    Site.selectSkill = function (key) {
      if (!buttons[key]) return;
      Site.goToSection('toolkit');
      pinned = null;
      buttons[key].click();
    };
    Site.skillKeys = function () {
      return Object.keys(buttons).map(function (k) { return { key: k, label: buttons[k].getAttribute('data-label') }; });
    };
  }
})();
