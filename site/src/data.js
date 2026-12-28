/**
 * Words and pictures the Front Door pages share. Every number here comes from
 * the plugin's own research (skills/readme/references/research.md, sampled
 * 2026-12-05); every loop was rendered by its media skill from the scenes in
 * .github/readme/, and every checker line is a message it really prints, some shortened.
 */
import PAGES from './pages.json'
import plugin from '../../.claude-plugin/plugin.json'

/** The plugin's own version, so the site can't fall behind it. */
export const VERSION = plugin.version
export const REPO = 'https://github.com/mtblck/front-door'
export const KOFI = 'https://ko-fi.com/mtblck'
const BLOB = `${REPO}/blob/main`

const IMG = '/skills/front-door/img'

export const pathOf = (key) => PAGES.find((p) => p.key === key).path

export const INSTALL = `/plugin marketplace add mtblck/front-door
/plugin install front-door@front-door`

/** Things to say once it's installed. */
export const ASKS = [
  'Make this README look professional',
  'Grade our README and fix what’s out of date',
  'Make GIFs of the main features',
  'Review our repo page',
  'Add a CONTRIBUTING guide and issue forms',
]

export const HERO = {
  src: `${IMG}/hero.webp`,
  // An 800 px copy for phones, so they don't download the 1600 px one.
  srcSet: `${IMG}/hero-800.webp 800w, ${IMG}/hero.webp 1600w`,
  // The doorway is at most 780 px wide (styles/doors.css, .fd-doorway).
  sizes: '(max-width: 820px) 100vw, 780px',
  w: 1600,
  h: 800,
  alt: 'A repo page drawn in outline: the README with its hero image, the About box with topics, and the community files, each labeled with the Front Door skill that covers it: readme, media, repo-page and community-files',
}

const loop = (key) => ({ video: `${IMG}/${key}.mp4`, poster: `${IMG}/${key}.webp`, w: 1280, h: 720 })

