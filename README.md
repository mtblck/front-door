<h1 align="center">Front Door</h1>

<p align="center">
  A Claude Code plugin that writes and reviews GitHub READMEs and the repo page around them, from what widely used projects do.
</p>

<p align="center">
  <a href="https://github.com/mtblck/front-door/actions/workflows/validate.yml"><img src="https://github.com/mtblck/front-door/actions/workflows/validate.yml/badge.svg?branch=main" alt="Validate status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/mtblck/front-door" alt="License: MIT"></a>
  <a href="https://github.com/mtblck/front-door/releases"><img src="https://img.shields.io/github/v/release/mtblck/front-door" alt="Latest release"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="skills/readme/references/guidelines.md">Guidelines</a> ·
  <a href="skills/readme/templates/README.md">Template</a> ·
  <a href="skills/readme/references/research.md">Research</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <img src=".github/readme/hero.png" alt="A repo page drawn in outline: the README with its hero image, the About box with topics, and the community files, each labeled with the Front Door skill that covers it: readme, media, repo-page and community-files" width="880">
</p>

A README is the first thing people see on a repo, and most decide in the first
screen whether to trust it. Front Door gives Claude a set of rules for that
screen and everything under it, a template to fill, and a checker that catches
what a reviewer would. Every rule comes from 49 READMEs of widely used projects
(ripgrep, uv, Vite, esbuild, Bun, tldraw, Excalidraw, Immich and more) or from
GitHub's and the package registries' own documentation.

- **Four skills**: `readme` writes, rewrites, grades or reviews the README; `media`
  makes its hero image and a looping GIF per feature; `repo-page` checks that
  the About text, website, topics, social preview, latest release, community
  files and npm, PyPI or crates.io page match it; `community-files` writes or
  reviews CONTRIBUTING, SECURITY, the code of conduct, issue forms and the PR
  template.
- **Review first**: every skill has a mode that reports findings ranked by
  what a visitor notices first and changes nothing.
- **Notices when the README falls behind**: after Claude makes a commit, a
  hook checks whether it changed something the README describes (package name,
  requirements, scripts, flags, environment variables, license) without
  touching the README, and tells Claude what. `/front-door:readme sync` reads
  the diff and edits only the lines that are now wrong, and
  `/front-door:readme audit` grades the README and checks it against the
  whole repo as it is now, with the fixes as a patch.
- **Facts only**: every claim traces to the code, a doc or a measurement with
  its method. No invented users, benchmarks or download counts.
- **Checkers you can run without Claude**: Node 18+, zero dependencies, read
  only local files. Only `media`'s renderers need more: Playwright's Chromium
  and FFmpeg.
- **Asks before going public**: README changes go in a draft PR; About text,
  topics and the social preview are proposed, not changed.

## Install

In Claude Code:

```
/plugin marketplace add mtblck/front-door
/plugin install front-door@front-door
```

