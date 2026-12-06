---
name: readme
description: Write, rewrite or review a GitHub README (the repo's landing page) so it looks professional and earns trust - hero, badges, demo media, install and quick start, proof, limits, signs of maintenance, docs links - from what widely used open-source projects do. Use when asked to write, improve, review or "make professional" a README, or when a repo's front door needs work before a launch.
argument-hint: "[review | write] [path to README] (default: improve the repo's README)"
---

# README

A README is the project's landing page: most visitors decide in the first
screen whether to trust it. Make that screen answer *what is it, is it for me,
is it alive, how do I try it*, and make every claim below it checkable.

Files next to this one:

- `references/guidelines.md`: the rules and the checklist. Read it first, every time.
- `templates/README.md`: the fill-in template.
- `references/research.md`: the 49-README sample behind the rules, with
  examples to point at. Read it when you need to justify a choice.
- `scripts/check-readme.mjs`: zero-dependency checker (`node <path>/scripts/check-readme.mjs README.md`).

## Modes

- **review**: report only. Run the checker, read the README against the
  checklist, check the repo page around it (step 1's repo facts), and return
  findings ranked by what a first-time visitor would notice first, each with
  the fix. Change nothing.
- **write** (no README, or Matt asks for a rewrite): fill the template from the
  repo's facts.
- **default (improve)**: keep what's accurate and specific, restructure it into
  the template's order, fill the gaps, cut the rest.

## Rules

- **Facts only, from the repo.** Every claim traces to code, config, a doc, a
  measured result or a public page you checked. Numbers need their conditions
  and a link to the method or script; if you can't find one, drop the number or
  ask. Never invent users, testimonials, benchmarks, download counts or
  platforms. Matt prefers provable claims and no hype.
- **American English** in the README, unless the repo says otherwise.
- **Keep the repo's own rules.** Read CLAUDE.md/AGENTS.md first; they win over
  the template (wording, names, licensing notes, what must stay in the README).
- **Report, then change.** README edits go in one PR (draft first). Repo
  settings (About description, website, topics, social preview image) are
  public and outside git: propose the exact values and change them only on
  Matt's go.

## Steps

1. **Gather facts.** Read the existing README, CLAUDE.md, package manifests
   (`package.json`, `pyproject.toml`, `Cargo.toml`: name, description, engines,
   bin, license), `.github/workflows/` (CI workflow file name for the badge),
   LICENSE and any other license files, CONTRIBUTING, SECURITY,
   CODE_OF_CONDUCT, CHANGELOG or Releases, `docs/`, the docs site, and existing
   media (`.github/assets/`, `docs/assets/`, `brand/`). Note the registry page
   if published, and the manifest's registry fields (`description`,
   `keywords`, `repository`, `homepage`; `[project.urls]` in `pyproject.toml`;
   `categories` in `Cargo.toml`).

   **Repo facts**, when `gh` can reach the repo:
   - `gh api repos/<owner>/<repo>`: description, homepage, topics, `archived`,
     `pushed_at`.
   - `gh api repos/<owner>/<repo>/releases/latest`: tag and `published_at`
     (a 404 means no releases).
   - `gh api repos/<owner>/<repo>/community/profile` (not for forks):
     `health_percentage` and which of README, LICENSE, CONTRIBUTING,
     CODE_OF_CONDUCT and the issue and PR templates exist.

   Flag an empty or different About description, no website or topics, no
   release or a last release far older than the last push, missing community
   files, and a manifest `description` that doesn't match the tagline. These
   are findings in review mode and proposals in the other modes; never change
   them without Matt's go. If `gh` can't reach the repo, say so and review the
   README alone.
2. **Pick the shape**: library, CLI, app, or monorepo with several of these.
   The template's top comment says what changes per shape. A project that is
   both an app and a package leads with whichever most visitors come for, and
   gives the other a clear second path.
3. **Write the first screen** before anything else: name, tagline (category
   noun + difference, same as About), badges (3 to 6, live, linked), nav row,
   hero media. If the media doesn't exist, say exactly what to capture and
   offer to make it (a Playwright screenshot at deviceScaleFactor 2; a terminal
   recording; `cover-art` or `logowright` for art). Don't ship a placeholder.
4. **Fill the rest of the template** in order. Delete optional sections that
   have nothing true to say. Link out to docs instead of copying them; keep the
   README near the length of the sample's median (165 lines) unless the README
   is the only manual.
5. **Run the checker** and fix every `error` and `warn`; read each `info` and
   fix or consciously keep it. A `command` warning means a snippet names a
   script, make target or file the repo doesn't have: fix the snippet, not
   the repo. A `manifest` note goes in the proposals list. Run every code snippet you added, or say which
   ones you couldn't run.
6. **Look at it rendered.** Push the branch and screenshot its README on
   github.com in light and dark themes and at phone width (Playwright, or the
   browser tools). Where the token allows it, `gh api -X POST markdown -f mode=gfm
   -f context=<owner>/<repo> -F text=@README.md` returns GitHub's HTML; Claude's
   cloud sandbox blocks that path. If the README ships in a package, check the
   registry page too: npm and PyPI may not resolve relative images or render
   alerts and `<picture>`.
7. **Deliver**: a draft PR with the README change, a short before/after of the
   first screen (screenshots when you have them), the checker output, and the
   proposed About/topics/social-preview values, plus any manifest fields and
   community files to add, as a list for Matt to approve.

## Related skills

- `maintenance:docs-check` checks that README claims still match the code
  later; run it after a big rewrite.
- `repo-setup` creates a first README for a new repo; use this skill to make
  it the landing page.
- `crawlspace:social` for the social preview card and link unfurls.
