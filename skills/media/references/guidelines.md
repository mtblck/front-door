# README media guidelines

Rules for the hero image, the feature loops and the demo link, with the evidence in `research.md`.

## 1. What to make

- **One hero, always, near the top.** A still that shows what the project is: a full-width product shot for
  an app, real output for a CLI, an explainer frame for anything invisible. It goes under the tagline, inside
  the first 40 lines (13 of 49 sampled projects do this, including tldraw, Excalidraw, Hoppscotch and Supabase).
- **One loop per feature that has something to see,** under that feature's heading. Count the features, not
  a target: two good loops beat seven thin ones. Past seven, cut to the ones a first-time visitor needs.
- **A link to try it,** in the nav row under the tagline, only if the project hosts a demo, playground or the
  app itself (`homepage` in the manifest, the repo's website field, a deploy config). Never invent one.
- **Nothing for a library whose code sample already shows it.** A short sample with its output is the demo.
  Make an explainer only when the library's effect is hard to see in code.

## 1a. Judge what's there, don't count it

A README that already has images still gets a recommendation. Images existing is not the bar; each feature
having a picture that shows it is. In review and audit, list the features the README claims and, for each, the
picture that shows it working, then sort every gap into one of these:

- **Only a hero.** One picture says what the project is, not that each feature works. The projects that show
  their features do it with a picture per feature under its heading (bat, fzf, gum, lazygit, Rich, FastAPI in
  the sample, `research.md`). Recommend a loop for each feature that has something to see.
- **A picture that doesn't show its feature.** A logo or banner (the sample doesn't count those as showing the
  project), a screenshot of a different screen or an old UI, decoration, or motion that is only idle (a blink,
  a hover) under a feature that is about a change. Recommend replacing it with one that shows the claim.
- **A still where the feature is an action or a change.** Dragging, scanning, typing, a setting switched,
  input turned into output: a still shows the start or the end, a loop shows it happening (gum and lazygit
  show each command as a loop; the `readme` guidelines ask for before and after on anything that transforms
  input). Recommend animating it, captured or drawn, and keep the still as the hero if it is a good one.
- **A feature with no picture,** where the sections beside it have one. Show it the same way, or say why not.

Keep the rule on count: one loop per feature with something to see, not a target, and past seven, cut to what
a first-time visitor needs. A feature with nothing to see (a license, a size, zero dependencies) needs no
picture. `check-media.mjs` finds the first, fourth and part of the second and third (logos, all stills, a lone
hero); whether a picture shows its feature is for you to judge by opening it.

## 2. Pick the path for each feature

| The feature | Path | Tool |
| --- | --- | --- |
| Has a screen: web app, desktop app in a browser build, docs site, playground | Capture | `capture.mjs` |
| Runs in a terminal and its output is the point | Capture the real output into a scene, or a terminal recording | `render.mjs` with a terminal scene |
| Works out of sight: a plugin, checker, linter, library, API, CI step | Explainer | `render.mjs` |

A project can mix them. Front Door itself is all explainers; an app is mostly captures with an explainer for
something that happens on a server.

## 3. Rules for every loop

- **One feature, 3 to 8 seconds, under 10.** Show the action and the result, hold the result about a
  second, then loop.
- **Loops cleanly.** End where it started (fade back, or return the UI to its first state).
- **The first frame stands alone.** With reduced motion or autoplay off, GitHub shows the first frame and a
  play button. Put the caption and the subject on screen at 0 s.
- **Alt text says what happens:** "A README is scanned, three findings appear, they get fixed and the
  checker passes", not "demo". Four words at least.
- **Real words only.** Every command, output line, label and number on screen comes from the repo or a real
  run. Stand-in shapes (bars for text, a card for a page) are fine; invented results are not.
