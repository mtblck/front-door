# README guidelines

How to write a README that makes a stranger trust a project in the first
screen. Each rule comes from what widely used projects do (`research.md`) or
from GitHub's and the package registries' own documentation (linked at the
end of `research.md`). Rules are ordered the way a visitor reads.

The test for every line: **would a skeptical developer, landing here from a
search result, believe it and know what to do next?**

## 1. The first screen

On a laptop, GitHub shows roughly the first 25 to 35 rendered lines before any
scrolling. Those lines must answer four questions:

1. **What is it?** Name, then one sentence that puts it in a category and says
   how it differs: "A fast Python package and project manager, written in
   Rust." Category noun first, difference second, adjectives last or never.
2. **Is it for me?** Platform, language or audience, if the sentence didn't
   already say it.
3. **Is it alive and safe to depend on?** Version, CI status, license, a recent
   release. Badges carry this.
4. **How do I try it?** A link or a command visible without scrolling far: the
   app link, the install line, or a nav row whose first link is Getting started.

Keep the README's tagline and the repo's **About** description identical, or
nearly: people see the About text in search results and link previews first.

## 2. Hero block

- **Logo or wordmark** at a modest size (height 60 to 120 px). Ship a light
  and a dark variant through `<picture>` with `prefers-color-scheme`, or a
  single mark that reads on both #ffffff and #0d1117. A black wordmark on a
  transparent background disappears on GitHub's dark theme.
- **One H1**: the project name, shown once. If the logo is a wordmark, put it
  inside the `<h1>` (with the name as its alt text) instead of repeating the
  name underneath; a symbol-only logo goes above a text H1. Use
  `<h1 align="center">` only inside a centered hero; elsewhere plain `#`.
- **Centered or left-aligned, not both.** Centered heroes are the common look
  (35 of 49 sampled); left-aligned reads as plainer and suits a small library.
  Keep only the hero centered; body text stays left-aligned.
- **Nav row** of three to five links under the tagline: Docs · Examples ·
  Changelog · Discussions (or the app / website). Use the same separator
  throughout (` · `).
- Don't open with sponsor logos, translations or a long warning. Those go
  lower, or into a GitHub alert under the hero if the warning truly matters.

## 3. Badges

Badges are trust signals only when they are **live, linked and few**.

- Three to six, in one row. Pick from, in this order: **package version**
  (links to the registry), **CI status** on the default branch (links to the
  workflow), **license**, **downloads**, **chat or discussions**, **coverage**
  if it's meaningful, **platform/runtime support** (e.g. supported Node or
  Python versions).
- Every badge links to the thing it reports. Every badge has alt text.
- No static badges that assert a quality ("speed: fast", "PRs welcome",
  "made with love"). No star-count badge; the sidebar already shows stars.
- A red or "unknown" badge is worse than none. Remove badges for services the
  project no longer uses.
