# shivanirudh.github.io

Personal portfolio — a hand-built static site. Plain HTML, CSS and JavaScript:
no framework, no build step, no dependencies, no trackers.

```
index.html              all page content (edit text here)
404.html                custom "not found" page
Resume.pdf              downloadable résumé (replace the file, keep the name)
assets/css/style.css    all styling; colours/fonts are tokens at the top
assets/js/main.js       theme toggle, nav, filters, copy-email,
                        and the small shared `Site` helper the other scripts use
assets/js/ridges.js     animated ridgeline hero background
assets/js/skills.js     skill → project links (Toolkit)
assets/js/bayes.js      live Bayesian-uncertainty demo (Research)
assets/js/swaras.js     playable swaras + drone for the Raaga.ai card (Web Audio)
assets/js/palette.js    command palette (Ctrl/Cmd + K, or "/")
assets/fonts/           self-hosted Lora, DM Sans, Anonymous Pro (SIL OFL)
assets/img/             portrait, favicon, social-share image
```

## The interactive bits

All of it is plain JavaScript on top of normal HTML, so the page still reads fine
with scripts off. Controls that need JS are hidden until it runs.

- **Skill → project links** (`skills.js`). Each toolkit pill has `data-skill="key"`;
  each project has `data-skills="key key"` (space-separated). Hover, focus or tap a
  pill to list the projects that use it; click to pin. When you add a project, list
  its skills in `data-skills` and the map updates by itself. A pill with no project
  says so honestly.
- **Bayesian demo** (`bayes.js`). A Gaussian belief about a hidden number, updated
  with each observation (conjugate normal–normal update, known noise). Tunables sit
  at the top of the file: prior mean/spread (`MU0`, `SD0`), plot range (`XMIN`,
  `XMAX`), and the noise slider's range in `index.html` (`#bd-sigma`).
- **Playable swaras** (`swaras.js`). Seven buttons on the Raaga.ai card play the
  Shankarabharanam scale in just intonation; "Hear the scale" plays it up and down;
  "Drone" adds a tanpura-style Sa/Pa. Set the tonic with `SA_HZ`, the tempo with
  `STEP`. Audio only starts after a click or tap and stops when the tab is hidden.
- **Command palette** (`palette.js`). Ctrl/Cmd + K or "/" (or the search button in the
  nav). Items are collected from the page itself — nav links, every project card with
  an `id`, every skill pill — plus a short `actions` list near the bottom of
  `palette.js`. Add an action there and it shows up.

## Run it locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

(Serve it over HTTP rather than opening the file directly, so fonts load.)

## Editing content

Everything lives in `index.html`, one `<section>` per part of the page:

| Section        | id            | What to edit                                           |
| -------------- | ------------- | ------------------------------------------------------ |
| Hero           | `#top`        | headline, intro, the three "facts" under the buttons   |
| About          | `#about`      | paragraphs + the four focus areas                      |
| Experience     | `#experience` | one `<li class="tl">` per role / degree (newest first) |
| Work           | `#work`       | `<article class="feature">` (big) and `<li class="card">` (small) |
| Research       | `#research`   | publications, certifications, coursework               |
| Toolkit        | `#toolkit`    | skill pills (`data-skill`), grouped by theme           |
| Contact        | `#contact`    | email, social links                                    |

- **Add a small project:** copy a `<li class="card reveal" id="…" data-skills="python"
  data-cat="ml">…</li>`. `data-cat` is `ml` or `web` and drives the filter buttons;
  `id` makes it reachable from the palette and the skill map; `data-skills` links it
  to the toolkit.
- **Add a skill pill:** add `<li data-skill="key">Label</li>` to a group in `#toolkit`.
  For a skill that is used at work but not in any project on the page, add
  `data-note="…"` and that sentence is shown instead of a project list.
- **Re-theme:** change the colour variables in `:root` / `[data-theme="dark"]`
  at the top of `assets/css/style.css`.
- **Keep the timeline current:** each role/degree is one `<li class="tl">` in `#experience`, newest first.

## Deploying on GitHub Pages

**Option A — serve from `master` (simplest, recommended)**

```bash
git clone https://github.com/Shivanirudh/shivanirudh.github.io.git
cd shivanirudh.github.io
git checkout -b react-legacy && git push -u origin react-legacy   # backup of the old React app
git checkout master
git rm -rf .                                                      # clear the old React project
# copy the contents of this folder in (include the hidden .nojekyll and .gitignore)
git add -A
git commit -m "Redesign portfolio as a static site"
git push
```

Then on GitHub: **Settings → Pages → Build and deployment → Source: "Deploy from a
branch" → Branch: `master`, folder `/ (root)` → Save.** (The old `gh-pages` branch
can be deleted afterwards.)

**Option B — keep serving from the `gh-pages` branch**

Do the same steps, but on the `gh-pages` branch (`git checkout gh-pages`).
Nothing in Settings needs to change.

Either way, the site updates a minute or two after you push.

## Notes

- Everything is deployed as-is: GitHub Pages republishes on every push to the
  served branch. No Actions workflow or build is needed.
- Old links such as `/#/projects` or `/#/about` still work: a tiny script maps
  them to the matching section on the new page.
- The page respects the visitor's light/dark preference, remembers an explicit
  choice, and honours "reduce motion".
- Fonts are licensed under the SIL Open Font License (see
  `assets/fonts/LICENSES.txt`).
