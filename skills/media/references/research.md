# What the sample showed about README media

Evidence behind `guidelines.md`. Read it when you need to justify a choice or point at an example.

## Sample

The same 49 READMEs as the `readme` skill's sample (its `references/research.md` lists them), re-read on
2026-12-06 from each repo's default branch. This pass looked only at images: every Markdown image and `<img>`,
`<source>` and `<video>` tag, sorted by hand into what they show. Logos, banners without the product in them,
sponsor logos, badges and contributor walls don't count as showing the project. Counts were made with a small
script and checked by hand; treat them as rough shape, not statistics.

## The numbers

| Pattern | Count (of 49) |
| --- | --- |
| Shows the project working in an image (screenshot, recording or rendered output) | 22 |
| Only a benchmark chart (esbuild, uv, Ruff, pnpm) | 4 |
| No image of the project at all | 23, all libraries, frameworks, runtimes or tools whose output is code |
| An image of the project in the first 40 lines | 13 |
| Animated (GIF or video) | 7, all terminal tools: gum, Bubble Tea, lazygit, zoxide, Starship, HTTPie, Rich |
| Three or more images of the project, one per feature | 6: bat, fzf, gum, lazygit, Rich, FastAPI |
| An animation for each of three or more features | 3: gum (GIFs, about 13), lazygit (16 videos), Rich (6 GIFs among 22 images) |
| A link to a live demo or playground | 5: Ruff (nav row), Zustand (line 21), Immich, Prettier, ripgrep; Excalidraw links its hosted app in the intro |
| Illustrated explainers (drawn, not captured) | 0 |

The animated count is lower than the 9 in the `readme` sample's table because this pass leaves out logos and
badges.

## What it means for the rules

- **Show the thing working, near the top.** The projects people can see (apps, terminal UIs, CLIs with
  colored output) show it, and 13 do it in the first screen: tldraw, Excalidraw, Hoppscotch and Supabase with
  a full-width product shot; gum, Bubble Tea and lazygit with a recording; ripgrep, bat, fzf and GitHub CLI
  with a screenshot of real output.
- **A loop per feature is a terminal-tool pattern, and it works.** gum shows each command beside the GIF of
  it running; lazygit shows each feature as a short captioned video; Rich shows each renderable beside its
  output. Each loop sits under the heading of the feature it shows, and each shows one thing.
- **Five to seven loops is not a norm.** Only 3 of 49 show three or more, and two of those show far more
  than seven. The count should follow the features that have something to see, not a target.
- **Captured loops differ by nature; drawn ones have to be made to.** gum's GIFs each show a different
  command's own UI and Rich's each show a different renderable, so no two look alike at a glance. Drawn
  explainers start from one template, so the same split layout repeats unless each scene gets its own.
  Front Door's first set of four loops did exactly that, and in review (2026-12-06) they read as one GIF
  shown four times.
- **Libraries mostly show nothing, and that leaves room.** 23 show no image of the project. A library's code
  sample is its demo, so an explainer is optional there; for a tool whose work is invisible (a plugin, a
  linter, a checker), a drawn explainer is the only way to show it, which is why `media` makes them. None of
  the 49 do this, so the explainer rules below rest on the capture rules and on GitHub's docs, not on a
  count.
- **A demo link is rare but strong where it exists.** Ruff puts its playground in the nav row; Zustand puts
  its demo in the second paragraph. Only projects that host one can do it, so the rule is: link it if it
  exists, never invent one.

## Two READMEs that had images and still needed loops (2026-12-06)

Front Door 0.6 recommended nothing for either of these, because each already had an image near the top. Matt
ran it on both and asked for recommendations whenever the images don't show the features.

- **Collated** (mtblck/collated, a browser app): one hero, a light and dark screenshot of the workspace, then
  14 bold-led features (arrange by dragging, straighten, live camera scan, fill and sign, redaction) with no
  picture. Most are actions, which is what the sample's loop-per-feature projects show.
- **Seedkin** (mtblck/seedkin, an avatar library): six animated SVG banners, one per style, that blink and
  hover in place. The claims in its intro (same seed gives the same avatar, it reads at any size), its options
  (look, frame, shape) and its Portraits section have no picture. The motion is idle, not the feature.

`check-media.mjs` now names the lone hero in Collated and the missing Portraits picture in Seedkin; telling
idle motion from a feature shown is left to the review.

## GitHub's own limits and behavior

- Uploaded images and GIFs can be up to 10 MB; uploaded videos up to 10 MB on a free plan and 100 MB on a
  paid one, as `.mp4`, `.mov` or `.webm`. GitHub recommends H.264 because "video codec compatibility is
  browser specific." ([Attaching files](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files),
  read 2026-12-06)
