# Changelog

What changed in Front Door, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/). The version is `version` in
[`.claude-plugin/plugin.json`](.claude-plugin/plugin.json); installed copies only update when it changes.

A pull request that changes the plugin adds its lines under **Unreleased**. A release moves them under the new
version with the date and bumps `plugin.json` to match.

## [Unreleased]

## [0.8.0] - 2026-12-27

### Added

- `capture.mjs --check` prints the addresses a shot list opens, the environment variables it types and where they
  may go, and the session files it uses. (#22)

### Changed

- `capture.mjs` types environment variables only into localhost and the origins you name on the command line. To
  sign in to a deployed site, pass its address with `--url` or `--allow-origin`. The frame that has the keyboard, and
  every frame around it, is checked before every character. (#22)
- Shot lists take http and https addresses only, and `out` has to be a `.gif` in the same repo as the list.
  `--check` also reports values of the wrong type for `width`, `pad`, `lead`, `hold`, `start`, `out` and `alt`.
  (#22)
- `readme audit` exits 2 with the reason, and gives no grade, when the README checker fails. If the media checker
  fails, the Visuals block says so. (#22)

### Fixed

- `mask` and `redact` in `capture.mjs` work on pages with a strict Content-Security-Policy, inside web components,
  frames and dialogs, and on SVG text, placeholders, selects, selected text and text split across tags. The blur
  grows with the largest text in the element, so headings are unreadable too, and a masked element keeps its own
  transitions. (#22)
- A `mask` selector the browser rejects stops the run instead of turning off the other masks, a mask that can't
  blur what it matches fails its shot, and one that matches nothing is named in the output. (#22)
- A shot whose page navigates while it records no longer hangs or stops the whole run. (#22)
- `login.failed.png` is masked like the recordings. (#22)
- A stray `%` in a README link (`docs/100%.md`) no longer crashes the checkers, which made `readme audit` give a
  higher grade. (#22)
- `check-media.mjs` reports an image it can't read instead of crashing, and names one outside the repo
  instead of opening it. (#22)

## [0.7.0] - 2026-12-06

### Changed

- README visuals are judged, not counted: `check-media.mjs`, `readme` review and audit, and `media` review
  now recommend loops even when the README already has images. A lone hero gets a loop recommended for each
  listed feature, a set of stills with nothing moving gets "animate the ones that are actions", a feature
  section with no picture beside siblings that have one is named, and a README whose only images are logos
  is told nothing shows the project. Its text output lists every picture with its section and kind, and the
  features the README claims. (#20)
- `readme audit` prints a **Visuals** block from the media checker. It isn't scored, so grades don't change.
  (#20)

### Fixed

- `check-media.mjs` reads SVGs: one with CSS keyframes or SMIL animation counts as moving, and the loop
  length, loop flag, resolution and source rules no longer apply to it. Light and dark images in one
  `<picture>` count as one picture. (#20)

## [0.6.0] - 2026-12-06

### Added

- `capture.mjs` shot lists take `drag` (press on an element and move it by `dx`/`dy`: sliders, split handles,
  canvases) and `fill` (set an input's value without typing, such as a color picker, scrolling it into view
  first). (#17)
- `capture.mjs` waits on conditions instead of timers: mouse steps wait for their element to be visible, any
  step can wait `until` a selector appears or the network is idle, and new `gone`, `waitForText`,
  `waitForUrl` and `idle` steps wait for a spinner to go, a message, an address or a quiet network. Before the
  first frame it waits for web fonts and the network. (#18)
- New steps: `scrollTo` (smooth scroll until an element is in view) and `select` (pick an option). `press`
  takes shortcuts such as `Mod+K` (Ctrl, or ⌘ on a Mac) and shows the keys in a badge on screen. (#18)
- Signed-in captures: a saved Playwright `storageState`, a `cookies` file, or `login` steps that run once
  before the shots and aren't recorded. Passwords come from environment variables (`"env"`), not the shot
  list. (#18)
- `redact: ["email", "token"]` blurs emails, API keys, access tokens, JWTs and long hex ids in every frame,
  in text and inputs; `mask` blurs whatever a CSS selector matches. (#18)
- `variants` records each shot in several looks in one run: `light`, `dark`, `phone`, `tablet`, combinations
  such as `phone-dark`, or your own theme and window size. Each writes `<name>-<variant>.gif`. (#18)
- A failure report: after the run, `capture-report.md` lists each failed shot with the step, the reason (such
  as "no element matches") and a screenshot of the page as it gave up, the target outlined in red. (#18)
- `capture.mjs --check` checks a shot list for unknown keys and bad values without opening a browser, and
  every run checks it first. `check-media.mjs` warns about failed-capture leftovers in `.github/readme/`. (#18)

### Fixed

- `check-media.mjs` counts a shot list as the source of a variant GIF (`report-dark.gif` from the shot
  `report`). (#18)

- `capture.mjs` draws its cursor from pointer events, so it follows drags in apps that call `preventDefault`
  on `pointerdown` instead of freezing where the drag began. (#17)
- A failed shot no longer crashes the whole run: the recorder stops before the page closes, and the other
  shots still render. (#17)
- `audit-readme.mjs` no longer reports a license mismatch, or patches it to the wrong license, when a License
  paragraph names the licenses of packages the project avoids or depends on across a wrapped line ("Potrace
  (GPL) and the `@imgly` packages (AGPL) are deliberately not used"). (#16)
- `check-community-files.mjs` checks a CONTRIBUTING command run in a workspace (`npm run check -w packages/x`,
  `--prefix`, `-C`) against that package's scripts, and reads a command wrapped across two lines whole,
  instead of warning that the root package.json lacks the script. (#16)

## [0.5.0] - 2026-12-06

### Added

- `readme` skill `audit` mode: grades an existing README A to F in five parts (first screen, length against the
  sample's bands, sections and their order, whether it matches the code, writing and proof) and checks it against
  the whole repo as it is now, not only recent commits: the install name, registry and CI badges, stated Node,
  Python, Rust and Go versions, the license, paths, the project's environment variables, CLI flags and
  `/plugin:skill` commands. Claude checks each finding, reads for what a script can't see and hands you the fixes
  as one patch, with the grade before and after (#14).
- `audit-readme.mjs`: the zero-dependency script behind it. `--patch` prints a unified diff of the fixes the repo
  settles on its own (a package name, a version, a license id, a badge path, a moved file) (#14).

### Fixed

- `check-readme.mjs` no longer reports links inside inline code (`` `fn[opts](input)` ``) as broken, links and
  images that climb above the repo (`../../releases`, `../assets/x.png` on an assets branch) as missing files, or
  the module in `node -r ts-node/register` as a missing script (#14).
- `media` skill: `capture.mjs` now records what is on screen after a `scroll` step. It used to keep capturing the
  top of the page, so a loop that scrolled the window showed the page standing still (#13).

## [0.4.0] - 2026-12-06

### Added

- `media` skill: makes a README's hero image, one short looping GIF per feature and the link to try it. Features
  with a screen are recorded from the running app with `capture.mjs` (a shot list of clicks and typing, a drawn
  cursor, cropped and rendered at 2x); features with nothing to film are drawn as animated HTML explainer scenes
  in the project's brand and rendered frame by frame with `render.mjs`. Needs Playwright's Chromium and FFmpeg
  (#10).
- `check-media.mjs`: a zero-dependency checker for GIFs over 5 MB or GitHub's 10 MB cap, loops over 10 s or that
  play once, images without alt text, loops with no scene or shot list to re-render them from, no image in the
  first 40 lines and an unlinked `homepage` (#10).
- Front Door's own README now has a hero image and a loop for each skill, made with `media`, each with its own
  layout so they don't read as one GIF repeated (#10).
- A post-commit hook: after Claude runs `git commit`, Front Door checks whether the commit changed something the
  README describes (package name, `bin`, scripts, engines, license, Makefile targets, `.env.example`, new
  environment variables or CLI flags in code, deleted or renamed paths the README names, new skills) without
  changing the README, and tells Claude which files and sections. It stays quiet otherwise. Set
  `FRONT_DOOR_README_HOOK=0` to turn it off (#9).
- `readme` skill `sync [since-ref]` mode: reviews code committed since the README last changed, reads the diff
  against the README and edits only the lines that are now wrong, or says none are (#9).
- `check-readme-drift.mjs`: the zero-dependency checker behind both, usable on its own (#9).

### Changed

- `readme` offers the `media` skill when the first screen has no image, instead of describing what to capture
  (#10).

## [0.3.1] - 2026-12-06

### Fixed

- `community-files` now flags Contributor Covenant 3.0's `[NOTE: …]` placeholders, not just 2.x's
  `[INSERT CONTACT METHOD]`, and fetches the 3.0 text from its source with the license (CC BY-SA 4.0) and
  attribution kept (#6).

## [0.3.0] - 2026-12-06

### Added

- `community-files` skill: writes or reviews CONTRIBUTING, SECURITY, SUPPORT, issue forms, the issue chooser config
  and the PR template from the repo's own commands and contacts, with fill-in templates, and has the user build the
  code of conduct from Contributor Covenant 3.0 rather than writing one from memory (#4).
- `check-community-files.mjs`: a zero-dependency checker for duplicate copies, leftover placeholders, commands in
  CONTRIBUTING that don't exist, security policies with no private channel or that send reports to public issues, a
  code of conduct with no contact, malformed issue forms, templates and contact links, and AI agent workflows that
  issues or comments can start without an author check (#4).

### Changed

- `readme` and `repo-page` point to `community-files` for writing the files they find missing (#4).

## [0.2.0] - 2026-12-06

### Added

- `repo-page` skill: reviews, then on approval fixes, what surrounds the README: the About description, website,
  topics, social preview, latest release, community files (LICENSE, CONTRIBUTING, SECURITY, code of conduct,
  issue and PR templates) and the npm, PyPI or crates.io manifest fields, so they match the README tagline (#2).
- `check-repo-page.mjs`: a zero-dependency checker for the above. It reads the repo plus JSON saved from GitHub's
  API, and flags an empty or mismatched About, missing topics or website, no or stale releases, missing community
  files, issue templates GitHub won't count, and manifest descriptions, keywords and links that don't match (#2).
- Checker `command` rule: warns when a shell code block runs an `npm`/`pnpm`/`yarn`/`bun` script, a `make`
  target or a repo script that doesn't exist, following `cd` into subfolders (#1).

### Changed

- `readme` no longer points to skills from other plugins; it hands the About text, topics, releases and registry
  page to `repo-page` (#2).

## [0.1.0] - 2026-12-05

### Added

- `readme` skill: writes, rewrites or reviews a README in three modes (`review` reports only), gathering facts
  from the repo, filling the template in the order visitors read, running the checker and opening a draft PR.
- Guidelines and a checklist drawn from 49 widely used open-source READMEs and GitHub's own docs, with the
  research behind them.
- Fill-in README template with notes for libraries, CLIs, apps and monorepos.
- `check-readme.mjs`: a zero-dependency checker for placeholders, broken relative links, images and anchors,
  alt text, badge count and kind, first code block position, oversize media, dark-mode logos, the 500 KiB limit,
  unproven adjectives and community files.

[Unreleased]: https://github.com/mtblck/front-door/compare/v0.8.0...HEAD
[0.8.0]: https://github.com/mtblck/front-door/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/mtblck/front-door/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/mtblck/front-door/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/mtblck/front-door/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/mtblck/front-door/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/mtblck/front-door/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/mtblck/front-door/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/mtblck/front-door/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/mtblck/front-door/releases/tag/v0.1.0
