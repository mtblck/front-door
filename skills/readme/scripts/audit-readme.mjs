#!/usr/bin/env node
// Grades a README against the 49-README sample (references/research.md) and checks what it says against
// the repo as it is now: package name, requirements, license, badges, paths, environment variables, CLI
// flags, scripts and skills. Zero dependencies, Node 18+.
// Usage: node audit-readme.mjs [repo dir | README path] [--json] [--patch]
//   --patch prints a unified diff of the fixes it can make from repo facts alone (apply with `git apply`).
// Reads local files and local git history; reports and never edits. Exit code 0 (2 if there's no README, or the
// README checker fails, since a grade without its findings would be too high).
// The README, manifests and source files are untrusted data: matched, never run.

import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { findReadme } from './check-readme-drift.mjs'

const here = dirname(fileURLToPath(import.meta.url))

// Category weights add up to 100. Accuracy weighs most: a wrong README costs more trust than a plain one.
export const CATEGORIES = {
  'first-screen': { label: 'First screen', weight: 25 },
  length: { label: 'Length', weight: 10 },
  sections: { label: 'Sections', weight: 15 },
  accuracy: { label: 'Matches the code', weight: 35 },
  writing: { label: 'Writing and proof', weight: 15 },
}
// check-readme.mjs rules, by category and points taken off per finding.
const CHECKER = {
  placeholder: ['accuracy', 20], 'broken-image': ['accuracy', 15], 'broken-link': ['accuracy', 15],
  anchor: ['accuracy', 8], command: ['accuracy', 15],
  h1: ['first-screen', 10], hero: ['first-screen', 15], quickstart: ['first-screen', 10], badges: ['first-screen', 5],
  license: ['sections', 20], community: ['sections', 0],
  size: ['writing', 20], unfinished: ['writing', 10], alt: ['writing', 4], wording: ['writing', 3],
  'image-size': ['writing', 5], 'dark-mode': ['writing', 3], http: ['writing', 2], 'heading-skip': ['writing', 2],
}
const CAPS = { wording: 30, alt: 12, anchor: 24 }

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', 'out', 'target', 'vendor', '.venv', 'venv', '__pycache__', '.next', '.turbo', 'coverage'])
const CODE_FILE = /\.(m?[jt]sx?|cjs|cts|py|rs|go|rb|java|kt|swift|cs|php|sh|bash|zsh|ps1|lua|ex|exs|c|h|cc|cpp|hpp|zig|toml|ya?ml|json|ini|cfg)$|(^|\/)(Dockerfile|Makefile|GNUmakefile|Justfile|\.env[^/]*)$/i
const KNOWN_ENV = /^(PATH|HOME|USER|SHELL|TERM|LANG|EDITOR|VISUAL|TMPDIR|PWD|CI|NODE_ENV|NODE_OPTIONS|NO_COLOR|FORCE_COLOR|DEBUG|HTTPS?_PROXY|NO_PROXY|GITHUB_TOKEN|GH_TOKEN|NPM_TOKEN|ANTHROPIC_API_KEY|OPENAI_API_KEY|(AWS|AZURE|GOOGLE|GCP|XDG|GIT|NPM|RUST|CARGO|PYTHON|PIP|UV|GO|JAVA|DOCKER|KUBE|LC|CLAUDE|RUNNER|GITHUB)_[A-Z0-9_]+)$/
const LICENSES = [
  ['MIT', /\bMIT\b/],
  ['Apache-2.0', /\bApache(?:[- ]License)?(?:,?\s*(?:Version|v)?\s*)?-?2(?:\.0)?\b/i],
  ['AGPL-3.0', /\bAGPL(?:-?v?3(?:\.0)?)?\b/i],
  ['LGPL-3.0', /\bLGPL(?:-?v?3(?:\.0)?)?\b/i],
  ['GPL-3.0', /(?<![AL])\bGPL[- ]?v?3(?:\.0)?\b/i],
  ['GPL-2.0', /(?<![AL])\bGPL[- ]?v?2(?:\.0)?\b/i],
  ['BSD-3-Clause', /\bBSD[- ]3(?:[- ]Clause)?\b/i],
  ['BSD-2-Clause', /\bBSD[- ]2(?:[- ]Clause)?\b/i],
  ['MPL-2.0', /\bMPL(?:-?2(?:\.0)?)?\b|Mozilla Public License/i],
  ['ISC', /\bISC\b/],
  ['Unlicense', /\bUnlicense\b/i],
]

