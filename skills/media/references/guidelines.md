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
- **Crop to the part that matters,** with a little padding. A full 1280-wide window shrunk to 880 is hard to
  read.
- **Light theme by default** (`"theme": "dark"` per shot list for a dark-first app). Don't make both: a GIF
  can't switch with the visitor's theme unless it's in a `<picture>`, and two loops per feature doubles the
  weight.

### Shot lists

```json
{
  "url": "http://localhost:5173",
  "viewport": { "width": 1280, "height": 800 },
  "scale": 2,
  "theme": "light",
  "shots": [
    {
      "name": "add-item",
      "alt": "Typing a task and pressing Add puts it at the top of the list",
      "start": "/",
      "setup": [{ "click": "text=Accept cookies" }],
      "crop": "main",
      "steps": [
        { "type": "input[name=title]", "text": "Water the plants" },
        { "click": "button:has-text('Add')", "wait": 600 }
      ],
      "hold": 1500
    }
  ]
}
```

Steps: `goto`, `click`, `hover`, `type` (with `text`, typed at `delay` ms a key), `press` (a key),
`scroll` (pixels), `drag` (a selector, moved by `dx` and `dy` pixels over `steps` mouse moves, default 30),
`fill` (a selector and its `value`, set without typing, for a color picker or another input with no keyboard
path), `waitFor` (a selector), each with an optional `wait` after. `crop` is a selector or
`{ "x", "y", "width", "height" }`, measured at the end of the shot; `pad` defaults to 16. A shot that fails
leaves `<name>.failed.png` showing where it stopped.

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
