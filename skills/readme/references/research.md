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

## Platform docs behind section 12

Read on 2026-12-06. These are what the platforms document, not sample counts.

- **GitHub community profile:** [REST API endpoints for community
  metrics](https://docs.github.com/en/rest/metrics/community).
  `GET /repos/{owner}/{repo}/community/profile` returns `health_percentage`,
  `description`, `documentation` and a `files` object covering code of
  conduct, contributing, issue template, PR template, license and README. The
  repository can't be a fork.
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