Then ask for it in words ("make this README look professional", "make GIFs of
the main features", "review our repo page") or run `/front-door:readme`,
`/front-door:media`, `/front-door:repo-page` or `/front-door:community-files`
(add `review` to report only).

## What it does

The loops below were made with the `media` skill: each is an HTML scene in
[`.github/readme/`](.github/readme), rendered frame by frame. The commands and
output in them are real runs of the checkers on their test fixtures.

### `readme`

Writes the README from a template drawn from the sample, or grades and reviews
the one you have, checks it against the code, and proposes the fixes as a patch.

<img src=".github/readme/readme.gif" alt="A README is scanned and review notes appear in its margin for a missing image, a broken link and a vague word; each is fixed and checked off, and the README is stamped No findings" width="800">

### `media`

Makes the hero image and one short loop per feature: recorded from the running
app with Playwright (signed in with a test account, private data blurred, in
light, dark and phone variants if you want them), or, for work with nothing to
film, drawn as an explainer in the project's brand.

<img src=".github/readme/media.gif" alt="A pipeline: lines of a scene file light up, a film strip of frames rolls through render.mjs, and the finished loop starts playing in an empty image slot in a README" width="800">

### `repo-page`

Checks the About text, website, topics, releases and package manifest against
the README and GitHub's own data, and proposes the fixes.

<img src=".github/readme/repo-page.gif" alt="A repo page with an empty About box: an arrow carries the README's tagline into it, the website and topics json, formatter and cli appear, and the checker's error changes to No findings" width="800">

### `community-files`

Writes or reviews CONTRIBUTING, SECURITY, the code of conduct, issue forms and
the PR template from the repo's own commands and contacts.

<img src=".github/readme/community-files.gif" alt="Six dashed tiles on green, each naming a community file and what is wrong with it, fill in one by one with check marks while a community standards bar fills to the end" width="800">

## The checkers

```bash
node skills/readme/scripts/check-readme.mjs README.md
```

On a README with typical problems:

```
error placeholder   L3    Unfilled template placeholder
error broken-image  L7    Image not found: missing.png
error broken-link   L11   Link target not found: docs/setup.md
warn  h1                  2 H1s (lines 1, 3); keep one
warn  alt           L7    Image without alt text: missing.png
warn  badges        L9    Star-count badge: GitHub already shows stars; it reads thin on a young repo
warn  anchor        L11   No heading for in-page link #usage
info  wording       L5    "blazing": replace with a fact or a number, or drop it
```

`--json` prints the same for scripts. It exits 1 when there's an error, so it
can run in CI.

The audit grades a README A to F in five parts and checks what it says against
the repo as it is now: package name, badges, Node, Python, Rust and Go
versions, license, paths, environment variables, flags and skills. On the
test's README that drifted from its package:

```bash
node skills/readme/scripts/audit-readme.mjs .
```

```
README.md: grade F (59/100), 26 lines
  First screen       A  100   weight 25
  Length             B   80   weight 10
  Sections           B   80   weight 15
  Matches the code   F    0   weight 35
  Writing and proof  A   92   weight 15

Matches the code
   -25 L9    README says MIT; package.json says Apache-2.0   [fix: MIT → Apache-2.0]
   -25 L14   Installs "jsonfmt", but package.json names the package "@acme/jsonfmt"   [fix: jsonfmt → @acme/jsonfmt]
   -15 L3    Says Node.js 16+; package.json requires node >=20   [fix: Node.js 16+ → Node.js 20+]
   -10 L21   Passes --sort-keys, which nothing in the code defines (unless it's passed through to another tool)
   -10 L25   `src/formatter.js` isn't in the repo
   ...
4 line(s) can be fixed from repo facts alone: run with --patch > readme.patch, then git apply readme.patch
```

`--patch` prints those fixes as a unified diff; the skill adds its own edits
for the rest and hands you one patch to apply.

The drift checker lists what changed since the README last did (or since
`--since <ref>`) that the README may not reflect:

```bash
node skills/readme/scripts/check-readme-drift.mjs .
```

```
README.md: 4 file(s) changed since 7cdd7bd
likely   flag            flags the README uses are gone from the code: --verbose  [Usage]
likely   script-removed  script "build" was removed from package.json and the README runs it  [Usage / Contributing]
likely   manifest        "engines" changed in package.json: {"node":">=18"} → {"node":">=20"}  [Requirements]
likely   env             reads new environment variables the README doesn't name: API_TOKEN  [Configuration]
possible flag            new flags the README doesn't name: --quiet  [Usage]
possible script-added    script "compile" was added to package.json  [Usage / Contributing]
```

The plugin's hook runs the same check on each commit Claude makes and stays
quiet when nothing README-facing changed or the README changed too. Set
`FRONT_DOOR_README_HOOK=0` to turn it off.

The repo page checker reads the repo plus a folder of JSON saved from GitHub's
API (`repo.json`, `release.json`, `community.json`; the skill shows the
commands):

```bash
node skills/repo-page/scripts/check-repo-page.mjs . --github /tmp/gh
```

```
error about          The About description is empty: search results and link previews show nothing
warn  topics         No topics: they are how people browse GitHub by subject
warn  manifest       package.json description ("Utilities") differs from the README tagline; ...
info  release        No releases: the sidebar shows no version or date. ...
info  community      Not found: CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, PR template, SUPPORT
```

The community files checker reads the repo alone:

```bash
node skills/community-files/scripts/check-community-files.mjs .
```

```
error issue-form       .github/ISSUE_TEMPLATE/form.yml: Unknown element type "text"; use markdown, textarea, ...
error placeholder      CODE_OF_CONDUCT.md: Unfilled placeholder [INSERT CONTACT METHOD]
warn  agent-trigger    .github/workflows/claude.yml: Runs an AI agent on issues, issue_comment with no author_association check: ...
warn  security-public  SECURITY.md: Seems to send reports to public issues; vulnerabilities should be reported privately
warn  command          CONTRIBUTING.md: Runs "npm run dev", but package.json has no "dev" script
```

## What's inside

| File | What |
| --- | --- |
| [`SKILL.md`](skills/readme/SKILL.md) | The workflow Claude follows |
| [`guidelines.md`](skills/readme/references/guidelines.md) | The rules, in the order a visitor reads, and a checklist |
| [`research.md`](skills/readme/references/research.md) | The sample, the counts and the examples behind the rules |
| [`templates/README.md`](skills/readme/templates/README.md) | The fill-in template, with notes for libraries, CLIs, apps and monorepos |
| [`check-readme.mjs`](skills/readme/scripts/check-readme.mjs) | The README checker |
| [`audit-readme.mjs`](skills/readme/scripts/audit-readme.mjs) | Grades the README and checks it against the repo as it is now |
| [`check-readme-drift.mjs`](skills/readme/scripts/check-readme-drift.mjs) | Lists committed changes the README may not reflect yet |
| [`hooks/`](hooks) | The post-commit hook that runs the drift check after Claude commits |
| [`repo-page/SKILL.md`](skills/repo-page/SKILL.md) | The repo page workflow: gather, check, propose, apply on approval |
| [`repo-page/…/guidelines.md`](skills/repo-page/references/guidelines.md) | About, website, topics, social preview, releases, community files, registry page |
| [`repo-page/…/research.md`](skills/repo-page/references/research.md) | The GitHub and registry docs behind each rule, with dates |
| [`check-repo-page.mjs`](skills/repo-page/scripts/check-repo-page.mjs) | The repo page checker |
| [`community-files/SKILL.md`](skills/community-files/SKILL.md) | The community files workflow: gather facts, fill templates, check, open a draft PR |
| [`community-files/…/guidelines.md`](skills/community-files/references/guidelines.md) | CONTRIBUTING, SECURITY, code of conduct, issue forms, PR template, agent workflows |
| [`community-files/templates/`](skills/community-files/templates) | Fill-in CONTRIBUTING, SECURITY, SUPPORT, PR template and issue forms |
| [`check-community-files.mjs`](skills/community-files/scripts/check-community-files.mjs) | The community files checker |
| [`media/SKILL.md`](skills/media/SKILL.md) | The media workflow: plan the shots, capture or draw, render, check |
| [`media/…/guidelines.md`](skills/media/references/guidelines.md) | The hero, one loop per feature, the demo link, shot lists and explainer scenes |
| [`media/templates/scene.html`](skills/media/templates/scene.html) | The starting point for an explainer scene |
| [`render.mjs`](skills/media/scripts/render.mjs), [`capture.mjs`](skills/media/scripts/capture.mjs) | Render a scene, or record a running app, to a GIF |
| [`check-media.mjs`](skills/media/scripts/check-media.mjs) | The media checker: size, length, looping, alt text, sources, and which features have no picture or only stills |

## Limits

- The sample is a snapshot from December 2026 of popular, mostly developer-facing
  projects. It shows what established projects do, not what converts best.
- The checkers read Markdown and TOML with regular expressions, not full
  parsers, so unusual HTML or manifests can slip past them. They don't fetch
  anything; GitHub facts come from JSON you save first.
- The hook only sees commits Claude makes. For commits made elsewhere, run
  `/front-door:readme sync`; it checks everything since the README last
  changed. The drift checker reads diffs, not behavior, so a changed default
  or a subcommand built from a table can slip past it; the skill reads the
  commit messages and entry-point diffs for those. The audit's grade is
  Front Door's weighting of its own rules, not a measured score, and it
  compares names and versions, not behavior.
- `media` can capture only what Claude can open: the project running locally, or a
  site the environment's network allows. Its redaction finds emails and common
  token formats, not names or addresses, and can't read images or canvases;
  mask those by selector, and look at the frames before you commit them. A GIF
  is what it can put in a README; video plays there only as an upload you make
  in GitHub's editor.
- They can't see the rendered page or the social preview image. Look at the README on GitHub in light and dark
  themes and at phone width before you merge.

## Contributing

Changes to a rule should come with the evidence for it. See
[CONTRIBUTING.md](CONTRIBUTING.md) for what a pull request needs, and
[SECURITY.md](SECURITY.md) to report a vulnerability privately.

```bash
git clone https://github.com/mtblck/front-door
cd front-door
claude plugin validate .
node --test "skills/*/scripts/test/*.test.mjs"
```

## License

MIT, © 2026 mtblck. The Front Door name and logos, everything in `brand/` and the copies in `site/` are
not covered by the MIT license; see [`brand/LICENSE`](brand/LICENSE) and
[`brand/TRADEMARKS.md`](brand/TRADEMARKS.md). The website's fonts in `site/public/fonts/` are under the SIL Open
Font License, with a copy beside each.
