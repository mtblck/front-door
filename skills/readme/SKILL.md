---
name: readme
description: Write, rewrite or review a GitHub README (the repo's landing page) so it looks professional and earns trust - hero, badges, demo media, install and quick start, proof, limits, signs of maintenance, docs links - from what widely used open-source projects do. Use when asked to write, improve, review or "make professional" a README, when a repo's front door needs work before a launch, or to check whether committed code changes left the README out of date (sync).
argument-hint: "[review | write | sync [since-ref]] [path to README] (default: improve the repo's README)"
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
- `scripts/check-readme-drift.mjs`: lists committed changes the README may not
  reflect yet (`node <path>/scripts/check-readme-drift.mjs . [--since <ref>]`).
  The plugin's post-commit hook runs it on each commit Claude makes.

## Modes

- **review**: report only. Run the checker, read the README against the
  checklist, and return findings ranked by what a first-time visitor would
  notice first, each with the fix. Change nothing.
- **write** (no README, or Matt asks for a rewrite): fill the template from the
  repo's facts.
- **default (improve)**: keep what's accurate and specific, restructure it into
  the template's order, fill the gaps, cut the rest.
- **sync [since-ref]**: check whether code committed since `since-ref` (default:
  the last commit that changed the README) left the README out of date, and
  fix only that. See "Sync" below. Use it when the post-commit hook notes
  README-facing changes, or when asked whether the README is still current.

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
   if published. The About text, topics, releases, community files and the
   registry page belong to the `repo-page` skill in this plugin; in review
   mode, offer to run it after the README.
2. **Pick the shape**: library, CLI, app, or monorepo with several of these.
   The template's top comment says what changes per shape. A project that is
   both an app and a package leads with whichever most visitors come for, and
   gives the other a clear second path.
3. **Write the first screen** before anything else: name, tagline (category
   noun + difference, same as About), badges (3 to 6, live, linked), nav row,
   hero media. If the media doesn't exist, say exactly what to capture and
   offer to make it with the `media` skill (a hero image and a short loop per
   feature, captured from the running app or drawn as an explainer). Don't
   ship a placeholder.
4. **Fill the rest of the template** in order. Delete optional sections that
   have nothing true to say. Link out to docs instead of copying them; keep the
   README near the length of the sample's median (165 lines) unless the README
   is the only manual.
5. **Run the checker** and fix every `error` and `warn`; read each `info` and
   fix or consciously keep it. A `command` warning means a snippet names a
   script, make target or file the repo doesn't have: fix the snippet, not
   the repo. Run every code snippet you added, or say which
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
   new tagline, so `repo-page` can match the About text and manifest to it.

## Sync

Keeps an existing README true after code changes; it doesn't restyle it.

1. **List the changes.** Run `check-readme-drift.mjs <repo> [--since <ref>]`.
   It names changed files a README usually describes (manifest name, `bin`,
   scripts, engines and license; Makefile targets; `.env.example`; new
   environment variables and CLI flags in code; deleted or renamed paths the
   README names; LICENSE; new skills or workflows) and the section each one
   touches. `likely` means the README names the old thing or misses a new
   one; `possible` means look. It skips tests, lockfiles and the changelog.
2. **Read the diff, not just the list.** `git diff <ref> HEAD -- <file>` for
   each flagged file, plus `git log --oneline <ref>..HEAD` for intent. The
   checker can't see behavior changes (a new subcommand built from a table, a
   changed default), so skim the commit messages and the source diffs of entry
   points for those too.
3. **Compare with the README** section by section: install line and package
   name, requirements, quick start and usage commands, flags, configuration and
   environment variables, feature list, badges, license, limits. Then run
   `check-readme.mjs`: its `command` rule catches snippets that now name a
   missing script, target or file.
4. **Decide per finding**: update the README, leave it (internal change, or
   the README links to docs that cover it), or update the docs it links to
   instead. A new feature goes in only if a first-time visitor needs it;
   most belong in the docs or the changelog.
5. **Deliver.** If nothing needs to change, say so in one line with the range
   you checked. Otherwise edit only the affected lines, keep the README's
   voice and structure, run the checker, and put the edit in its own commit
   (or the open PR for the code change). Don't rewrite unrelated sections; if
   the README needs more than a sync, offer the default mode.

## Related skills

- `media` (this plugin) makes the hero image and the feature loops: captured
  from the running app, or drawn as explainers for projects with nothing to
  film. In review mode, offer it when the first screen has no image.

- `repo-page` (this plugin) reviews and fixes what surrounds the README: the
  About text, website, topics, social preview, releases, community files and
  the registry page. Run it after a rewrite so they match the new tagline.
- `community-files` (this plugin) writes or reviews CONTRIBUTING, SECURITY,
  the code of conduct, issue forms and the PR template the README links to.
