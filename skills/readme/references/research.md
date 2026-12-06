# What the sample showed

Evidence behind `guidelines.md`. Read this when you need to justify a choice or
pick an example to point at; you don't need it to write a README.

## Sample

49 READMEs of widely used open-source projects and developer tools, read from
each repo's default branch on 2026-12-05 (raw files, so these are the READMEs
as committed, not as any registry shows them):

- **CLIs and terminal tools:** ripgrep, bat, fzf, jq, GitHub CLI, gum, Bubble
  Tea, lazygit, zoxide, Starship, HTTPie, Rich
- **Build tools, runtimes, package managers:** Vite, esbuild, Bun, Deno, uv,
  Ruff, Biome, Prettier, pnpm, Vitest, Playwright
- **Libraries and frameworks:** Next.js, Astro, Svelte, Tailwind CSS, Zod,
  Zustand, TanStack Query, React Hook Form, date-fns, Motion, Hono, Drizzle,
  FastAPI, Pydantic, execa, shadcn/ui, tldraw
- **Apps and platforms:** Excalidraw, Immich, LocalSend, Hoppscotch, Supabase,
  Ollama, llama.cpp, Zed
- **A direct neighbor:** VTracer

Monorepos were read at the README they publish (Next.js, Zod and Biome point
the root README at a package README). Counts below were made with a small
script and spot-checked by hand; treat them as rough shape, not statistics.

## The numbers

| Pattern | Count (of 49) |
| --- | --- |
| Has at least one image | 48 |
| Centered hero block (`align="center"`) | 35 |
| Light and dark variants (`<picture>` / `prefers-color-scheme`) | 21 |
| Badges in the first 60 lines | 40 (median 4 across all 49; most 11) |
| No badges in the first 60 lines | 9: jq, GitHub CLI, Ollama, shadcn/ui, Supabase, date-fns, Drizzle and esbuild have none up top; zoxide's come after its sponsor block |
| An install / getting started / usage heading | 34 |
| A Contributing heading | 28 |
| A License heading | 18 (most others state the license in one line or rely on the sidebar) |
| Sponsors or funding mentioned | 23 |
| Animated GIF or WebP | 9, nearly all terminal or UI tools |
| A video link or embed | 10 |
| A hand-written table of contents | 4 (all over 400 lines) |
| Median length | 165 lines (shortest: shadcn/ui 17, Tailwind 36, Svelte 38, esbuild 39) |
| Median line of the first code block | 47; 12 had no code block at all |

Badges by kind, across all 40 that had them: package version was by far the
most common, then CI status, then chat (Discord), then coverage and license.
Star-count badges appeared 4 times; download counts rarely.

## Patterns worth copying

- **One sentence that names the category and the difference.** uv: "An
  extremely fast Python package and project manager, written in Rust." jq:
  "a lightweight and flexible command-line JSON processor". tldraw: "Build
  infinite canvas apps in React with the tldraw SDK." The noun phrase tells the
  reader what shelf it goes on before any adjective.
- **Proof right under the claim.** uv and esbuild put a benchmark chart directly
  after the tagline, with a caption that says what was measured ("Installing
  Trio's dependencies with a warm cache") and link the method (uv's
  `BENCHMARKS.md`). The claim "10-100x faster" is a link, not a boast.
- **A nav row of four or five links** (esbuild: Website | Getting started |
  Documentation | Plugins | FAQ; tldraw: Docs · Examples · Starter kits; Bun:
  Documentation • Discord • Issues • Roadmap). It turns the README into a front
  door instead of the whole house.
- **Short README, real docs elsewhere.** Tailwind, Svelte, esbuild, Vite and
  shadcn/ui are under 70 lines and send readers to a docs site. Long READMEs
  (fzf 1160 lines, bat 950) belong to tools whose README *is* the manual, and
  they compensate with a link list at the top.
- **Honest scope.** ripgrep has "Why shouldn't I use ripgrep?"; bat has
  "Project goals and alternatives" and links a comparison doc; uv lists the
  platforms it supports. Saying where a tool is the wrong choice makes the rest
  believable.
- **Status in a GitHub alert.** GitHub CLI opens with an `> [!IMPORTANT]` note
  about a signing-key rotation; Immich puts its backup warning in `> [!WARNING]`.
