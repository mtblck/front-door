# Repo page guidelines

What a visitor sees around the README: the About box, the sidebar, the social
card a link unfurls into, the community files GitHub links to, and the package
registry page. Each rule rests on the platform docs in `research.md` or on the
README sample in `../../readme/references/research.md`. The checker
(`scripts/check-repo-page.mjs`) tests what can be tested from files.

The test for every field: **does it say the same true thing as the README, in
the place a stranger looks first?**

## 1. About description

- One sentence, the same as the README tagline: category noun first, then how
  it differs. GitHub search results and link previews show this text before
  anyone opens the README, so a different sentence there is a second, untested
  pitch.
- Never empty. An empty About shows nothing in search results.
- No emoji strings, no "WIP", no star requests. If the project is unfinished,
  say what works today.
- Set it with `gh api -X PATCH repos/{owner}/{repo} -f description='...'`.

## 2. Website

- The About website is the one link GitHub shows above the file list: the app,
  the docs site, or the registry page, in that order of preference.
- Leave it empty rather than pointing at the repo itself.
- Set it with `gh api -X PATCH repos/{owner}/{repo} -f homepage='https://...'`.

## 3. Topics

- GitHub allows at most 20 topics, each 50 characters or less, in lowercase
  letters, numbers and hyphens. Topics show on the repo page and link to
  everything else with the same topic, which is how people browse by subject.
- Pick the words someone would search for: the category (`cli`,
  `static-site-generator`), the language or runtime (`rust`, `nodejs`), the
  platform (`github`, `vscode-extension`) and the problem (`json`, `seo`).
  Reuse existing popular topics over inventing new spellings.
- Topic names are always public, even on a private repo.
- Replace them all at once with
  `gh api -X PUT repos/{owner}/{repo}/topics -f 'names[]=cli' -f 'names[]=json'`.

## 4. Social preview

- The image Slack, X, iMessage and other unfurls show for a repo link. Without
  one, links expand to basic information about the repo and the owner's
  avatar.
- 1280×640 px for best display, at least 640×320. PNG, JPG or GIF under 1 MB.
  Transparent PNGs can look wrong on some backgrounds; use a solid one if
  unsure.
- Show the name, the tagline and the logo or the product, legible at
  thumbnail size.
- It can only be uploaded in the web UI (Settings → General → Social preview →
  Edit → Upload an image), so give the user the file and those steps.

## 5. Releases

- A release with notes puts a version and a date in the sidebar: the quickest
  sign that the project is alive and what version to depend on.
- Publish one once there is something to depend on, and keep the latest
  release close to the code people get. The checker notes a latest release
  more than 180 days older than the last push; that number is the checker's
  threshold, not a measured norm.
- Notes say what changed for users. If the repo keeps a CHANGELOG, the release
  notes are that version's section.

## 6. Community files

- GitHub's community profile lists README, LICENSE, CONTRIBUTING,
  CODE_OF_CONDUCT and issue and PR templates, with a health percentage
  (`GET /repos/{owner}/{repo}/community/profile`, not for forks). Use it in a
  review to list what's missing.
- GitHub also supports SECURITY, SUPPORT, ACCESSIBILITY and FUNDING files that
  the profile doesn't score. SECURITY matters most for anything people
  install: it says where to report a vulnerability privately.
- Each file can live in `.github/`, the root or `docs/`; GitHub uses them in
  that order. Keep one copy.
- Issue templates count only with the keys GitHub requires: `name` and `about`
  in the front matter of a `.md` template, `name` and `description` at the top
  of a `.yml` issue form.
- No LICENSE means nobody may legally reuse the code. Propose one; never pick
  the license for the user.
- Propose missing files with what each would say for this repo; write them
  only when asked, with the `community-files` skill in this plugin.

## 7. Registry page

If the project is published, its registry page is a second front door, built
from the manifest, not the README:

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
thing. If the README ships in the package, check how the registry renders it:
npm, PyPI and crates.io may not resolve relative images or GitHub-only syntax.

## Checklist

- [ ] About description set, one sentence, same as the README tagline
- [ ] Website set to the app, docs or registry page, or left empty
- [ ] Topics set: lowercase, hyphenated, the words people search for
- [ ] Social preview uploaded, 1280×640, readable as a thumbnail
- [ ] A release with notes, close to the code people get
- [ ] LICENSE present; CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, issue and PR
      templates present or proposed; issue templates carry their required keys
- [ ] Manifest description, repository, homepage and keywords match the README