/** The four skills, in the order a visitor meets what they cover. */
export const SKILLS = [
  {
    key: 'readme',
    command: '/front-door:readme',
    line: 'Writes the README from a template drawn from 49 widely used projects, reviews yours the way a reviewer would, or audits it: a grade from A to F and a patch for whatever no longer matches the code.',
    covers: ['The first screen and hero block', 'Badges, install and quick start', 'Proof, limits and signs of life', 'GitHub mechanics: anchors, alerts, dark mode', 'Whether it still matches the code: names, versions, license, paths, flags'],
    reads: 'The README, the code, its manifests and workflows, and the repo files it points at',
    changes: 'The README, in a draft pull request; audit hands over one patch with the grade before and after',
    run: 'Run it, add review to report only, audit for a grade and a patch, or sync after code changes:',
    check: 'node skills/readme/scripts/check-readme.mjs README.md',
    output: `error placeholder   L3    Unfilled template placeholder
error broken-image  L7    Image not found: missing.png
error broken-link   L11   Link target not found: docs/setup.md
warn  h1                  2 H1s (lines 1, 3); keep one
warn  badges        L9    Star-count badge: GitHub already shows stars
info  wording       L5    "blazing": replace with a fact or a number`,
    audit: {
      check: 'node skills/readme/scripts/audit-readme.mjs .',
      output: `README.md: grade C (71/100), 40 lines
  First screen       B   80   weight 25
  Length             B   80   weight 10
  Sections           A   95   weight 15
  Matches the code   F   40   weight 35
  Writing and proof  A  100   weight 15

Matches the code
   -15 L20   \`npm run deploy\`: no "deploy" script in package.json
   -15 L28   \`make serve\`, but no Makefile in packages/web
   -15 L29   \`node\` runs ./scripts/missing.mjs, which isn't in packages/web`,
    },
    ...loop('readme'),
    alt: 'A README is scanned and review notes appear in its margin for a missing image, a broken link and a vague word; each is fixed and checked off, and the README is stamped No findings',
  },
  {
    key: 'media',
    command: '/front-door:media',
    line: 'Makes the hero image and one short loop per feature: recorded from the running app with Playwright (signed in, private data blurred, in light, dark and phone variants), or drawn as an HTML scene in your brand. A README that already has images still gets told what to add: a loop for each feature when the hero is the only picture, motion where a still shows an action.',
    covers: ['A hero image that says what the project is', 'One loop per feature with something to see', 'What existing images leave out: a lone hero, stills of actions, features with no picture', 'Shot lists that wait for the page, sign in and blur private data, and fail when a mask can’t hold', 'Explainer scenes', 'Size, length, looping and alt text'],
    reads: 'The running app on localhost, or scenes in .github/readme/',
    changes: 'Images and GIFs in .github/readme/, and the README lines that show them',
    check: 'node skills/media/scripts/check-media.mjs .',
    output: `warn  length      L47   media/long.gif runs 12.0 s; keep a loop under 10 s, one feature each
warn  loop        L47   media/long.gif plays once and stops; render it to loop
warn  alt         L47   media/long.gif has no alt text; say what it shows
info  one-image   L5    One picture for 6 features ("Arrange", "Crop", "Scan" and 3 more); a short loop under each shows it working`,
    ...loop('media'),
    alt: 'A pipeline: lines of a scene file light up, a film strip of frames rolls through render.mjs, and the finished loop starts playing in an empty image slot in a README',
  },
  {
    key: 'repo-page',
    command: '/front-door:repo-page',
    line: 'Checks the About text, website, topics, social preview, latest release, community files and npm, PyPI or crates.io page against the README.',
    covers: ['About text and website', 'Topics and the social preview', 'Releases', 'Package manifests and registry pages'],
    reads: 'The repo, plus JSON you save from GitHub’s API',
    changes: 'Nothing on its own: it proposes the About text, topics and preview',
    check: 'node skills/repo-page/scripts/check-repo-page.mjs . --github /tmp/gh',
    output: `error about          The About description is empty: search results and link previews show nothing
warn  topics         No topics: they are how people browse GitHub by subject
info  release        No releases: the sidebar shows no version or date`,
    ...loop('repo-page'),
    alt: 'A repo page with an empty About box: an arrow carries the README’s tagline into it, the website and topics json, formatter and cli appear, and the checker’s error changes to No findings',
  },
  {
    key: 'community-files',
    command: '/front-door:community-files',
    line: 'Writes or reviews CONTRIBUTING, SECURITY, the code of conduct, issue forms and the PR template from the repo’s own commands and contacts.',
    covers: ['CONTRIBUTING and SUPPORT', 'SECURITY, with a private way to report', 'The code of conduct', 'Issue forms and the PR template'],
    reads: 'The repo alone: its scripts, contacts and workflows',
    changes: 'Community files, in a draft pull request',
    check: 'node skills/community-files/scripts/check-community-files.mjs .',
    output: `error placeholder      CODE_OF_CONDUCT.md: Unfilled placeholder [INSERT CONTACT METHOD]
warn  security-public  SECURITY.md: Seems to send reports to public issues
warn  command          CONTRIBUTING.md: Runs "npm run dev", but package.json has no "dev" script`,
    ...loop('community-files'),
    alt: 'Six dashed tiles on green, each naming a community file and what is wrong with it, fill in one by one with check marks while a community standards bar fills to the end',
  },
]

/** What every skill promises, whichever one runs. */
export const PROMISES = [
  ['Review first', 'Every skill has a review mode that ranks findings by what a visitor notices first and changes nothing.'],
  ['Facts only', 'Every claim traces to the code, a doc or a measurement with its method. No invented users, benchmarks or download counts.'],
  ['Asks before going public', 'README changes go in a draft pull request. About text, topics and the social preview are proposed, not changed.'],
  ['Checkers without Claude', 'Node 18+, zero dependencies, local files only. Each exits 1 on an error, so it can run in CI.'],
]

export const SAMPLE_DATE = '2026-12-05'

/** The headline counts, of 49 READMEs. */
export const STATS = [
  { n: '48', of: '/49', label: 'had at least one image' },
  { n: '35', of: '/49', label: 'opened with a centered hero block' },
  { n: '47', of: '', label: 'was the median line of the first code block' },
  { n: '9', of: '/49', label: 'used an animated GIF, nearly all terminal or UI tools' },
]