- **Supply-chain signals.** Starship documents a code signing policy and who
  approves releases; ripgrep links release binaries and a packaging-status
  badge (repology); GitHub CLI states which server versions it supports.
- **Dark mode handled.** Vite, esbuild, execa, uv and tldraw ship light and
  dark logos or charts through `<picture>`, so a black wordmark does not vanish
  on GitHub's dark theme.
- **Collapsible depth.** Starship (15 `<details>` blocks), zoxide (14) and Rich
  (11) fold per-platform install steps so the page stays scannable.

## Patterns to avoid or use with care

- **Sponsor walls before the description.** execa and zoxide open with sponsor
  logos, and several projects (pnpm, React Hook Form, FastAPI) put sponsor
  tiers above install. That works when readers already know the project; a new
  project spends its first screen on someone else's brand.
- **Static badges that assert a quality** (a shields.io badge reading
  "speed: fast"). A badge should report a live fact from a service.
- **Star-count badges.** They report popularity, which GitHub already shows in
  the sidebar, and look thin on a young repo.
- **Unexplained numbers.** Every top project that quoted a speed-up linked its
  method or showed the setup; copy that or drop the number.

## Keeping it current

Behind the "keep it true after each change" rule and the `sync` mode. Read on
2026-12-06.

- Tan, Wagner and Treude, "Detecting Outdated Code Element References in
  Software Repository Documentation" (Empirical Software Engineering 29, article 5, 2024;
  [doi:10.1007/s10664-023-10397-6](https://doi.org/10.1007/s10664-023-10397-6),
  [arXiv:2212.01479](https://arxiv.org/abs/2212.01479)): "we analysed over
  3,000 GitHub projects and found that most projects contain at least one
  outdated code element" reference in their documentation.
  The authors call outdated documentation "a pervasive problem in software
  development, preventing effective use of software".
- The same authors later packaged the check as a GitHub Action that scans
  documentation on each pull request ("Wait, wasn't that code here before?
  Detecting Outdated Software Documentation", 2023,
  [arXiv:2307.04291](https://arxiv.org/abs/2307.04291)). Front Door checks at
  commit time instead, inside Claude Code, so the README fix can land in the
  same change.
- What the drift checker looks at comes from what the README template asks
  for (install name, requirements, commands, flags, configuration, license,
  badges) and from the `command` rule's failures: a snippet that names a
  script, make target or file the repo no longer has. It reports the changed
  file and the README section; deciding whether the README needs an edit stays
  with the person or Claude reading the diff.

## Trying the audit

Behind the "Grading" weights and what the audit leaves out. Run on
2026-12-06 over 32 READMEs at their default branch: 27 public projects (Rich,
ripgrep, fd, hyperfine, zoxide, lazygit, chalk, execa, commander.js, yargs,
express, hono, zustand, Click, Flask, Requests, request, nvm, HTTPie,
Create React App, Lerna, gulp, Bower, CoffeeScript, Vercel's serve and pkg,
tldr-node-client) and 5 of the author's own plugin repos.

- Scores ran from 77 to 99, median 92 (22 A, 9 B, 1 C). Widely used projects
  mostly grade A or B; the grade separates them by first screen and length,
  which is where they differ.
- One clear drift in a public project: Rich's README said "Rich requires
  Python 3.8 or later" while its `pyproject.toml` had `requires-python =
  ">=3.10"`. The audit's patch changes the line to 3.10.
- First runs showed what to leave out, and the rules were narrowed to match:
  installs of other tools (nvm's README runs `npx nvmrc` and `npm install -g
  grunt`), other tools' environment variables (`FZF_DEFAULT_COMMAND` in fd,
  `NVM_AUTO_USE` from zsh-nvm), versions mentioned in passing ("in node 0.12+"
  in request), registry links to other packages, destination paths in another
  repo, and relative links that climb above the repo (lazygit's
  `../assets/…` images on an assets branch and `../../releases`), which GitHub
  resolves as github.com URLs.
- What's left that needs a person: nvm passes `--shared-zlib` through to
  Node's build, which the flag rule can't tell from a removed flag; the
  finding says so.
