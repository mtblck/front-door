# Community file guidelines

The files GitHub links to when someone wants to contribute, ask for help,
report a bug or report a vulnerability. Each rule rests on GitHub's docs or the
other sources in `research.md`. The checker (`scripts/check-community-files.mjs`)
tests what can be tested from files.

The test for every file: **can a stranger follow it today, in this repo, and get
the result it promises?**

## 1. Where files live

- CONTRIBUTING, SECURITY, CODE_OF_CONDUCT and SUPPORT can live in `.github/`,
  the root or `docs/`. GitHub uses the first it finds in that order. Keep one
  copy; a second one drifts.
- Issue templates and forms live in `.github/ISSUE_TEMPLATE/`, with an optional
  `config.yml` there. A PR template is `pull_request_template.md` in the root,
  `.github/` or `docs/`.
- Templates and the chooser config only take effect once they're on the
  default branch.

## 2. CONTRIBUTING

- Say what help is most useful now, how to set up, how to run the tests, and
  what a pull request needs. Link out for anything long.
- Every command must run in this repo. Copy them from the manifest and CI
  workflow, not from memory.
- Point security reports to SECURITY, not to issues.
- State the license contributions fall under, and nothing the maintainers
  can't keep ("we reply within a day").

## 3. SECURITY

- Give a private channel: GitHub's private vulnerability reporting (a "Report a
  vulnerability" button on the repo's Advisories page once it's turned on in
  Settings → Advanced Security) or an email address someone reads.
- Never send reports to public issues.
- Say which versions get fixes and roughly when reporters can expect a reply,
  only as fast as the maintainers can really answer.

## 4. Code of conduct

- Adopt a published one rather than writing your own. Contributor Covenant 3.0
  is its latest version; fetch its text rather than retyping it, and keep its
  Attribution section (CC BY-SA 4.0).
- Fill in how to report a problem. A conduct file whose contact is still
  `[NOTE: describe your means of reporting here.]` (3.0) or
  `[INSERT CONTACT METHOD]` (2.x) tells reporters there's no one to tell.

## 5. Issue forms and templates

- Prefer YAML issue forms: they ask for exactly the fields you need, and
  `validations: required` holds a public-repo submission until they're filled.
- An issue form needs `name`, `description` and `body` at the top. `name` must
  be unique across templates and longer than 3 characters. Body elements are
  `markdown`, `textarea`, `input`, `dropdown`, `checkboxes` or `upload`; each
  field has an `attributes.label`; an `id` uses only letters, numbers, `-` and
  `_` and is unique in the form.
- A Markdown template needs `name` and `about` in its front matter, or GitHub
  doesn't list it.
- A bug form asks for what happened, steps to reproduce, the version and the
  environment that matters. A feature form asks for the problem first, then the
  idea. Ask for nothing you won't read.
- `config.yml` can turn blank issues off and add contact links (`name`, `url`,
  `about`). Use them to send questions to Discussions or SUPPORT and security
  reports to private reporting. With blank issues off, people with only read
  access see just the templates and links, so keep at least one template.

## 6. PR template

- Short: what changed and why, how it was checked, and the repo's own rules
  (a CHANGELOG line, a test). A long checklist gets ticked without reading.

## 7. AI agents that read issues

- An issue template invites strangers to write text. If a workflow runs an AI
  agent on `issues`, `issue_comment` or similar events, that text reaches an
  agent that may hold secrets and write access. Check who wrote it before the
  agent runs (`author_association` of OWNER, MEMBER or COLLABORATOR, or the
  action's allowed-users setting), and keep tokens to least privilege.

## Checklist

- [ ] One copy each of CONTRIBUTING, SECURITY and CODE_OF_CONDUCT; SUPPORT if
      questions crowd the tracker
- [ ] Every command in CONTRIBUTING exists in the repo
- [ ] SECURITY gives a private channel and never public issues
- [ ] The code of conduct names a real contact
- [ ] Issue forms carry name, description and body; fields have labels; ids
      are valid and unique
- [ ] `config.yml` links have name, url and about; blank issues off only with
      templates present
- [ ] A short PR template
- [ ] AI agent workflows on issue and comment events check the author
- [ ] No `{{PLACEHOLDER}}`, TODO or TBD left
