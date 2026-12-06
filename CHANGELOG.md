# Changelog

What changed in Front Door, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/). The version is `version` in
[`.claude-plugin/plugin.json`](.claude-plugin/plugin.json); installed copies only update when it changes.

A pull request that changes the plugin adds its lines under **Unreleased**. A release moves them under the new
version with the date and bumps `plugin.json` to match.

## [Unreleased]

### Added

- `review` mode now checks the repo page around the README: About description, website, topics, latest release
  and GitHub's community profile (which of LICENSE, CONTRIBUTING, CODE_OF_CONDUCT and issue and PR templates
  exist), and reports what's missing or stale (#PR).
- Checker `command` rule: warns when a shell code block runs an `npm`/`pnpm`/`yarn`/`bun` script, a `make`
  target or a repo script that doesn't exist, following `cd` into subfolders (#PR).
- Checker `manifest` note: flags a published `package.json`, `pyproject.toml` or `Cargo.toml` missing the
  description, repository, homepage, keywords or categories that registry pages and search use, and the
  guidelines now say what each registry shows from them (#PR).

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

[Unreleased]: https://github.com/mtblck/front-door/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/mtblck/front-door/releases/tag/v0.1.0
