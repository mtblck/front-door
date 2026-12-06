<!--
  CONTRIBUTING template. Fill each {{PLACEHOLDER}} from the repo's own files, delete
  blocks that don't apply, and delete every comment like this one. Every command must
  exist in the repo; the checker flags npm/pnpm/yarn/bun scripts that don't.
-->

# Contributing to {{NAME}}

Thanks for helping. {{ONE LINE: what kinds of contributions are most useful right now,
e.g. bug reports with a reproduction, docs fixes, or the issues labeled "good first issue".}}

## Before you start

- For a bug, [open an issue]({{ISSUES_NEW_URL}}) with the steps to reproduce it.
- For a new feature or a large change, open an issue first so we can agree on the
  approach before you write code.
- For a security problem, don't open an issue: see [SECURITY.md](SECURITY.md).

## Set up

```bash
git clone {{CLONE_URL}}
cd {{DIR}}
{{INSTALL COMMAND, e.g. npm ci}}
```

Requires {{RUNTIME AND VERSION, e.g. Node 20 or later}}.

## Make a change

```bash
{{TEST COMMAND, e.g. npm test}}
{{LINT OR BUILD COMMAND, if CI runs one}}
```

CI runs the same commands on every pull request.

## Open a pull request

- Keep it to one change, and say what it fixes and how you checked it.
- {{THE REPO'S OWN RULES, e.g. add a CHANGELOG line under Unreleased; commit style}}
- A maintainer reviews it, usually within {{TIME, only if the maintainers commit to one}}.

By contributing, you agree that your contribution is licensed under the
[{{LICENSE NAME}}](LICENSE).
