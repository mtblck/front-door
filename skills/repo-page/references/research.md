# Evidence for the repo page rules

The rules in `guidelines.md` rest on what GitHub and the package registries
document, read on 2026-12-06, and on the README sample in
`../../readme/references/research.md` (49 widely used projects, read
2026-12-05). These are what the platforms document, not sample counts. Where a
rule is a judgment call (the 180-day release note, the word overlap the
checker uses to compare descriptions), `guidelines.md` says so.

## GitHub

- **About and website:** the [REST endpoint to update a
  repository](https://docs.github.com/en/rest/repos/repos) takes
  `description` ("A short description of the repository") and `homepage` ("A
  URL with more information about the repository").
- **Topics:** [Classifying your repository with
  topics](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics).
  Lowercase letters, numbers and hyphens; 50 characters or less; no more than
  20 topics. Topics help people explore a subject area and find projects;
  they appear on the repo's main page and link to related repos. Topic names
  are always public, even when created in a private repo.
- **Social preview:** [Customizing your repository's social media
  preview](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview).
  PNG, JPG or GIF under 1 MB; at least 640×320, 1280×640 for best display; a
  solid background if unsure how transparency will look. "Until you add an
  image, repository links expand to show basic information about the
  repository and the owner's avatar." Upload is through Settings → Social
  preview → Edit; the page describes no API.
- **Community profile:** [REST API endpoints for community
  metrics](https://docs.github.com/en/rest/metrics/community).
  `GET /repos/{owner}/{repo}/community/profile` returns `health_percentage`,
  `description`, `documentation` and a `files` object covering code of
  conduct, contributing, issue template, PR template, license and README. The
  repository can't be a fork.
- **Which files count:** [About community profiles for public
  repositories](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/about-community-profiles-for-public-repositories).
  README, CODE_OF_CONDUCT, LICENSE and CONTRIBUTING, plus issue templates in
  `.github/ISSUE_TEMPLATE` with `name:` and `about:` front matter (`.md`) or
  `name:` and `description:` (`.yml` issue forms).
- **Supported community files and locations:** [Creating a default community
  health
  file](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file).
  ACCESSIBILITY, CODE_OF_CONDUCT, CONTRIBUTING, SECURITY and SUPPORT in the
  root, `.github` or `docs`; FUNDING.yml and VULNERABILITY_REPORT.yml in
  `.github` only; issue templates and `config.yml` in `.github/ISSUE_TEMPLATE`.
  GitHub's order of precedence is `.github`, then the root, then `docs`.

## Package registries

- **npm:** [package.json docs](https://docs.npmjs.com/cli/v11/configuring-npm/package-json).
  `description` and `keywords` help people discover the package in
  `npm search`; with a GitHub `repository`, `npm repo` finds the code; `bugs`
  is used by `npm bugs`. The page doesn't say how the package page shows each
  field.
- **PyPI:** [Project metadata](https://docs.pypi.org/project_metadata/). The
  `description` field is the one-line summary shown at the top of every
  project page; `keywords` are shown as tags; `[project.urls]` are listed on
  the project page in table order, and URLs proven at upload (for example
  through Trusted Publishing) are marked verified.
- **crates.io:** [The Cargo manifest
  format](https://doc.rust-lang.org/cargo/reference/manifest.html).
  crates.io requires `description` and displays it with the package; it allows
  at most 5 `keywords` (ASCII, 20 characters each) and 5 `categories` that
  must match its category slugs; `homepage` should not repeat `repository` or
  `documentation`.

## What other tools check

Surveyed 2026-12-06. GitHub's community profile scores files but not whether
the About, topics, release or registry page agree with the README. OpenSSF
[Scorecard](https://github.com/ossf/scorecard) checks security practice
(Security-Policy, License, Maintained and others), not presentation. Repo
health skills published for Claude Code mostly audit community files or agent
setup. That gap is what this skill covers.
