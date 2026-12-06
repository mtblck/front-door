# Evidence for the community file rules

Read on 2026-12-06. These are what GitHub and the other sources document, not
sample counts. Where a rule is a judgment call (keep the PR template short, ask
only for what you'll read), `guidelines.md` words it as advice.

## GitHub

- **Supported files and locations:** [Creating a default community health
  file](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file).
  ACCESSIBILITY, CODE_OF_CONDUCT, CONTRIBUTING, SECURITY and SUPPORT in the
  root, `.github` or `docs`; FUNDING.yml and VULNERABILITY_REPORT.yml in
  `.github` only; issue templates and `config.yml` in `.github/ISSUE_TEMPLATE`.
  Order of precedence: `.github`, then the root, then `docs`.
- **Which files the community profile counts:** [About community profiles for
  public
  repositories](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/about-community-profiles-for-public-repositories).
  Issue templates count only with `name:` and `about:` front matter (`.md`) or
  `name:` and `description:` (`.yml`).
- **Issue forms:** [Syntax for issue
  forms](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms).
  Forms "must begin with `name`, `description`, and `body`"; `name` must be
  unique across all templates, Markdown ones included. Optional keys:
  `assignees`, `labels`, `title`, `type`, `projects`. They live in
  `.github/ISSUE_TEMPLATE`.
- **Form elements:** [Syntax for GitHub's form
  schema](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-githubs-form-schema).
  Element types `markdown`, `textarea`, `input`, `dropdown`, `checkboxes`,
  `upload`; `markdown` uses `attributes.value`; `id` may only use alphanumeric
  characters, `-` and `_`, and must be unique in the form;
  `validations.required` "prevents form submission until element is
  completed" and applies only to public repositories.
- **Chooser config:** [Configuring issue templates for your
  repository](https://docs.github.com/en/enterprise-server@3.22/communities/using-templates-to-encourage-useful-issues-and-pull-requests/configuring-issue-templates-for-your-repository).
  `blank_issues_enabled: false` leaves the blank option only to people with
  write, maintain or admin access; `contact_links` entries use `name`, `url`
  and `about`; an issue form's `name` must be more than 3 characters; changes
  apply once merged to the default branch.
- **PR templates:** [Creating a pull request template for your
  repository](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/creating-a-pull-request-template-for-your-repository).
  `pull_request_template.md` in the root, `docs/` or `.github/`; several
  templates go in a `PULL_REQUEST_TEMPLATE/` folder and are picked with the
  `template` query parameter; available once on the default branch.
- **Private vulnerability reporting:** [Configuring private vulnerability
  reporting for a
  repository](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configuring-private-vulnerability-reporting-for-a-repository).
  Turned on under Settings → Advanced Security; reporters then see a "Report a
  vulnerability" button on the Advisories page; a `VULNERABILITY_REPORT.yml` in
  `.github` customizes the form.

## Code of conduct

- [Contributor Covenant](https://www.contributor-covenant.org/) links
  [version 3.0](https://www.contributor-covenant.org/version/3/0) as its latest.
  Adopters provide reporting details in its builder, which is where the contact
  method goes. The 3.0 source,
  [`content/version/3/0/code_of_conduct.md`](https://raw.githubusercontent.com/EthicalSource/contributor_covenant/release/content/version/3/0/code_of_conduct.md)
  in EthicalSource/contributor_covenant, has two placeholders,
  `[NOTE: describe your means of reporting here.]` and an enforcement note,
  and its Attribution section says the text is licensed under CC BY-SA 4.0.
  This plugin keeps its own files MIT, so it fetches the text rather than
  bundling it.

## AI agents and issue text

- [Securing CI/CD in an agentic world: the Claude Code GitHub Action
  case](https://microsoft.com/en-us/security/blog/2026/06/05/securing-ci-cd-in-agentic-world-claude-code-github-action-case)
  (Microsoft Threat Intelligence, 2026-06-05). An instruction hidden in an
  issue's raw Markdown led the agent to read and could leak the workflow's API
  key. Advice: don't give one AI workflow untrusted input, secrets and the
  power to act at once; least-privilege tokens; tell the agent that issue,
  comment and PR text is untrusted input. Checking `author_association` is one
  way to keep untrusted input away; the article itself doesn't name it.