- **Size:** under 5 MB each (GitHub's limit is 10 MB). Render at 2x (1600 wide for a full-width loop) so it
  stays sharp; if it's too big, shorten it, crop tighter or drop colors before dropping resolution.
- **Keep the source next to it.** `<name>.html` (scene) or a `shots.json` naming it, in the same folder,
  so the loop can be rendered again when the feature changes. An outdated loop says "unmaintained".
- **Where:** `.github/readme/` with relative paths, so it renders on GitHub and stays out of the way.
  GIF is the default: it plays wherever the README is read, and a flat drawing came out five times smaller
  as GIF than as animated WebP (`research.md`). An MP4 (`--mp4`) is for the website, or for the person to upload as a GitHub attachment if
  they want video in the README.

## 4. Capture

- **Run it locally.** Start the project the way its README says and capture `localhost`. An outside URL works
  only where the environment's network allows it.
- **A shot list, not a screen recording.** `shots.json` names each shot, where it starts, the setup that
  isn't part of the story (sign in with test data, dismiss a banner), the steps that are, and what to crop to.
  The steps use selectors, so a re-run after a UI change still works.
- **Seed real-looking data** from the project's fixtures or seed script. Never a real person's data, and never
  real credentials.
- **Sign in with a test account.** Pages behind a login need a session: a Playwright storage state file
  (`"storageState"`), a cookie file (`"cookies"`), or `"login"` steps that run once before the shots and are
  never recorded. Passwords come from environment variables (`"env": "DEMO_PASSWORD"`), never from
  `shots.json`. Storage state and cookie files hold live sessions: keep them out of git (Playwright's
  authentication guide says the same).
- **Wait for the page, not the clock.** A fixed `wait` that is long enough on one machine catches a spinner
  on another. Wait on what the next frame needs: `until` a selector appears after a click, `gone` for a
  spinner, `idle` for the network, `waitForText` for a message. Mouse steps already wait for their element to
  be visible, the way Playwright's own actions do. Keep `wait` for pacing, so the eye can follow.
- **Show the keys.** A shortcut is invisible in a recording, so each `press` puts a badge with its keys at the
  bottom of the window (`"showKeys": false` turns it off). Write `Mod+K` for Ctrl on Windows and Linux and ⌘ on
  a Mac.
- **Blur what's private in every frame.** `"redact": ["email", "token"]` blurs emails, API keys, access
  tokens, JWTs and long hex ids in page text (also when it's split across inline tags or inside a web
  component), in inputs, placeholders and selects, and in SVG text; `"mask"` blurs whatever a plain CSS selector
  matches (avatars, account names, addresses). Playwright's `text=` and `:has-text()` and pseudo-elements don't
  work in `mask` and stop the run. A mask that can't blur what it matches, such as a `display: contents` element
  with nothing blurred around it, fails its shot. A frame that can't run scripts is blurred whole. The sign-in
  window gets every mask in the list, for its failure screenshot. Redaction can't know a name or a street, and it
  can't read images, canvases, CSS-generated text or closed shadow roots written in the HTML, so mask those, and
  still look at the frames before they go in a commit.
- **Read a shot list you didn't write before you record it.** `capture.mjs --check` prints the addresses it opens,
  the environment variables it types and any session file it signs in with. Variables are typed only into
  localhost and the origins you name with `--url` or `--allow-origin`: the frame that has the keyboard, and
  every frame around it, is checked before every character, so one on another site is refused. Pages have to be http or https, and every file a run
  writes stays in the list's repo.
- **Crop to the part that matters,** with a little padding. A full 1280-wide window shrunk to 880 is hard to
  read.
- **Light theme by default**; `"theme": "dark"` for a dark-first app. Make both (`"variants": ["light",
  "dark"]`) only when the app looks different enough in dark to matter, and put them in a `<picture>` with
  `prefers-color-scheme` so each visitor gets one (21 of 49 sampled READMEs ship light and dark images this
  way; `readme`'s `research.md`). A `phone` variant (393 by 852, mobile viewport) is for apps people use on a
  phone, and for the website; a README is mostly read at desktop width.
- **A failed shot says why.** `capture.mjs` keeps going, then lists each failure with the step, the reason
  and a screenshot of the page as it gave up (the target outlined in red if it's there) in
  `capture-report.md` next to `shots.json`. Read the screenshot before changing the selector. The report and
  the `.failed.png` files are scratch: don't commit them.

### Shot lists

```json
{
  "url": "http://localhost:5173",
  "viewport": { "width": 1280, "height": 800 },
  "scale": 2,
  "theme": "light",
  "login": [
    { "goto": "/login" },
    { "type": "input[name=email]", "text": "demo@example.com" },
    { "type": "input[name=password]", "env": "DEMO_PASSWORD" },
    { "click": "button[type=submit]", "until": "nav" }
  ],
  "redact": ["email", "token"],
  "variants": ["light", "dark"],
  "shots": [
    {
      "name": "add-item",
      "alt": "Typing a task and pressing Add puts it at the top of the list",
      "start": "/",
      "setup": [{ "click": "text=Accept cookies" }],
      "crop": "main",
      "steps": [
        { "type": "input[name=title]", "text": "Water the plants" },
        { "click": "button:has-text('Add')", "until": "li:has-text('Water the plants')", "wait": 400 }
      ],
      "hold": 1500
    }
  ]
}
```

**The list:** `url` (http or https); `viewport` (default 1280 by 800); `scale` (2); `fps` (25); `theme` (`light` or `dark`);
`width` (the widest the GIF gets, 1600); `timeout` (how long a step waits, in ms, default 10000);
`storageState` and `cookies` (paths next to `shots.json`); `login` (steps, run once in their own window);
`mask` and `redact`; `showKeys`; `variants`; `shots`. Keys that start with `$` or `_` are notes.

**A shot:** `name`; `alt`; `out` (a `.gif` in the same repo, default `<name>.gif` next to `shots.json`); `start` (a path); `setup`
(steps before recording); `steps`; `crop` (a selector or `{ "x", "y", "width", "height" }`, measured at
the end of the shot) and `pad` (16); `lead` (ms before the first step, 600) and `hold` (ms after the last,
1500); `width`; `mask` and `redact` (added to the list's); `variants` (replaces the list's); `theme` and
`viewport`.

**A step** has one action, and any step can add `wait` (ms after it), `until` (a selector to wait for after
it, or `"idle"`) and `timeout`:

| Action | Does |
| --- | --- |
| `goto` | Opens a path and waits for the network to settle |
| `click`, `hover` | Moves the drawn cursor to the element (waiting for it to be visible), then clicks or rests |
| `type` + `text` or `env` | Clicks the field and types, at `delay` ms a key (55) |
| `press` | A key or shortcut: `Enter`, `Escape`, `Mod+K`, `Shift+Tab` |
| `scroll` | Wheels by that many pixels where the mouse is |
| `scrollTo` | Scrolls smoothly until the element is in view, at `block` (`center`) |
| `drag` + `dx`, `dy` | Presses on the element and moves it over `steps` mouse moves (30) |
| `fill` + `value` or `env` | Sets an input's value without typing, such as a color picker |
| `select` + `value` or `label` | Picks an option in a `<select>` |
| `waitFor`, `gone` | Waits until the element is visible, or hidden |
| `waitForText`, `waitForUrl` | Waits for text on the page, or for the address to contain a string |
| `idle` (`true`) | Waits until no request has been open for half a second |
| `wait` alone | A pause |

**Variants:** `light`, `dark`, `phone` (393 by 852), `tablet` (820 by 1180) and `desktop`, joined with a hyphen
to combine (`phone-dark`), or `{ "name", "theme", "viewport", "scale", "isMobile" }`. Each variant writes
`<name>-<variant>.gif`. `--variant <name>` records one.

`capture.mjs --check` reads the list and reports every unknown key and bad value, without opening a browser;
the full run checks it the same way first.

## 5. Explainer scenes

- **Start from `templates/scene.html`.** One HTML file per feature, 800 by 450 CSS pixels, animated only with
  `@keyframes` or `element.animate()` so `render.mjs` can step it.
- **Draw the real thing, simplified.** A README is a white card with a dark title bar and grey text bars; a
  terminal is a dark panel with the real command typed in and its real output; a repo page is a header, a
  file list and an About box. Keep the shapes, drop the detail.
- **One beat at a time.** Each change gets its own delay, about 0.4 s apart, so the eye can follow it: the
  scan line passes, a finding pops up beside the line it found, the output line appears, the fix lands.
- **Give each loop its own layout.** Loops on one page that share a layout read as the same GIF at a
  glance, and visitors skip the rest. Pick a different composition for each feature, for example: one big
  document with notes in its margin; a page in two columns with an arrow between them; a grid of tiles
  filling in with a progress bar; a left-to-right pipeline; a full-width terminal; a before and after.
  Vary the background too (the paper color, white, the brand color, dark). Keep the caption, fonts and
  palette the same, so they still read as one set.
- **Brand, not decoration.** Colors and fonts from the brand kit or the site. The accent marks the one thing
  to look at in each beat; success uses the primary color.
- **A caption on top,** in the README's own words: what it does and, in the accent, the point. One line, and
  a shorter second line under it if needed.
- **Fonts next to the scene** in `fonts/` with their license, so it renders the same offline and in CI.

## 6. Check

Run `scripts/check-media.mjs <repo>` and fix every `error` and `warn`. Then look at it: open the GIF, or a
contact sheet of a few frames, and check the first frame, the result frame and the last frame. Read every
word on screen against the repo.
