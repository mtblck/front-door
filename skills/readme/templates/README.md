<!--
  README template. Fill each {{PLACEHOLDER}}, delete blocks marked OPTIONAL that
  don't apply, and delete every comment like this one. See references/guidelines.md.
  Shape notes:
    library  → keep Quick start code + output; "Show it" can be the code itself
    CLI      → recording or code block with real output; install per platform in <details>
    app      → screenshot first, "Open the app" link in the nav row, Quick start = how to use it
    monorepo → add "This repo" table near the end
-->

<!-- Wordmark logo (the name is in the art): put it inside the H1, so the name appears once. -->
<h1 align="center">
  <a href="{{WEBSITE_URL}}">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="{{LOGO_DARK_PATH}}">
      <img alt="{{NAME}}" src="{{LOGO_LIGHT_PATH}}" height="64">
    </picture>
  </a>
</h1>
<!-- Symbol-only logo instead: show it above, then the name as text.
<p align="center"><img alt="" src="{{MARK_PATH}}" height="96"></p>
<h1 align="center">{{NAME}}</h1>
-->

<p align="center">
  {{TAGLINE: one sentence, category noun + what makes it different. Same text as the repo's About.}}
</p>

<p align="center">
  <!-- 3 to 6 live badges, each linked to what it reports. Delete the ones that don't apply. -->
  <a href="{{REGISTRY_URL}}"><img src="https://img.shields.io/npm/v/{{PACKAGE}}" alt="npm version"></a>
  <a href="https://github.com/{{OWNER}}/{{REPO}}/actions/workflows/{{CI_WORKFLOW}}.yml"><img src="https://github.com/{{OWNER}}/{{REPO}}/actions/workflows/{{CI_WORKFLOW}}.yml/badge.svg?branch={{DEFAULT_BRANCH}}" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/{{OWNER}}/{{REPO}}" alt="License: {{LICENSE}}"></a>
  <!-- OPTIONAL: downloads, runtime support, chat -->
  <!-- <a href="{{REGISTRY_URL}}"><img src="https://img.shields.io/npm/dm/{{PACKAGE}}" alt="npm downloads per month"></a> -->
</p>

<p align="center">
  <a href="{{DOCS_URL}}">Docs</a> ·
  <a href="{{EXAMPLES_OR_APP_URL}}">{{Examples | Open the app}}</a> ·
  <a href="{{CHANGELOG_URL}}">Changelog</a> ·
  <a href="https://github.com/{{OWNER}}/{{REPO}}/discussions">Discussions</a>
</p>

<!-- OPTIONAL status note. Only if the project isn't plainly "maintained and stable". -->
> [!NOTE]
> {{STATUS: e.g. "Beta: the API may change before 1.0. Pin a version."}}

<p align="center">
  <img src="{{DEMO_PATH}}" alt="{{What the image shows, in one sentence}}" width="720">
</p>
<p align="center"><sub>{{CAPTION: what is shown, and for any numbers, how they were measured}}</sub></p>

{{WHAT_AND_WHY: 2 to 4 sentences for someone who has never met the problem. What it does, for whom, and why it exists. If it replaces something, name it.}}

- **{{Capability}}**: {{verifiable detail, linked to docs}}
- **{{Capability}}**: {{verifiable detail}}
- **{{Capability}}**: {{verifiable detail}}
<!-- 3 to 7 bullets. Numbers and nouns, not adjectives. -->

## Quick start

{{REQUIREMENTS: runtime versions, OS, browser support. One line.}}

```bash
{{INSTALL_COMMAND}}
```

<!-- OPTIONAL: more install paths, folded -->
<details>
<summary>Other ways to install</summary>

```bash
{{ALT_INSTALL}}
```

</details>

```{{LANG}}
{{SMALLEST_COMPLETE_EXAMPLE: runs as pasted, imports included}}
```

{{WHAT_YOU_SHOULD_SEE: the output, or one sentence describing it}}

Next: [{{Getting started}}]({{DOCS_URL}}) · [{{Options / CLI reference}}]({{REFERENCE_URL}}) · [{{Examples}}]({{EXAMPLES_URL}})

<!-- OPTIONAL: Proof. Keep only if you have numbers you can reproduce. -->
## How it compares

{{CONDITIONS: input, hardware, versions, one run or median of N}} ([method]({{METHOD_URL}})):

| | {{NAME}} | {{ALTERNATIVE}} |
| --- | --- | --- |
| {{Metric}} | {{value}} | {{value}} |

{{FAIR_NOTE: what the alternative does well, and when to pick it instead.}}

<!-- OPTIONAL but recommended -->
## Limits

- {{What it doesn't do, or does poorly, and what to use instead}}

## Docs

- [{{Page}}]({{URL}}): {{what it answers}}
- [{{Page}}]({{URL}}): {{what it answers}}
- [Changelog]({{CHANGELOG_URL}}) · [Roadmap]({{ROADMAP_URL}})

<!-- OPTIONAL: monorepo map -->
## This repo

| Path | What |
| --- | --- |
| `{{path}}` | {{what}} |

## Contributing

{{ONE_LINE: what kinds of contributions are welcome}}

```bash
git clone https://github.com/{{OWNER}}/{{REPO}}
cd {{REPO}}
{{INSTALL_DEPS}}
{{TEST_COMMAND}}
```

[CONTRIBUTING.md](CONTRIBUTING.md) has the rest. Questions go to
[Discussions](https://github.com/{{OWNER}}/{{REPO}}/discussions); bugs to
[issues](https://github.com/{{OWNER}}/{{REPO}}/issues/new/choose).

<!-- OPTIONAL: only if true and checked against the code -->
## Privacy

{{PRIVACY: what is collected and how to turn it off, or "Collects nothing; runs entirely on your machine."}}

## Security

Report vulnerabilities privately: see [SECURITY.md](SECURITY.md).

<!-- OPTIONAL -->
## Support

{{FUNDING_LINE: one sentence and a link}}

## License

{{LICENSE_SPDX}}, © {{YEAR}} {{HOLDER}}. {{EXCEPTIONS: brand assets, vendored code, models, with their licenses}}
{{CREDITS: projects this builds on or learned from}}