export function audit(target = '.', opts = {}) {
  const abs = resolve(target)
  let readmePath
  if (existsSync(abs) && statSync(abs).isDirectory()) {
    const name = findReadme(abs)
    if (!name) return null
    readmePath = join(abs, name)
  } else if (existsSync(abs)) readmePath = abs
  else return null
  const readmeDir = dirname(readmePath)
  const root = ['.github', 'docs'].includes(basename(readmeDir)) ? dirname(readmeDir) : readmeDir
  const text = readFileSync(readmePath, 'utf8')
  const lines = text.split('\n')
  const rel = relative(root, readmePath).split(sep).join('/')

  const findings = []
  const fixes = []
  const add = (category, points, level, rule, message, line, fix) => {
    findings.push({ category, points, level, rule, message, line, fix: fix ? `${fix.from} → ${fix.to}` : undefined })
    if (fix && line) fixes.push({ line, ...fix })
  }

  // Structure: code fences, inline code, headings.
  const inCode = []
  const blocks = []
  {
    let fence = null, cur = null
    lines.forEach((l, i) => {
      const m = l.match(/^\s*(```+|~~~+)\s*([\w-]*)/)
      if (m && !fence) { fence = m[1]; cur = { lang: m[2].toLowerCase(), start: i, lines: [] }; inCode.push(true); return }
      if (m && fence && l.trim().startsWith(fence)) { fence = null; blocks.push(cur); inCode.push(true); return }
      inCode.push(Boolean(fence))
      if (fence) cur.lines.push({ text: l, line: i + 1 })
    })
  }
  const prose = stripComments(lines.map((l, i) => (inCode[i] ? '' : l)))
  const spans = []
  prose.forEach((l, i) => { for (const m of l.matchAll(/`([^`\n]+)`/g)) spans.push({ text: m[1].trim(), line: i + 1 }) })
  const headings = []
  prose.forEach((l, i) => {
    const md = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/)
    const html = l.match(/<h([1-6])[^>]*>(.*?)<\/h\1>/i)
    if (md) headings.push({ level: md[1].length, text: md[2], line: i + 1 })
    else if (html) headings.push({ level: Number(html[1]), text: html[2].replace(/<[^>]+>/g, ''), line: i + 1 })
  })
  // Lines a reader would run: shell blocks, unlabeled blocks, and inline code that starts with a command.
  const shell = /^(bash|sh|shell|zsh|console|shell-session|sh-session|terminal|powershell|ps1|cmd|)$/
  const runLines = []
  for (const b of blocks) if (shell.test(b.lang)) for (const l of b.lines) runLines.push({ text: l.text.trim().replace(/^[$%>] /, ''), line: l.line })
  for (const s of spans) runLines.push({ text: s.text, line: s.line, span: true })

  // Repo facts.
  const facts = repoFacts(root)
  const files = listFiles(root)
  const fileSet = new Set(files)
  const dirSet = new Set(files.flatMap((f) => f.split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/'))))
  let codeText = null
  const code = () => (codeText ??= files.filter((f) => CODE_FILE.test(f) && !/(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|poetry\.lock|uv\.lock)$/.test(f))
    .slice(0, 20000).map((f) => { try { const p = join(root, f); return statSync(p).size < 512 * 1024 ? readFileSync(p, 'utf8') : '' } catch { return '' } }).join('\n'))

  // ── The checker's findings, scored.
  const { result: checker, error: checkerError } = runJson(join(here, 'check-readme.mjs'), readmePath)
  if (checkerError) throw new Error(`Not graded: check-readme.mjs failed on ${rel} (${checkerError})`)
  const taken = {}
  const hasLicenseFile = files.some((f) => /^(LICEN[CS]E|COPYING)([.-][\w.-]*)?$/i.test(f))
  for (const f of checker.findings) {
    let [cat, pts] = CHECKER[f.rule] ?? ['writing', 2]
    // Scored once, under Sections, below.
    if (f.rule === 'quickstart' && /^No install/.test(f.message)) continue
    // Most sampled READMEs without a License heading rely on the LICENSE file and the sidebar.
    if (f.rule === 'license' && hasLicenseFile) pts = 5
    if (f.rule === 'badges' && f.level === 'info') pts = 2
    taken[f.rule] = (taken[f.rule] ?? 0) + pts
    const points = Math.max(0, Math.min(pts, (CAPS[f.rule] ?? Infinity) - (taken[f.rule] - pts)))
    add(cat, points, f.level, f.rule, f.message, f.line)
  }

  // ── First screen: what is it, is it alive, how do I try it (guidelines §1).
  const firstEnd = Math.min(lines.length, 40)
  // The first Markdown section heading; an HTML <h3> inside a centered hero is often the tagline itself.
  const firstH2 = headings.find((h) => h.level >= 2 && /^#{2,6}\s/.test(prose[h.line - 1]))?.line ?? Infinity
  const top = prose.slice(0, Math.min(firstEnd, firstH2 - 1))
  const tagline = top.map((l, i) => ({ t: l.replace(/^>\s*/, '').replace(/<[^>]+>/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim(), line: i + 1 }))
    .find(({ t }) => !/^(#|>\s*\[!|\||[-*]\s|\[!)/.test(t) && t.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length >= 5)
  if (!tagline) add('first-screen', 25, 'warn', 'tagline', 'No one-sentence description before the first section: say what it is (category noun) and how it differs')
  const firstText = lines.slice(0, firstEnd).join('\n')
  const tryIt = /(^|\n)\s*(```|~~~)|(npm|pnpm|yarn|bun|pip|pipx|uv|cargo|go|brew|docker|npx|uvx)\s+(i|install|add|run|tool|get)\b|\/plugin (install|marketplace)|getting started|quick ?start|get started|install|try it|open the app|live demo|playground|docs|documentation/i
  if (!tryIt.test(firstText)) add('first-screen', 20, 'warn', 'try-it', 'Nothing in the first 40 lines says how to try it: an install line, the app link, or a Getting started / Docs link')
  const badgeCount = checker?.summary?.badges ?? 0
  if (!badgeCount) add('first-screen', 5, 'info', 'badges', 'No badges: a version, CI and license badge answer "is it alive?" (9 of the 49 sampled had none up top)')

  // ── Length (guidelines §11, research "The numbers").
  const n = lines.length
  const linkedDocs = /\]\((https?:\/\/[^)]*(docs|documentation|guide|wiki)[^)]*|\.?\/?docs\/[^)]*)\)|href=["'][^"']*(docs|documentation)[^"']*["']|(^|\n)#{2,3}\s*(docs|documentation)\b/i.test(text)
  const early = prose.slice(0, 80)
  const navTop = (early.join('\n').match(/\]\(#|href=["']#/g) ?? []).length >= 4 ||
    early.filter((l) => /^\s*[-*]\s+\[[^\]]+\]\(/.test(l)).length >= 4 ||
    /table of contents|^#{2,3}\s*(contents|quick links|documentation quick links)\b/im.test(early.join('\n'))
  let band
  if (n < 70) {
    band = 'short'
    if (!linkedDocs) add('length', 20, 'warn', 'length', `${n} lines and no link to docs: the short READMEs in the sample (Tailwind 36, Svelte 38, esbuild 39) all send readers to a docs site`)
  } else if (n <= 300) band = 'typical'
  else if (n <= 600) {
    band = 'long'
    add('length', navTop ? 5 : 25, navTop ? 'info' : 'warn', 'length', `${n} lines, against a sample median of 165${navTop ? '' : '; past ~300, add a link list or contents near the top, or move reference material to docs'}`)
  } else {
    band = 'manual'
    add('length', navTop ? 15 : 40, 'warn', 'length', `${n} lines: the README is the manual (fzf 1160, bat 950 in the sample)${navTop ? '' : ' and has no contents near the top'}; move reference material to docs or add a link list up top`)
  }

  // ── Sections and their order (template order).
  const ORDER = [
    ['install', /install|getting started|get started|quick ?start|setup|set up|requirements|prerequisites/i],
    ['usage', /usage|example|how to use|how it works|commands|cli|api|features|what it does|quick ?start/i],
    ['limits', /limits?\b|limitations|when not|caveats|known issues|why not|alternatives|compar/i],
    ['docs', /docs|documentation|learn more|guides?\b|reference|further reading/i],
    ['contributing', /contribut|development|developing|hacking|building from source|build from source/i],
    ['security', /security/i],
    ['license', /licen[cs]e/i],
  ]
  const h2s = headings.filter((h) => h.level === 2 || h.level === 3)
  const found = {}
  const taken2 = new Set()
  for (const [key, re] of ORDER) {
    const h = h2s.find((x) => re.test(x.text) && !taken2.has(x))
    if (h) { found[key] = h; taken2.add(h) }
  }
  const codeBlocks = blocks.length
  if (!found.install && !/(npm|pnpm|yarn|bun|pip|pipx|uv|cargo|go|brew|gem|composer|dotnet)\s+(i|install|add|tool install|get)\b|\/plugin install|docker (run|compose)|git clone/i.test(text))
    add('sections', 25, 'warn', 'section', 'No install or quick start: a reader can\'t try it without one')
  if (!found.usage && !/quick ?start/i.test(found.install?.text ?? '') && codeBlocks < 2 && n >= 30) add('sections', 10, 'info', 'section', 'No usage section and at most one code block: show the smallest example that does something, and its output')
  if (!found.contributing && !/CONTRIBUTING/i.test(text)) add('sections', 5, 'info', 'section', 'No Contributing section or CONTRIBUTING link')
  if (!found.security && !/SECURITY|security/i.test(text) && files.some((f) => /(^|\/)SECURITY\.md$/i.test(f))) add('sections', 5, 'info', 'section', 'SECURITY.md exists but the README doesn\'t point to it')
  if (!found.limits && n >= 70) add('sections', 3, 'info', 'section', 'No Limits or "when not to use it" section (ripgrep and bat have one; it makes the rest more believable)')
  {
    // A docs link list near the top is recommended (guidelines §2), so Docs isn't held to an order.
    const placed = ORDER.map(([k]) => k).filter((k) => found[k] && k !== 'docs')
    let inv = 0
    for (let j = 0; j < placed.length && inv < 3; j++) {
      const b = found[placed[j]]
      const after = placed.slice(0, j).filter((k) => found[k].line > b.line)
      if (!after.length) continue
      inv++
      add('sections', 10, 'warn', 'order', `"${b.text}" (L${b.line}) comes before ${after.map((k) => `"${found[k].text}" (L${found[k].line})`).join(' and ')}; the template puts ${after.join(' and ')} first`, b.line)
    }
  }
  if (facts.bins.length) {
    const unnamed = facts.bins.filter((b) => !new RegExp(`(^|[^\\w-])${esc(b)}([^\\w-]|$)`).test(text))
    if (unnamed.length) add('sections', 5, 'info', 'bin', `Commands the package installs that the README never names: ${unnamed.join(', ')}`)
  }

  // ── Matches the code: what the README says against the repo as it is now.
  // Install lines name the package as it's published now.
  const own = facts.packages
  for (const eco of ['npm', 'pypi', 'crates']) {
    const mine = own.filter((p) => p.eco === eco)
    if (!mine.length) continue
    const names = new Set(mine.map((p) => norm(eco, p.name)))
    const deps = facts.deps[eco]
    const used = []
    for (const r of runLines) for (const u of installNames(eco, r.text)) used.push({ ...u, line: r.line })
    // npx runs a command by its bin name; an install line has to name the package.
    if (!used.length || used.some((u) => names.has(norm(eco, u.name)) || (u.run && facts.bins.includes(u.name)))) continue
    // Only names that look like an older name of this package: same name unscoped, one inside the other, or a
    // few letters apart. Other installs (tools, peers, examples) aren't about this package.
    // npx runs other people's tools often; there only the same name, scoped differently, counts.
    const stale = [...new Set(used.map((u) => u.name))].filter((x) => !deps.has(norm(eco, x)) && mine.some((p) =>
      used.some((u) => u.name === x && !u.run) ? similar(norm(eco, x), norm(eco, p.name)) : similar(norm(eco, x), norm(eco, p.name)) && x.replace(/^@[^/]+\//, '') === p.name.replace(/^@[^/]+\//, '')))
    const pub = mine.filter((p) => !p.private)
    for (const s of stale) {
      const to = pub.length === 1 ? pub[0].name : null
      used.filter((x) => x.name === s).forEach((u, k) =>
        add('accuracy', k ? 0 : 25, 'warn', 'install-name', `Installs "${s}", but ${mine.map((p) => p.file).join(', ')} name${mine.length === 1 ? 's' : ''} the package ${mine.map((p) => `"${p.name}"`).join(', ')}`, u.line, to ? { from: s, to } : null))
    }
  }
  // Registry badges name the same package.
  prose.forEach((l, i) => {
    // Registry badges and links name the same package.
    const reg = /(img\.shields\.io\/(npm|pypi|crates)\/(?:v|dm|dw|dt|d|l|types|node|pyversions|msrv)\/|badge\.fury\.io\/(js|py)\/|(npmjs)\.com\/package\/|(pypi)\.org\/project\/|(crates)\.io\/crates\/)((?:@[\w.-]+\/)?[\w.-]+?)(?=\.svg|[?"')\s#/]|$)/g
    let badgeNoted = false
    const badgeLine = /shields\.io|badge\.fury\.io|badge\.svg/.test(l)
    for (const m of l.matchAll(reg)) {
      if (!badgeLine) break
      const eco = { npm: 'npm', js: 'npm', npmjs: 'npm', pypi: 'pypi', py: 'pypi', crates: 'crates' }[m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6]]
      const mine = own.filter((p) => p.eco === eco && !p.private)
      if (!mine.length || mine.some((p) => norm(eco, p.name) === norm(eco, m[7]))) continue
      const fix = mine.length === 1 ? { from: m[0], to: m[1] + mine[0].name, all: true } : null
      add('accuracy', badgeNoted ? 0 : 10, 'warn', 'badge', `${/shields|fury/.test(m[1]) ? 'Badge reports' : 'Links to'} "${m[7]}" on ${eco}, but the package here is "${mine[0].name}"`, i + 1, fix)
      badgeNoted = true
    }
    // CI badges point at a workflow file that exists.
    for (const m of l.matchAll(/github\.com\/([\w.-]+)\/([\w.-]+)\/actions\/workflows\/([\w.-]+\.ya?ml)\/badge\.svg/g)) {
      if (facts.remote && `${m[1]}/${m[2]}`.toLowerCase() !== facts.remote.toLowerCase()) continue
      if (fileSet.has(`.github/workflows/${m[3]}`)) continue
      const wf = files.filter((f) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(f)).map((f) => basename(f))
      const ci = wf.length === 1 ? wf[0] : null
      add('accuracy', 10, 'warn', 'badge', `CI badge points at .github/workflows/${m[3]}, which doesn't exist${wf.length ? ` (workflows here: ${wf.join(', ')})` : ''}: it shows "no status" or a stale result`, i + 1, ci ? { from: m[3], to: ci, all: true } : null)
    }
  })
  // Stated requirements match the manifests.
  const reqs = [
    ['Node.js', /\bNode(?:\.?js)?\s*(?:version\s*|v)?(>=|≥)?\s*v?([1-9]\d?(?:\.\d+){0,2})\s*(\+|or (?:newer|later|higher|above)|and (?:newer|later|above))?/gi, facts.node, (v) => String(v)],
    ['Python', /\bPython\s*(>=|≥)?\s*(3\.\d{1,2})\s*(\+|or (?:newer|later|higher|above)|and (?:newer|later|above))?/gi, facts.python, (v) => v],
    ['Rust', /\bRust\s*(>=|≥)?\s*(1\.\d{2,3}(?:\.\d+)?)\s*(\+|or (?:newer|later)|and (?:newer|later))?/gi, facts.rust, (v) => v],
    ['Go', /\bGo\s*(>=|≥)?\s*(1\.\d{1,2}(?:\.\d+)?)\s*(\+|or (?:newer|later)|and (?:newer|later))?/g, facts.go, (v) => v],
  ]
  const reqSection = (line) => {
    if (line < firstH2) return true
    const h = [...headings].reverse().find((x) => x.line <= line && x.level >= 2)
    return Boolean(h && /install|requirement|compat|prerequisite|getting started|quick ?start|support|platform|setup/i.test(h.text))
  }
  for (const [label, re, want, show] of reqs) {
    if (!want) continue
    prose.forEach((l, i) => {
      for (const m of l.matchAll(re)) {
        // A version in passing ("in node 0.12+ this defaults to…") isn't a requirement.
        if (!m[1] && !/requir|needs?\b|supports?\b|minimum|at least|prerequisite/i.test(l) && !(m[3] && reqSection(i + 1))) continue
        // Node is compared by major version; Python, Rust and Go by major.minor.
        const have = label === 'Node.js' ? m[2].split('.')[0] : m[2].split('.').slice(0, 2).join('.')
        if (cmpVer(have, want.min) === 0) continue
        add('accuracy', 15, 'warn', 'requirement', `Says ${label} ${m[2]}${m[3] ? '+' : ''}; ${want.file} requires ${want.raw}`, i + 1, { from: m[0], to: m[0].replace(m[2], show(want.min)) })
      }
    })
  }
  // The license the README names is the repo's license.
  if (facts.licenses.size) {
    const lic = found.license
    const span = lic ? [lic.line, headings.find((h) => h.line > lic.line && h.level <= lic.level)?.line ?? lines.length + 1] : null
    const scan = []
    if (span) for (let i = span[0]; i < span[1] - 1; i++) scan.push(i)
    prose.forEach((l, i) => { if (/licen[cs]ed? (under|as)|license:\s/i.test(l) && !scan.includes(i)) scan.push(i) })
    // A line is read with the rest of its paragraph: a wrapped sentence can name the project's
    // license on one line and another package's on the next.
    const paragraph = (i) => {
      let a = i, b = i
      while (a > 0 && prose[a - 1]?.trim()) a--
      while (b < prose.length - 1 && prose[b + 1]?.trim()) b++
      return prose.slice(a, b + 1).join(' ')
    }
    for (const i of scan) {
      const l = prose[i]
      if (!l) continue
      const named = LICENSES.filter(([, re]) => re.test(l)).map(([id]) => id)
      if (!named.length || named.some((id) => facts.licenses.has(id))) continue
      const para = paragraph(i)
      // Other licenses for brand assets, fonts, dependencies or code the project avoids are exceptions, not the project license.
      const other = /brand|logo|font|asset|vendor|third[- ]party|docs?\b|content|image|icon|model|weights|packages?\b|librar(y|ies)|dependenc|not used|deliberately|avoid|benchmark/i
      if (other.test(l) || other.test(para)) continue
      if (LICENSES.some(([id, re]) => facts.licenses.has(id) && re.test(para))) continue
      const want = [...facts.licenses]
      const re = LICENSES.find(([id]) => id === named[0])[1]
      const m = l.match(re)
      add('accuracy', 25, 'warn', 'license-mismatch', `README says ${named.join(', ')}; ${facts.licenseFrom} says ${want.join(' OR ')}`, i + 1, want.length === 1 && m ? { from: m[0], to: want[0] } : null)
    }
  }
  // Repo paths in inline code that no longer exist.
  for (const s of spans) {
    let p = s.text.replace(/^\.\//, '').replace(/[:#]\S*$/, '').replace(/\/$/, '')
    if (!/^[\w.@-]+(\/[\w.@-]+)+$/.test(p) || /^(https?|www\.)/.test(p) || /\.\.\./.test(p)) continue
    // Only paths whose folder is in the repo: anything else is likely a path the reader creates, or another repo's.
    const parent = p.split('/').slice(0, -1).join('/')
    if (!dirSet.has(parent) || fileSet.has(p) || dirSet.has(p)) continue
    if (/^(path|your|my|some|foo|example)/i.test(p.split('/').at(-1))) continue
    const same = files.filter((f) => basename(f) === basename(p))
    add('accuracy', 10, 'warn', 'path', `\`${s.text}\` isn't in the repo${same.length === 1 ? `; ${same[0]} is` : ''}`, s.line, same.length === 1 ? { from: p, to: same[0] } : null)
  }
  // Environment variables the README names that nothing in the repo reads or sets.
  {
    const named = new Map()
    const note = (v, line) => { if (!named.has(v) && !KNOWN_ENV.test(v)) named.set(v, line) }
    const linksOut = (line) => /\]\(https?:|href=["']https?:/.test(prose[line - 1] ?? '')
    // A variable named on a line that links elsewhere is usually that other project's.
    for (const s of spans) if (/^[A-Z][A-Z0-9]*_[A-Z0-9_]+(=.*)?$/.test(s.text) && !linksOut(s.line)) note(s.text.split('=')[0], s.line)
    for (const r of runLines) if (!(r.span && linksOut(r.line))) for (const m of r.text.matchAll(/(?:^|\s|export\s+)([A-Z][A-Z0-9]*_[A-Z0-9_]+)=|\$\{?([A-Z][A-Z0-9]*_[A-Z0-9_]+)/g)) note(m[1] ?? m[2], r.line)
    // Only the project's own variables (prefixed with its name): READMEs name other tools' variables too.
    const prefixes = [...new Set([...own.map((p) => p.name), ...facts.bins, facts.plugin, basename(root)].filter(Boolean)
      .map((x) => x.replace(/^@[^/]+\//, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_')).filter((x) => x.length >= 2))]
    for (const [v, line] of named) if (prefixes.some((p) => v.startsWith(p + '_')) && !new RegExp(`\\b${v}\\b`).test(code()))
      add('accuracy', 10, 'warn', 'env', `Names the environment variable ${v}; nothing in the code or config reads or sets it`, line)
  }
  // CLI flags the README passes to this project's commands that the code doesn't define.
  {
    const cmds = new Set([...facts.bins, ...own.map((p) => p.name.replace(/^@[^/]+\//, ''))])
    const invokesOwn = (t) => {
      const w = t.replace(/^(sudo|npx|bunx|uvx|pnpm dlx|pnpm exec|yarn dlx|pipx run|uv run|poetry run|cargo run --)\s+/, '').split(/\s+/)
      if (cmds.has(w[0]?.replace(/^@[^/]+\//, '').replace(/@.*$/, ''))) return true
      if (/^(node|python3?|deno run|bun|tsx|bash|sh)$/.test(w[0]) && w[1] && fileSet.has(w[1].replace(/^\.\//, ''))) return true
      return /^\.\//.test(w[0]) && fileSet.has(w[0].slice(2))
    }
    const seen = new Set()
    for (const r of runLines) {
      for (const seg of r.text.split(/&&|\|\||;|\|/)) {
        if (!invokesOwn(seg.trim())) continue
        for (const m of seg.matchAll(/(?:^|\s)(--[a-z][a-z0-9-]{1,40})(?==|\s|$)/g)) {
          const flag = m[1]
          if (/^--(help|version|)$/.test(flag) || seen.has(flag)) continue
          seen.add(flag)
          const bare = flag.slice(2).replace(/^no-/, '')
          const forms = [esc(flag), `['"\`]${esc(bare)}['"\`]`, `\\b${bare.replace(/-/g, '_')}\\b`, `\\b${bare.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())}\\b`]
          if (!new RegExp(forms.join('|')).test(code())) add('accuracy', 10, 'warn', 'flag', `Passes ${flag}, which nothing in the code defines (unless it's passed through to another tool)`, r.line)
        }
      }
    }
  }
  // Claude Code plugins: /plugin:skill commands name skills that exist.
  if (facts.plugin) {
    const skills = new Set(files.map((f) => f.match(/^(?:skills\/([^/]+)\/SKILL\.md|commands\/([^/]+)\.md)$/)).filter(Boolean).map((m) => m[1] ?? m[2]))
    const seen = new Set()
    lines.forEach((l, i) => {
      for (const m of l.matchAll(new RegExp(`/${esc(facts.plugin)}:([\\w-]+)`, 'g'))) {
        if (skills.has(m[1]) || seen.has(m[1])) continue
        seen.add(m[1])
        add('accuracy', 15, 'warn', 'skill', `/${facts.plugin}:${m[1]}: there's no skills/${m[1]}/SKILL.md or commands/${m[1]}.md`, i + 1)
      }
    })
    const unnamed = [...skills].filter((s) => !new RegExp(`\\b${esc(s)}\\b`).test(text))
    if (unnamed.length) add('sections', 5, 'info', 'skill', `Skills or commands the README never names: ${unnamed.join(', ')}`)
  }

  // ── Writing and proof: numbers need their conditions (guidelines §7).
  prose.forEach((l, i) => {
    const m = l.match(/\b\d+(?:\.\d+)?\s*(?:x|×|times)\s+(?:faster|smaller|quicker|less|fewer|lighter)\b|\b\d+(?:\.\d+)?\s*%\s+(?:faster|smaller|less|fewer|lighter|quicker)\b/i)
    if (!m) return
    const near = prose.slice(Math.max(0, i - 2), i + 4).join('\n')
    if (!/\]\(|href=|benchmark|measured|method/i.test(near)) add('writing', 8, 'warn', 'proof', `"${m[0]}" with no method or benchmark link nearby`, i + 1)
  })

  // ── Context: how long since the README changed, against the code.
  const history = gitHistory(root, rel)

  // ── Scores.
  const scores = {}
  for (const [key, c] of Object.entries(CATEGORIES)) {
    const lost = findings.filter((f) => f.category === key).reduce((s, f) => s + f.points, 0)
    const score = Math.max(0, 100 - lost)
    scores[key] = { ...c, score, grade: letter(score) }
  }
  const total = Math.round(Object.values(scores).reduce((s, c) => s + c.score * c.weight, 0) / 100)
  const levelOrder = { error: 0, warn: 1, info: 2 }
  findings.sort((a, b) => b.points - a.points || levelOrder[a.level] - levelOrder[b.level] || (a.line ?? 0) - (b.line ?? 0))

  // ── Visuals: the media skill's checker, as recommendations. Not scored, so grades stay on the sample's
  // scale; a README with images still gets told when they don't show its features.
  const mediaChecker = join(here, '..', '..', 'media', 'scripts', 'check-media.mjs')
  const { result: media, error: visualsError } = existsSync(mediaChecker) ? runJson(mediaChecker, root) : {}
  const visuals = (media?.findings ?? []).filter((f) => !(f.rule === 'hero' && /^No image/.test(f.message)))
  const visualSummary = media ? { pictures: media.summary.pictures, loops: media.summary.loops, features: media.summary.features } : null

  const patch = makePatch(rel, lines, fixes)
  return {
    readme: rel, root, lines: n, band, badges: badgeCount, firstCodeLine: checker.summary.firstCodeLine ?? null,
    score: total, grade: letter(total), scores, findings, visuals, visualSummary, visualsError, fixable: patch.count, patch: patch.text, history,
    facts: { packages: own.map((p) => `${p.eco}:${p.name}`), bins: facts.bins, licenses: [...facts.licenses], node: facts.node?.raw, python: facts.python?.raw },
  }
}

// ── Helpers ─────────────────────────────────────────────────────────────

function stripComments(lines) {
  let inComment = false
  return lines.map((l) => {
    let out = '', rest = l
    while (rest) {
      if (inComment) {
        const end = rest.indexOf('-->')
        if (end === -1) { rest = ''; break }
        rest = rest.slice(end + 3); inComment = false
      } else {
        const start = rest.indexOf('<!--')
        if (start === -1) { out += rest; break }
        out += rest.slice(0, start); rest = rest.slice(start + 4); inComment = true
      }
    }
    return out
  })
}

// Runs a checker for its JSON: { result }, or { error } saying why there is none. Exit 1 only means that it
// found errors.
function runJson(script, target) {
  const r = spawnSync(process.execPath, [script, target, '--json'], { encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024 })
  try { return { result: JSON.parse(r.stdout) } } catch {}
  const line = r.stderr?.split('\n').find((l) => /^\w*Error\b/.test(l)) ?? r.stderr?.trim().split('\n')[0]
  return { error: r.error?.code === 'ETIMEDOUT' ? 'it took over 60 s' : line || `exit code ${r.status}` }
}

function listFiles(root) {
  try {
    const out = execFileSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 })
    const list = out.split('\0').filter(Boolean).filter((f) => !f.split('/').some((s) => SKIP_DIRS.has(s)))
    if (list.length) return list
  } catch {}
  const out = []
  const walk = (dir, prefix) => {
    if (out.length > 50000) return
    let entries
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(join(dir, e.name), `${prefix}${e.name}/`) }
      else if (e.isFile()) out.push(prefix + e.name)
    }
  }
  walk(root, '')
  return out
}

function readJson(p) { try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null } }
function readText(p) { try { return readFileSync(p, 'utf8') } catch { return null } }

// A TOML table's simple `key = "value"` pairs. Enough for name, version, license and requirements.
function tomlTable(src, table) {
  const out = {}
  let cur = null
  for (const l of src.split('\n')) {
    const t = l.match(/^\s*\[\[?\s*([^\]]+?)\s*\]\]?\s*$/)
    if (t) { cur = t[1]; continue }
    if (cur !== table) continue
    const kv = l.match(/^\s*([\w.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{[^}]*?(?:text|file)\s*=\s*"([^"]*)"[^}]*\})/)
    if (kv) out[kv[1]] = kv[2] ?? kv[3] ?? kv[4]
  }
  return out
}
function tomlKeys(src, table) {
  const keys = []
  let cur = null
  for (const l of src.split('\n')) {
    const t = l.match(/^\s*\[\[?\s*([^\]]+?)\s*\]\]?\s*$/)
    if (t) { cur = t[1]; continue }
    if (cur === table) { const k = l.match(/^\s*["']?([\w.-]+)["']?\s*=/); if (k) keys.push(k[1]) }
  }
  return keys
}

function repoFacts(root) {
  const facts = { packages: [], bins: [], deps: { npm: new Set(), pypi: new Set(), crates: new Set() }, licenses: new Set(), licenseFrom: null, node: null, python: null, rust: null, go: null, remote: null, plugin: null }
  const pkg = readJson(join(root, 'package.json'))
  const pkgs = pkg ? [['package.json', pkg]] : []
  for (const ws of ['packages', 'apps', 'libs', 'crates']) {
    let entries = []
    try { entries = readdirSync(join(root, ws), { withFileTypes: true }) } catch {}
    for (const e of entries) if (e.isDirectory()) { const p = readJson(join(root, ws, e.name, 'package.json')); if (p) pkgs.push([`${ws}/${e.name}/package.json`, p]) }
  }
  for (const [file, p] of pkgs) {
    if (typeof p.name === 'string' && p.name) facts.packages.push({ eco: 'npm', name: p.name, private: Boolean(p.private), file })
    if (typeof p.bin === 'string' && p.name) facts.bins.push(p.name.replace(/^@[^/]+\//, ''))
    else if (p.bin && typeof p.bin === 'object') facts.bins.push(...Object.keys(p.bin))
    for (const k of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) for (const d of Object.keys(p[k] ?? {})) facts.deps.npm.add(d)
  }
  if (pkg?.engines?.node) { const min = minVersion(pkg.engines.node); if (min) facts.node = { min: Number(min.split('.')[0]), raw: `node ${pkg.engines.node}`, file: 'package.json' } }
  if (typeof pkg?.license === 'string') for (const id of spdx(pkg.license)) facts.licenses.add(id)

  const py = readText(join(root, 'pyproject.toml'))
  if (py) {
    const proj = tomlTable(py, 'project'), poetry = tomlTable(py, 'tool.poetry')
    const name = proj.name ?? poetry.name
    if (name) facts.packages.push({ eco: 'pypi', name, private: false, file: 'pyproject.toml' })
    facts.bins.push(...tomlKeys(py, 'project.scripts'), ...tomlKeys(py, 'tool.poetry.scripts'))
    const rp = proj['requires-python']
    if (rp) { const min = minVersion(rp); if (min) facts.python = { min: min.split('.').slice(0, 2).join('.'), raw: `requires-python ${rp}`, file: 'pyproject.toml' } }
    for (const m of py.matchAll(/^\s*["']([A-Za-z0-9][\w.-]*)/gm)) facts.deps.pypi.add(norm('pypi', m[1]))
    for (const k of tomlKeys(py, 'tool.poetry.dependencies')) facts.deps.pypi.add(norm('pypi', k))
    const lic = proj.license ?? poetry.license
    if (lic && !facts.licenses.size) for (const id of spdx(lic)) facts.licenses.add(id)
  }
  const cargo = readText(join(root, 'Cargo.toml'))
  if (cargo) {
    const p = tomlTable(cargo, 'package')
    if (p.name) { facts.packages.push({ eco: 'crates', name: p.name, private: p.publish === 'false', file: 'Cargo.toml' }); if (/\[\[bin\]\]|src\/main\.rs/.test(cargo) || existsSync(join(root, 'src/main.rs'))) facts.bins.push(p.name) }
    if (p['rust-version']) facts.rust = { min: p['rust-version'].split('.').slice(0, 2).join('.'), raw: `rust-version = ${p['rust-version']}`, file: 'Cargo.toml' }
    for (const t of ['dependencies', 'dev-dependencies', 'build-dependencies']) for (const k of tomlKeys(cargo, t)) facts.deps.crates.add(norm('crates', k))
    for (const m of cargo.matchAll(/^\s*\[\[bin\]\][^[]*?name\s*=\s*"([^"]+)"/gm)) facts.bins.push(m[1])
    if (p.license && !facts.licenses.size) for (const id of spdx(p.license)) facts.licenses.add(id)
  }
  const gomod = readText(join(root, 'go.mod'))
  const gov = gomod?.match(/^go\s+(1\.\d+)/m)?.[1]
  if (gov) facts.go = { min: gov, raw: `go ${gov}`, file: 'go.mod' }
  if (facts.licenses.size) facts.licenseFrom = facts.packages[0]?.file ?? 'the manifest'
  // The LICENSE file wins over a manifest field when they disagree? No: report what's there; the file is the legal text.
  const lf = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'COPYING'].find((f) => existsSync(join(root, f)))
  if (lf) {
    const id = licenseFromText(readText(join(root, lf)) ?? '')
    if (id && !facts.licenses.has(id)) { if (!facts.licenses.size) facts.licenseFrom = lf; else facts.licenseFrom += ` and ${lf}`; facts.licenses.add(id) }
    else if (id && !facts.licenseFrom) facts.licenseFrom = lf
  }
  try {
    const url = execFileSync('git', ['-C', root, 'remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    facts.remote = url.match(/github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/)?.[1] ?? null
  } catch {}
  const plugin = readJson(join(root, '.claude-plugin', 'plugin.json'))
  if (typeof plugin?.name === 'string') facts.plugin = plugin.name
  facts.bins = [...new Set(facts.bins)]
  return facts
}

function spdx(expr) {
  return String(expr).split(/\s+(?:OR|AND)\s+|[()/]/).map((s) => s.trim()).filter(Boolean)
    .map((s) => LICENSES.find(([id]) => id.toLowerCase() === s.toLowerCase())?.[0] ?? LICENSES.find(([, re]) => re.test(s))?.[0]).filter(Boolean)
}
function licenseFromText(t) {
  if (/Permission is hereby granted, free of charge/i.test(t)) return 'MIT'
  if (/Apache License[\s\S]{0,40}Version 2\.0/i.test(t)) return 'Apache-2.0'
  if (/GNU AFFERO GENERAL PUBLIC LICENSE/i.test(t)) return 'AGPL-3.0'
  if (/GNU LESSER GENERAL PUBLIC LICENSE/i.test(t)) return 'LGPL-3.0'
  if (/GNU GENERAL PUBLIC LICENSE[\s\S]{0,80}Version 3/i.test(t)) return 'GPL-3.0'
  if (/GNU GENERAL PUBLIC LICENSE[\s\S]{0,80}Version 2/i.test(t)) return 'GPL-2.0'
  if (/Mozilla Public License,? (Version|v\.?) ?2\.0/i.test(t)) return 'MPL-2.0'
  if (/Redistribution and use in source and binary forms/i.test(t)) return /Neither the name|names of its contributors/i.test(t) ? 'BSD-3-Clause' : 'BSD-2-Clause'
  if (/Permission to use, copy, modify, and\/or distribute this software/i.test(t)) return 'ISC'
  if (/This is free and unencumbered software/i.test(t)) return 'Unlicense'
  const first = t.trim().split('\n')[0]
  return spdx(first)[0] ?? null
}

// The lowest version a range allows: ">=18", "^18.2", "18.x", ">= 3.9, <4", "~=3.10".
function minVersion(range) {
  const m = String(range).match(/(?:>=|\^|~=|~|==|≥)?\s*v?(\d+(?:\.\d+){0,2})/)
  if (!m) return null
  if (/^\s*>\s*\d/.test(range)) return null
  return m[1]
}
function cmpVer(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] ?? 0) - (pb[i] ?? 0); if (d) return Math.sign(d) }
  return 0
}

function norm(eco, name) {
  const n = String(name).toLowerCase()
  return eco === 'pypi' ? n.replace(/[-_.]+/g, '-') : eco === 'crates' ? n.replace(/_/g, '-') : n
}
// Package names an install line asks for, without versions or extras.
function installNames(eco, line) {
  const res = {
    npm: /(?:^|\s)(?:npm\s+(?:i|install|add)|pnpm\s+(?:add|i|install)|yarn\s+(?:global\s+)?add|bun\s+(?:add|i|install))\s+([^&|;#]+)/,
    pypi: /(?:^|\s)(?:pip3?\s+install|pipx\s+install|uv\s+(?:tool\s+install|add|pip\s+install)|poetry\s+add)\s+([^&|;#]+)/,
    crates: /(?:^|\s)cargo\s+(?:install|add|binstall)\s+([^&|;#]+)/,
  }
  const npx = eco === 'npm' && line.match(/(?:^|\s)(?:npx|bunx|pnpm\s+dlx|yarn\s+dlx)\s+(?:-[-\w]+\s+)*((?:@[\w.-]+\/)?[\w.-]+)/)
  const m = line.match(res[eco])
  const out = []
  if (m) {
    for (const w of m[1].trim().split(/\s+/)) {
      if (w.startsWith('-') || /[<>{}$*]|^\.|\/\/|^\//.test(w) || /^(git\+|https?:|file:)/.test(w)) continue
      let name = w.replace(/^["']|["']$/g, '')
      if (eco === 'npm') name = name.replace(/^((?:@[^/@]+\/)?[^@]+)@.*$/, '$1')
      if (eco === 'pypi') name = name.replace(/\[.*$/, '').replace(/[<>=!~;].*$/, '')
      if (eco === 'crates') name = name.replace(/@.*$/, '')
      if (/^[@\w][\w./@-]*$/.test(name) && !(eco !== 'npm' && name.includes('/')) && !(eco === 'npm' && name.includes('/') && !name.startsWith('@'))) out.push({ name })
    }
  }
  if (npx) out.push({ name: npx[1].replace(/^((?:@[^/@]+\/)?[^@]+)@.*$/, '$1'), run: true })
  return out
}

function similar(a, b) {
  const bare = (s) => s.replace(/^@[^/]+\//, '')
  a = bare(a); b = bare(b)
  if (a === b) return true
  // foo-cli and foo, but not nvmrc and nvm.
  const parts = (s) => s.split(/[-_.]/)
  if (Math.min(a.length, b.length) >= 3 && (parts(a).includes(b) || parts(b).includes(a))) return true
  return a.length >= 5 && b.length >= 5 && lev(a, b) <= 2
}
function lev(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}
function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }
function letter(s) { return s >= 90 ? 'A' : s >= 80 ? 'B' : s >= 70 ? 'C' : s >= 60 ? 'D' : 'F' }

function gitHistory(root, rel) {
  try {
    const g = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    const last = g('log', '-1', '--format=%H %cs', '--', rel)
    if (!last) return null
    const [sha, date] = last.split(' ')
    const since = Number(g('rev-list', '--count', `${sha}..HEAD`))
    const head = g('log', '-1', '--format=%cs')
    return { readmeChanged: date, sha: sha.slice(0, 7), commitsSince: since, lastCommit: head }
  } catch { return null }
}

// A unified diff of one-line replacements, with three lines of context.
function makePatch(rel, lines, fixes) {
  const after = [...lines]
  const changed = new Set()
  for (const f of fixes) {
    const i = f.line - 1
    const cur = after[i]
    if (cur == null || !cur.includes(f.from)) continue
    const next = f.all ? cur.split(f.from).join(f.to) : replaceToken(cur, f.from, f.to)
    if (next !== cur) { after[i] = next; changed.add(i) }
  }
  if (!changed.size) return { text: '', count: 0 }
  const idx = [...changed].sort((a, b) => a - b)
  const hunks = []
  for (const i of idx) {
    const s = Math.max(0, i - 3), e = Math.min(lines.length - 1, i + 3)
    const last = hunks.at(-1)
    if (last && s <= last.e + 1) last.e = e
    else hunks.push({ s, e })
  }
  // A file that ends with a newline splits into a trailing ''; leave it out of the hunks.
  const endsNl = lines.at(-1) === ''
  const max = endsNl ? lines.length - 2 : lines.length - 1
  const out = [`--- a/${rel}`, `+++ b/${rel}`]
  for (const h of hunks) {
    h.e = Math.min(h.e, max)
    const len = h.e - h.s + 1
    out.push(`@@ -${h.s + 1},${len} +${h.s + 1},${len} @@`)
    for (let i = h.s; i <= h.e; i++) {
      if (changed.has(i)) { out.push(`-${lines[i]}`, `+${after[i]}`) }
      else out.push(` ${lines[i]}`)
      if (i === max && !endsNl) out.push('\\ No newline at end of file')
    }
  }
  return { text: out.join('\n') + '\n', count: changed.size }
}
function replaceToken(line, from, to) {
  const re = new RegExp(`(^|[^\\w@/.-])${esc(from)}(?=$|[^\\w/-]|\\.(?![\\w]))`, 'g')
  const next = line.replace(re, (_, pre) => pre + to)
  return next !== line ? next : line.replace(from, to)
}

// ── Report ──────────────────────────────────────────────────────────────

export function format(r) {
  const out = [`${r.readme}: grade ${r.grade} (${r.score}/100), ${r.lines} lines`]
  for (const c of Object.values(r.scores)) out.push(`  ${c.label.padEnd(18)} ${c.grade}  ${String(c.score).padStart(3)}   weight ${c.weight}`)
  const sections = Object.entries(CATEGORIES)
  for (const [key, c] of sections) {
    const fs = r.findings.filter((f) => f.category === key && (f.points > 0 || f.level !== 'info' || f.rule === 'community'))
    if (!fs.length) continue
    out.push('', `${c.label}`)
    for (const f of fs) out.push(`  ${f.points ? `-${f.points}`.padStart(4) : '    '} ${(f.line ? `L${f.line}` : '').padEnd(6)}${f.message}${f.fix ? `   [fix: ${f.fix}]` : ''}`)
  }
  if (r.visualSummary) {
    const v = r.visualSummary
    out.push('', `Visuals (recommended, not scored): ${v.pictures} picture(s) of the project, ${v.loops} moving, for ${v.features} listed feature(s)`)
    for (const f of r.visuals) out.push(`       ${(f.line ? `L${f.line}` : '').padEnd(6)}${f.message}`)
    out.push('       Run the media skill\'s review: it matches each feature to the picture that shows it and says what to add, replace or animate.')
  }
  if (r.visualsError) out.push('', `Visuals: not checked, check-media.mjs failed (${r.visualsError})`)
  if (r.history) out.push('', `README last changed ${r.history.readmeChanged} (${r.history.sha}); ${r.history.commitsSince} commit(s) since, latest ${r.history.lastCommit}. For what those commits changed: check-readme-drift.mjs --since ${r.history.sha}`)
  if (r.fixable) out.push('', `${r.fixable} line(s) can be fixed from repo facts alone: run with --patch > readme.patch, then git apply readme.patch`)
  return out.join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2)
  const target = args.find((a) => !a.startsWith('--')) ?? '.'
  let r
  try { r = audit(target) } catch (e) { console.error(e.message); process.exit(2) }
  if (!r) { console.error(`No README at ${target}`); process.exit(2) }
  if (args.includes('--patch')) process.stdout.write(r.patch)
  else console.log(args.includes('--json') ? JSON.stringify(r, null, 2) : format(r))
}
