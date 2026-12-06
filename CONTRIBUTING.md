# Contributing to Front Door

Thanks for helping. The most useful contributions are bug reports with the
README or repo that tripped a checker, and rule changes that come with
evidence.

## Before you start

- For a bug, [open an issue](https://github.com/mtblck/front-door/issues/new/choose)
  with the file or repo that shows the problem and the checker output.
- For a new rule, a new check or a large change, open an issue first so we can
  agree on the approach.
- For a security problem, don't open an issue: see [SECURITY.md](SECURITY.md).

## Set up

```bash
git clone https://github.com/mtblck/front-door
cd front-door
claude --plugin-dir .
```

Requires Node 18 or later for the checkers, and Claude Code to try the skills.
There's nothing to install: the checkers have no dependencies.

## Make a change

```bash
claude plugin validate .
node --test "skills/*/scripts/test/*.test.mjs"
```

CI runs both on every pull request.

## Open a pull request

- Keep it to one change, and say what it fixes and how you checked it.
- Add a line to `CHANGELOG.md` under **Unreleased** (Added, Changed, Fixed or
  Removed), written for someone using the plugin, with the PR number.
- Every rule in a skill's `guidelines.md` rests on its `research.md` or on
  GitHub's or a registry's docs. When you change a rule, change or add the
  evidence, with the date you read it.
- Checkers stay zero-dependency (Node 18+), read only local files and local git
  history, and never edit anything. Add a test fixture for each new check.
- No skill may depend on another plugin's skills.
- American English in everything people read.

By contributing, you agree that your contribution is licensed under the
[MIT License](LICENSE).