/** The rest of the table in research.md. */
export const MORE_STATS = [
  ['Light and dark variants of an image', '21 of 49'],
  ['Badges in the first 60 lines', '40 of 49, median 4, most 11'],
  ['An install, getting started or usage heading', '34 of 49'],
  ['A Contributing heading', '28 of 49'],
  ['A License heading', '18 of 49'],
  ['A video link or embed', '10 of 49'],
  ['A hand-written table of contents', '4, all over 400 lines'],
  ['Median length', '165 lines (shortest: shadcn/ui, 17)'],
]

/** The sample, by kind. Named in research.md. */
export const SAMPLE = [
  ['CLIs and terminal tools', ['ripgrep', 'bat', 'fzf', 'jq', 'GitHub CLI', 'gum', 'Bubble Tea', 'lazygit', 'zoxide', 'Starship', 'HTTPie', 'Rich']],
  ['Build tools, runtimes, package managers', ['Vite', 'esbuild', 'Bun', 'Deno', 'uv', 'Ruff', 'Biome', 'Prettier', 'pnpm', 'Vitest', 'Playwright']],
  ['Libraries and frameworks', ['Next.js', 'Astro', 'Svelte', 'Tailwind CSS', 'Zod', 'Zustand', 'TanStack Query', 'React Hook Form', 'date-fns', 'Motion', 'Hono', 'Drizzle', 'FastAPI', 'Pydantic', 'execa', 'shadcn/ui', 'tldraw']],
  ['Apps and platforms', ['Excalidraw', 'Immich', 'LocalSend', 'Hoppscotch', 'Supabase', 'Ollama', 'llama.cpp', 'Zed']],
  ['A direct neighbor', ['VTracer']],
]

/** Patterns worth copying, each with who does it. From research.md. */
export const PATTERNS = [
  ['One sentence that names the category and the difference', 'uv: “An extremely fast Python package and project manager, written in Rust.” The noun phrase says what shelf it goes on before any adjective.'],
  ['Proof right under the claim', 'uv and esbuild put a benchmark chart right after the tagline, say what was measured, and link the method.'],
  ['A nav row of four or five links', 'esbuild, tldraw and Bun turn the README into a front door instead of the whole house.'],
  ['Short README, real docs elsewhere', 'Tailwind, Svelte, esbuild, Vite and shadcn/ui are under 70 lines and send readers to a docs site.'],
  ['Honest scope', 'ripgrep has “Why shouldn’t I use ripgrep?” Saying where a tool is the wrong choice makes the rest believable.'],
  ['Dark mode handled', 'Vite, esbuild, execa, uv and tldraw ship light and dark logos through <picture>, so a black wordmark doesn’t vanish.'],
]

export const AVOID = [
  ['Sponsor walls before the description', 'A new project spends its first screen on someone else’s brand.'],
  ['Static badges that assert a quality', 'A badge should report a live fact from a service, not read “speed: fast”.'],
  ['Star-count badges', 'GitHub already shows stars, and they look thin on a young repo.'],
  ['Unexplained numbers', 'Every top project that quoted a speed-up linked its method.'],
]

export const LIMITS = [
  'The sample is a December 2026 snapshot of popular, mostly developer-facing projects. It shows what established projects do, not what converts best.',
  'The checkers read Markdown and TOML with regular expressions, not full parsers, and fetch nothing: GitHub facts come from JSON you save first.',
  'media can capture only what Claude can open: the project running locally, or a site the network allows. Its redaction finds emails and common token formats, not names, street addresses or anything inside an image; mask those by selector.',
  'They can’t see the rendered page. Look at the README on GitHub in light and dark themes and at phone width before you merge.',
]

export const DOCS = [
  { label: 'Read me', href: `${REPO}#readme` },
  { label: 'The README rules', href: `${BLOB}/skills/readme/references/guidelines.md` },
  { label: 'The research', href: `${BLOB}/skills/readme/references/research.md` },
  { label: 'The README template', href: `${BLOB}/skills/readme/templates/README.md` },
  { label: 'Changelog', href: `${BLOB}/CHANGELOG.md` },
]

export const RESEARCH_MD = `${BLOB}/skills/readme/references/research.md`
export const GUIDELINES_MD = `${BLOB}/skills/readme/references/guidelines.md`