- Use one style (`flat` is shields.io's default) and let colors come from the
  service.

## 4. Show it

48 of 49 sampled READMEs had at least one image. Show the thing working:

- **Apps and visual tools:** a screenshot or a short loop of the real UI, at
  2x, cropped to what matters. Before/after for anything that transforms input.
- **CLIs:** a terminal recording (GIF/WebP, or an SVG cast) of one real
  command and its output, under ~10 seconds, or a code block with the output.
- **Libraries:** the smallest code sample that does something useful, plus its
  output. Code is the demo.
- **Performance claims:** a chart, with a caption that says exactly what was
  measured, and a link to how (see section 7).
- Write alt text that says what the image shows, not "screenshot". Don't put
  essential text only inside an image.
- Keep each image under ~1 to 2 MB and GIFs under ~5 MB; GitHub proxies and
  caches images, and huge GIFs make the page stutter on phones.
- Store media in the repo (`.github/assets/` or `docs/assets/`) with relative
  paths, or as GitHub user-attachments. Don't hotlink images from sites that
  may move.
- Regenerate media when the UI changes. An outdated screenshot says
  "unmaintained" louder than anything else.

## 5. Install and quick start

- The install command should appear in the first two screens (the median
  sampled README showed its first code block around line 47).
- One copy-pasteable block per install path, primary path first: package
  manager, then binaries, then from source. Fold the long tail (every Linux
  distro, every shell) into `<details>`.
- Then the **smallest complete example** that produces a visible result, and
  what the reader should see. Every snippet must run as written: imports
  included, no `...` in places that matter, real option names. Every
  `npm run`, `make` target and repo script a block names must exist in the
  repo; the checker flags the ones that don't.
- State requirements once, up front: runtime versions, OS support, browser
  support, hardware.
- Use the language tag on every fence (```` ```bash ````, ```` ```ts ````) so
  GitHub highlights it and the copy button copies only the code.

## 6. What it does

- A short paragraph (two to four sentences) on what it does and why it exists,
  for someone who has never heard of the problem.
- Then **3 to 7 highlights** as bullets. Each one a capability a reader can
  verify, ideally linked to the docs page that proves it. "Exports SVG, PDF and
  DXF" beats "Powerful export options".
- If the project replaces something, name it ("A single tool to replace pip,
  pip-tools, pipx…"). Readers search by the thing they already use.

## 7. Proof, comparisons and limits

- **Numbers over adjectives.** Every speed, size or accuracy claim gets a
  number, and every number gets its conditions (input, hardware, versions,
  cache state) and a link to the method or the script that reproduces it.
- **Fair comparisons.** Name the alternatives, say what each is good at, and
  link a fuller comparison doc. Credit the tools you learned from.
- **Say when not to use it.** A short "Limits" or "When not to use it" section
  (ripgrep, bat) costs nothing and makes every other claim more believable.
- **Social proof only if verifiable:** "Used by" lists need links the reader can
  check, and permission from those named. Testimonials need a source link.

## 8. Signs of life and maintenance

Visitors look for evidence that someone will answer an issue and that the next
release will not break them. Put these where they're easy to find:

- CI badge (green) and latest-release version badge.
- A **Changelog** link (CHANGELOG.md or GitHub Releases).
- **Supported versions and platforms**, and the versioning policy (semver, or
  what breaks between majors).
- **Project status** when it isn't plain "maintained": beta, maintenance-only,
  looking for maintainers, archived. Use a GitHub alert (`> [!NOTE]`,
  `> [!WARNING]`) right under the hero.
- **Who maintains it**: a name, a team or a company, and how to reach them.
- A **Roadmap** or the issue/milestone view, if there is one.

Outside the README, GitHub's community profile looks for: LICENSE,
CONTRIBUTING.md, CODE_OF_CONDUCT.md, SECURITY.md, issue and PR templates. Link
the ones that exist; don't link files that don't.

## 9. Trust and safety

- **License** in one line near the end, with the SPDX name, plus anything with
  a different license (brand assets, vendored code, model weights).
- **Security:** how to report a vulnerability privately (SECURITY.md or
  GitHub's private vulnerability reporting).
- **Privacy and telemetry:** if the tool collects anything, say what and how to
  turn it off. If it collects nothing, say that once, plainly, and make sure
  the code agrees.
- **Supply chain**, for things people install: where official binaries come
  from, whether they're signed, provenance (npm `--provenance`, Sigstore), and
  which registries are official.
- **Dependencies:** if "zero dependencies" or "no WebAssembly" is true and
  matters, say it; it's a verifiable claim people value.

## 10. Docs, contributing, support

- The README is the front door, not the manual. Link out to the docs site or
  `docs/` with a short list of the pages people need most.
- **Contributing:** two or three lines and the dev commands (clone, install,
  test), then link CONTRIBUTING.md for the rest.
- **Help:** where to ask (Discussions, Discord, issues), and what to include in
  a bug report.
- **Funding:** one line and a link near the end. Sponsor tiers belong at the
  bottom unless the project is already well known.

## 11. Writing

- American English. Plain verbs. Short sentences. Second person ("you").
- **Banned without evidence next to them:** blazing, lightning, revolutionary,
  next-generation, world-class, best-in-class, seamless, effortless, powerful,
  robust, cutting-edge, simply, just, easy, magic. "Fast" needs a number;
  "simple" and "easy" are the reader's call, not yours.
- Present tense for what exists; don't describe planned features as if they
  ship today. No "coming soon" sections; link the roadmap instead.
- Emoji in headings are a style choice (Starship, Motion use them); if used,
  one per heading and consistently, never as the only label.
- Keep it short. Median sampled length was 165 lines; under 70 is fine when a
  docs site carries the rest. Over ~300 lines, add a link list or a short
  table of contents at the top (GitHub also builds an Outline menu from
  headings).

## 12. GitHub mechanics

- GitHub shows the README from `.github/`, then the repo root, then `docs/`;
  keep one. Content past 500 KiB is truncated.
- Relative links and image paths resolve against the file and the branch being
  viewed; a leading `/` is the repo root. They keep working in forks and
  clones; absolute `github.com/.../blob/main/...` links pin one branch.
- **Package registries render READMEs differently.** npm, PyPI and crates.io
  may not resolve relative image paths or GitHub-only syntax (alerts,
  `<picture>`). If the same README ships in a package, check its registry page
  and use absolute `raw.githubusercontent.com` URLs for images there.
- Heading anchors are generated from the text (lowercase, spaces to `-`,
  punctuation dropped); check in-page links after renaming a heading.
- Alerts: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`,
  `> [!CAUTION]`. Use at most one or two.
- `<details><summary>…</summary>` for long optional content; leave a blank line
  after `<summary>` so Markdown inside renders.

### Outside the README

- **About:** description (same as the tagline), website link, 5 to 10 topics.
- **Social preview image:** 1280×640 px for best display (at least 640×320),
  PNG/JPG/GIF under 1 MB. A transparent PNG can look wrong on some platforms;
  use a solid background if unsure. It's what Slack, X and iMessage show.
- **Releases** with notes, so the sidebar shows a recent version and date.
- **Community profile:** GitHub's community profile API
  (`GET /repos/{owner}/{repo}/community/profile`, not for forks) reports which
  of README, LICENSE, CONTRIBUTING, CODE_OF_CONDUCT and the issue and PR
  templates exist, with a health percentage. Use it in a review to list what's
  missing; propose those files, don't write them unasked.
- **Package registry metadata.** If the project is published, its registry
  page is a second front door, built from the manifest, not the README:
  - npm (`package.json`): `description` and `keywords` feed `npm search`;
    `repository` lets `npm repo` find the code; set `homepage` and `bugs` too.
  - PyPI (`pyproject.toml`): `description` is the one-line summary at the top
    of the project page, `keywords` show as tags, and `[project.urls]` are
    listed on the page in table order (repository URLs can show as verified).
  - crates.io (`Cargo.toml`): `description` is required and shown with the
    crate; `repository`, up to 5 `keywords` (20 characters each) and up to 5
    `categories` from crates.io's list. Set `homepage` only for a site other
    than the repo or API docs.

  Use the README tagline (and the About description) as the manifest
  `description`, so search results, the registry page and GitHub say the same
  thing.
- Pin a "Start here" or roadmap issue/discussion if the project gets many
  first-time questions.

## Checklist

- [ ] Name + one-sentence category-and-difference tagline, same as About
- [ ] Logo reads on light and dark backgrounds
- [ ] 3 to 6 live, linked badges; no static claims or star counts
- [ ] Nav row: docs, examples or app, changelog, community
- [ ] A real screenshot, recording, or code sample with output, with alt text
- [ ] Install and a runnable minimal example within the first two screens
- [ ] Requirements and supported platforms stated
- [ ] Highlights are verifiable and link to docs
- [ ] Every number has its conditions and a method link
- [ ] Alternatives named fairly; limits stated
- [ ] Status, maintainers, changelog, roadmap or releases findable
- [ ] License (and exceptions), security reporting, privacy/telemetry stated
- [ ] Contributing in a few lines + CONTRIBUTING.md
- [ ] No banned adjectives without evidence; American English
- [ ] Every link and relative path resolves; every snippet runs
- [ ] About, topics, website and social preview set
- [ ] Every command in a shell block names a script, target or file that exists
- [ ] Community profile files present or proposed
- [ ] Manifest description, repository, homepage and keywords match the README
