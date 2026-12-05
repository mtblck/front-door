<h1 align="center">Front Door</h1>

<p align="center">
  A Claude Code plugin that writes and reviews GitHub READMEs as landing pages, from what widely used projects do.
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

A README is the first thing people see on a repo, and most decide in the first
screen whether to trust it. Front Door gives Claude a set of rules for that
screen and everything under it, a template to fill, and a checker that catches
what a reviewer would. Every rule comes from 49 READMEs of widely used projects
(ripgrep, uv, Vite, esbuild, Bun, tldraw, Excalidraw, Immich and more) or from
GitHub's own documentation.

- **Three modes**: `review` reports findings ranked by what a visitor notices
  first; `write` fills the template from the repo's facts; the default improves
  an existing README.
- **Facts only**: every claim traces to the code, a doc or a measurement with
  its method. No invented users, benchmarks or download counts.
- **A checker you can run without Claude**: Node 18+, zero dependencies, reads
  only local files.
- **Asks before going public**: README changes go in a draft PR; About text,
  topics and the social preview are proposed, not changed.

## Install

In Claude Code, from Matt's marketplace:

```
/plugin marketplace add mtblck/claude-marketplace
/plugin install front-door@mtblck
```

or on its own:

```
/plugin marketplace add mtblck/front-door
/plugin install front-door@front-door
```

Then ask for it in words ("make this README look professional", "review our
README") or run `/front-door:readme` (`/front-door:readme review` to report only).

## The checker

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

## What's inside

| File | What |
| --- | --- |
| [`SKILL.md`](skills/readme/SKILL.md) | The workflow Claude follows |
| [`guidelines.md`](skills/readme/references/guidelines.md) | The rules, in the order a visitor reads, and a checklist |
| [`research.md`](skills/readme/references/research.md) | The sample, the counts and the examples behind the rules |
| [`templates/README.md`](skills/readme/templates/README.md) | The fill-in template, with notes for libraries, CLIs, apps and monorepos |
| [`check-readme.mjs`](skills/readme/scripts/check-readme.mjs) | The checker |

## Limits

- The sample is a snapshot from December 2026 of popular, mostly developer-facing
  projects. It shows what established projects do, not what converts best.
- The checker reads Markdown with regular expressions, not a full parser, so
  unusual HTML can slip past it. It doesn't fetch remote images or links.
- It can't see the rendered page. Look at the README on GitHub in light and dark
  themes and at phone width before you merge.

## Contributing

Changes to a rule should come with the evidence for it.

```bash
git clone https://github.com/mtblck/front-door
cd front-door
claude plugin validate .
node --test "skills/readme/scripts/test/*.test.mjs"
```

## License

MIT, © 2026 mtblck.
