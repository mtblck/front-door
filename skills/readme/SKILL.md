---
name: readme
description: Write, rewrite, grade or review a GitHub README (the repo's landing page) so it looks professional and earns trust - hero, badges, demo media, install and quick start, proof, limits, signs of maintenance, docs links - from what widely used open-source projects do. Use when asked to write, improve, review, grade or "make professional" a README, when a repo's front door needs work before a launch, to check whether a README still matches the code (audit), or whether committed code changes left it out of date (sync).
argument-hint: "[audit | review | write | sync [since-ref]] [path to README] (default: improve the repo's README)"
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
- `scripts/audit-readme.mjs`: grades the README against the sample and checks
  what it says against the repo as it is now; `--patch` prints the fixes the
  repo settles on its own (`node <path>/scripts/audit-readme.mjs . [--json | --patch]`).
- `scripts/check-readme-drift.mjs`: lists committed changes the README may not
  reflect yet (`node <path>/scripts/check-readme-drift.mjs . [--since <ref>]`).
  The plugin's post-commit hook runs it on each commit Claude makes.

## Modes

- **audit**: grade an existing README and propose fixes as a patch. See
  "Audit" below. Use it when asked how good a README is, whether it still
  matches the code, or to clean up a README nobody has touched in a while.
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
   hero media. Then judge the media against the features, even when the
   README already has images: a lone hero, a logo, stills of actions, or a
   feature with no picture all get a recommendation (`media` guidelines
   section 1a). Say exactly what to capture or draw and offer to make it with
   the `media` skill (a hero image and a short loop per feature, captured from
   the running app or drawn as an explainer). Don't ship a placeholder.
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

## Audit

Grades a README and checks it against the whole repo as it is now, not only
against recent commits. Report first; the user accepts the fixes.

1. **Run the audit.** `audit-readme.mjs <repo>` scores five parts (first
   screen, length, sections and their order, matches the code, writing and
   proof) and the README overall, A to F, and lists every point taken off with
   its line. The weights and bands are in `references/guidelines.md`, "Grading".
   It runs `check-readme.mjs` itself.
2. **Check each "Matches the code" finding.** It compares the install name,
   registry and CI badges, stated Node, Python, Rust or Go versions, the
   license, paths in inline code, the project's own environment variables, CLI
   flags passed to the project's commands, and `/plugin:skill` commands with
   the manifests, LICENSE, workflows, source and skills. Open the file it
   names before you trust a finding: a flag may be passed through to another
   tool, a variable may belong to an integration.
3. **Read for what a script can't see.** Behavior the README describes that
   the code no longer does (a default, an output format, a subcommand built
   from a table), features listed that are gone, features shipped that are
   missing, screenshots of an old UI. Skim the entry points and `--help`
   output (run it if the project builds quickly). If the history line shows
   many commits since the README changed, run `check-readme-drift.mjs --since
   <sha>` for the changed files too.
4. **Propose fixes as a patch.** Start from `audit-readme.mjs <repo> --patch`
   (one-line fixes the repo settles: package name, versions, license, badge
   names, moved files). Add your own edits for the rest in the same
   working tree, keep the README's voice, and don't add sections with nothing
   true to say. Deliver `git diff` as a `.patch` file, or a draft PR if the
   user asked for one, with the grade before and after (re-run the audit on
   the patched copy). Leave out fixes you're unsure of and list them as
   questions instead.
5. **Report**: the grade line, the findings that cost the most points, what
   the patch changes, and what needs the user (a new screenshot, a decision
   on a section). Always include the audit's Visuals lines: they aren't
   scored, so an A can still need loops. Offer the `media` review for them. If the README needs a restructure, not a patch, offer the
   default mode.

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
  film. In review and audit, offer its review whenever the visuals don't
  show each feature, not only when the first screen has no image.

- `repo-page` (this plugin) reviews and fixes what surrounds the README: the
  About text, website, topics, social preview, releases, community files and
  the registry page. Run it after a rewrite so they match the new tagline.
- `community-files` (this plugin) writes or reviews CONTRIBUTING, SECURITY,
  the code of conduct, issue forms and the PR template the README links to.