- Video plays in a README only as an uploaded attachment (lazygit's `<video src="https://github.com/user-attachments/…">`
  is the pattern). Uploading is done by hand in the GitHub web editor, so Claude can't do it from a session;
  a GIF committed to the repo is what Claude can ship.
- GitHub stops animated images from autoplaying for anyone whose system asks for reduced motion, and anyone can
  turn autoplay off in Accessibility settings; they then get play and pause buttons. So the first frame is
  what some visitors see, and alt text is what a screen reader reads.
  ([Changelog, 2022-05-19](https://github.blog/changelog/2022-05-18-option-to-prevent-animated-images-from-playing-automatically))

## Rendering, measured in Claude's cloud sandbox (2026-12-06)

- Playwright's Chromium and FFmpeg 6.1 are installed; gifski is not.
- Stepping a scene's animations frame by frame and screenshotting each frame: 150 frames (6 s at 25 fps,
  1600 by 900) in about 5 s.
- A flat 6 s explainer at 1600 by 900 came to 850 KB as a GIF with a per-clip palette and no dithering, and
  4.2 MB as a lossy animated WebP, so GIF is the default for drawn scenes.
- Chromium's screencast paints at 1x whatever the device scale factor, so `capture.mjs` takes scaled
  screenshots in a loop instead: about 20 frames a second for an 800 by 500 page at 2x.
- The sandbox's network policy blocks most outside sites (a live product site returned 403), so capture runs
  against the project started on localhost, or a host the environment allows.

## Capturing a running app (Playwright's docs, read 2026-12-06)

- **Wait on conditions.** Playwright "auto-waits for all the relevant checks to pass and only then performs
  the requested action": visible, stable and receiving events before a click or hover
  ([Auto-waiting](https://playwright.dev/docs/actionability)). `capture.mjs` moves a drawn cursor with
  `mouse.move` rather than `locator.click`, so it waits for visibility itself before each mouse step.
- **Network idle** is "no network connections for at least 500 ms", and Playwright only applies it to a page
  load ([Page](https://playwright.dev/docs/api/class-page), `waitUntil`). Requests a click starts later aren't
  covered, so `capture.mjs` counts requests in flight itself and uses the same 500 ms.
- **Saved sign-ins.** "The browser state file may contain sensitive cookies and headers that could be used to
  impersonate you or your test account. We strongly discourage checking them into private or public
  repositories." ([Authentication](https://playwright.dev/docs/auth))
- **Shortcuts.** Playwright's `ControlOrMeta` is Ctrl on Windows and Linux and Meta (⌘) on macOS
  ([Keyboard](https://playwright.dev/docs/api/class-keyboard)); `Mod` in a shot list maps to it.
- **Light and dark images.** 21 of the 49 READMEs sampled for the `readme` skill ship light and dark images
  through `<picture>` and `prefers-color-scheme` (`skills/readme/references/research.md`).

## Redaction, measured in Claude's cloud sandbox (2026-12-06)

- A `backdrop-filter: blur()` box drawn over private text came out unblurred in some frames of Chromium's
  `Page.captureScreenshot` (the text was readable under a grey tint), so `capture.mjs` doesn't use overlays.
- A CSS custom highlight (`::highlight()` with transparent text and a blurred `text-shadow`) over each match,
  and `filter: blur()` on masked elements, were blurred in every frame checked, in light and dark. The test
  app's API key in near-black text had no pixel darker than 194 of 255 once redacted, against 27 without (the test asserts over 100 and under 80).
- Measured again on 2026-12-27 on a page whose Content-Security-Policy allows only its own stylesheets: an
  injected `<style>` is blocked there, and a constructed stylesheet and a Web Animation aren't, so `mask.mjs` uses
  those. At 20 px type a 6 px blur or a 9 px shadow left an address readable, so the radius now follows the largest
  text in the element (0.9 em, or a 1 em shadow). On that page plain text, text split across tags, inputs,
  placeholders, selects, SVG text, open shadow roots, closed ones made by script, a sandboxed frame, selected text
  and text under the page's own highlight are all blurred (the test asserts no pixel darker than 170 of 255,
  against under 60 without).
- A highlight's colors lose to the page's `::selection` and to a page highlight of equal priority, so `mask.mjs`
  gives its own a high priority and blurs elements while anything is selected.
- `Page.captureScreenshot` can go unanswered when the page navigates to another site, so each call has a time
  limit and is asked again.
