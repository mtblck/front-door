#!/usr/bin/env node
// Checks a README against references/guidelines.md. Zero dependencies, Node 18+.
// Usage: node check-readme.mjs [path/to/README.md] [--json]
// Reports; never edits. Exit code 1 if any error-level finding.

import { readFileSync, existsSync, statSync } from 'node:fs'
import { dirname, resolve, join, basename } from 'node:path'

const args = process.argv.slice(2)
const json = args.includes('--json')
const file = resolve(args.find((a) => !a.startsWith('--')) ?? 'README.md')
if (!existsSync(file)) {
  console.error(`No README at ${file}`)
  process.exit(2)
}
const root = dirname(file)
const text = readFileSync(file, 'utf8')
const lines = text.split('\n')
const findings = []
const add = (level, rule, message, line) => findings.push({ level, rule, message, line })

// Lines inside fenced code blocks are ignored for prose checks.
const inCode = []
{
  let fence = null
  for (const l of lines) {
    const m = l.match(/^\s*(```+|~~~+)/)
    if (m) {
      if (!fence) { fence = m[1]; inCode.push(true); continue }
      if (l.trim().startsWith(fence)) { fence = null; inCode.push(true); continue }
    }
    inCode.push(Boolean(fence))
  }
}
// HTML comments (single- or multi-line) are ignored too.
const prose = []
{
  let inComment = false
  lines.forEach((l, i) => {
    if (inCode[i]) { prose.push(''); return }
    let out = ''
    let rest = l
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
    prose.push(out)
  })
}

// Size: GitHub truncates past 500 KiB.
const bytes = Buffer.byteLength(text)
if (bytes > 500 * 1024) add('error', 'size', `README is ${(bytes / 1024).toFixed(0)} KiB; GitHub truncates past 500 KiB`)

// Leftover template placeholders.
prose.forEach((l, i) => {
  if (/\{\{[^}]+\}\}/.test(l)) add('error', 'placeholder', 'Unfilled template placeholder', i + 1)
})

// Headings: one H1, no skipped levels.
const headings = []
prose.forEach((l, i) => {
  const md = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/)
  const html = l.match(/<h([1-6])[^>]*>(.*?)<\/h\1>/i)
  if (md) headings.push({ level: md[1].length, text: md[2], line: i + 1 })
  else if (html) headings.push({ level: Number(html[1]), text: html[2].replace(/<[^>]+>/g, ''), line: i + 1 })
})
// A multi-line <h1> (a wordmark inside the heading) counts too.
{
  const joined = prose.join('\n')
  for (const m of joined.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)) {
    const line = joined.slice(0, m.index).split('\n').length
    if (!headings.some((h) => h.line === line)) {
      const alt = m[1].match(/alt=["']([^"']*)["']/i)?.[1]
      headings.push({ level: 1, text: m[1].replace(/<[^>]+>/g, '').trim() || alt || '', line })
    }
  }
  headings.sort((a, b) => a.line - b.line)
}
const h1s = headings.filter((h) => h.level === 1)
if (h1s.length === 0) add('warn', 'h1', 'No H1: the project name should be the one H1')
if (h1s.length > 1) add('warn', 'h1', `${h1s.length} H1s (lines ${h1s.map((h) => h.line).join(', ')}); keep one`)
for (let i = 1; i < headings.length; i++) {
  if (headings[i].level > headings[i - 1].level + 1)
    add('info', 'heading-skip', `Heading jumps from H${headings[i - 1].level} to H${headings[i].level}`, headings[i].line)
}

// First screen: an image, a tagline, and a way to try it.
const firstScreen = prose.slice(0, 40).join('\n')
if (!/(!\[|<img|<picture)/i.test(firstScreen)) add('info', 'hero', 'No logo, screenshot or demo in the first 40 lines')
const firstCode = lines.findIndex((l, i) => inCode[i] && /^\s*(```|~~~)/.test(l))
if (firstCode === -1) add('info', 'quickstart', 'No code block at all; fine for an app, but libraries and CLIs need an install line and an example')
else if (firstCode > 120) add('warn', 'quickstart', `First code block is at line ${firstCode + 1}; the sampled median was ~47. Move install and a minimal example up`, firstCode + 1)

// Badges.
const badgeRe = /(img\.shields\.io\/[^\s"')]+|\/badge\.svg[^\s"')]*|badgen\.net\/[^\s"')]+|codecov\.io\/[^\s"')]*graph\/badge|repology\.org\/badge[^\s"')]*)/g
const badges = []
prose.forEach((l, i) => { for (const m of l.matchAll(badgeRe)) badges.push({ url: m[1], line: i + 1 }) })
if (badges.length > 7) add('warn', 'badges', `${badges.length} badges; 3 to 6 reads as confident, more reads as noise`)
for (const b of badges) {
  if (/shields\.io\/(github\/)?stars|\/stars\//.test(b.url)) add('warn', 'badges', 'Star-count badge: GitHub already shows stars; it reads thin on a young repo', b.line)
  else if (/shields\.io\/badge\//.test(b.url) && !/discord|slack|chat|matrix|docs|sponsor|ko-?fi|license/i.test(b.url))
    add('info', 'badges', `Static badge (${b.url.slice(0, 60)}): make sure it reports a fact, not a claim`, b.line)
}

// Images: alt text, local files exist and aren't huge.
const imgs = []
prose.forEach((l, i) => {
  for (const m of l.matchAll(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g)) imgs.push({ alt: m[1], src: m[2], line: i + 1 })
  for (const m of l.matchAll(/<img\b([^>]*)>/gi)) {
    const src = m[1].match(/src=["']([^"']+)["']/i)?.[1]
    const alt = m[1].match(/alt=["']([^"']*)["']/i)?.[1]
    imgs.push({ alt, src, line: i + 1 })
  }
  for (const m of l.matchAll(/srcset=["']([^"'\s]+)/gi)) imgs.push({ alt: 'srcset', src: m[1], line: i + 1 })
})
for (const im of imgs) {
  if (im.alt === undefined || im.alt.trim() === '') add('warn', 'alt', `Image without alt text: ${im.src}`, im.line)
  else if (/^(image|screenshot|logo|demo|gif|img)$/i.test(im.alt.trim())) add('info', 'alt', `Alt text "${im.alt}" doesn't say what the image shows`, im.line)
  if (!im.src || /^(https?:|data:)/.test(im.src) || im.src.includes('{{')) continue
  const p = localPath(im.src)
  if (!existsSync(p)) add('error', 'broken-image', `Image not found: ${im.src}`, im.line)
  else {
    const kb = statSync(p).size / 1024
    const limit = /\.gif$/i.test(p) ? 5120 : 2048
    if (kb > limit) add('warn', 'image-size', `${im.src} is ${(kb / 1024).toFixed(1)} MB; keep images under ~2 MB, GIFs under ~5 MB`, im.line)
  }
}
const hasDarkLogo = /prefers-color-scheme|#gh-dark-mode-only|#gh-light-mode-only/.test(text)
if (!hasDarkLogo && imgs.some((im) => /logo|wordmark/i.test(im.src ?? ''))) add('info', 'dark-mode', 'Logo without a dark-theme variant: check it on #0d1117')

// Links: relative files and in-page anchors resolve; no http://.
const slugs = new Set()
for (const h of headings) {
  let s = h.text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-')
  let n = s, k = 1
  while (slugs.has(n)) n = `${s}-${k++}`
  slugs.add(n)
}
for (const m of text.matchAll(/<a\b[^>]*\b(?:name|id)=["']([^"']+)["']/gi)) slugs.add(m[1])
prose.forEach((l, i) => {
  const targets = [...l.matchAll(/\]\(([^)\s]+)[^)]*\)/g)].map((m) => m[1])
    .concat([...l.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]))
  for (const t of targets) {
    if (/^http:\/\//.test(t) && !/localhost|127\.0\.0\.1/.test(t)) add('info', 'http', `Plain http link: ${t}`, i + 1)
    if (/^(https?:|mailto:|data:)/.test(t) || t.includes('{{')) continue
    if (t.startsWith('#')) {
      if (!slugs.has(decodeURIComponent(t.slice(1)).toLowerCase())) add('warn', 'anchor', `No heading for in-page link ${t}`, i + 1)
      continue
    }
    if (imgs.some((im) => im.src === t)) continue // already checked as an image
    const p = localPath(t.split('#')[0])
    if (t.split('#')[0] && !existsSync(p)) add('error', 'broken-link', `Link target not found: ${t}`, i + 1)
  }
})

// Words that need evidence next to them.
const hype = /\b(blazing(ly)?|lightning|revolutionary|next[- ]generation|world[- ]class|best[- ]in[- ]class|seamless(ly)?|effortless(ly)?|powerful|robust|cutting[- ]edge|game[- ]changing|simply|super[- ]?fast|insanely|magic(al)?|easy|easily)\b/i
prose.forEach((l, i) => {
  const m = l.match(hype)
  // A capitalized match mid-sentence is usually a name ("Vector Magic").
  const isName = m && /^[A-Z]/.test(m[0]) && !/(^|[.!?:]\s+|^\s*[-*>]\s*|\*\*)$/.test(l.slice(0, m.index))
  if (m && !isName) add('info', 'wording', `"${m[0]}": replace with a fact or a number, or drop it`, i + 1)
  if (/\b(coming soon|TBD|TODO|lorem ipsum)\b/i.test(l)) add('warn', 'unfinished', 'Unfinished section text', i + 1)
})

// Commands in shell code blocks: the scripts, make targets and repo files they name must exist.
// A README in .github/ or docs/ describes the repo one level up.
const repoRoot = ['.github', 'docs'].includes(basename(root)) ? dirname(root) : root
{
  const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null } }
  const makeTargets = (dir) => {
    const mf = ['GNUmakefile', 'makefile', 'Makefile'].map((f) => join(dir, f)).find((f) => existsSync(f))
    if (!mf) return null
    const src = readFileSync(mf, 'utf8')
    const targets = new Set()
    for (const m of src.matchAll(/^([^\s:#=][^:=#]*?)\s*::?(?!=)/gm)) for (const t of m[1].split(/\s+/)) targets.add(t)
    return { targets, open: /^-?include\s/m.test(src) || [...targets].some((t) => t.includes('%')) }
  }
  const rel = (dir) => (dir === repoRoot ? 'the repo root' : dir.slice(repoRoot.length + 1))
  const shellLang = /^(bash|sh|shell|zsh|console|shell-session|sh-session)$/i
  const runners = new Set(['node', 'python', 'python3', 'bash', 'sh', 'zsh', 'tsx', 'ruby', 'perl'])
  const stopFlags = new Set(['-m', '-c', '-e', '-p', '--eval', '--print'])
  const pkgRunners = new Set(['npm', 'pnpm', 'yarn', 'bun'])
  const scopeFlags = /^(--prefix|-C|--dir|-w|--workspace|--filter|--cwd|-F)(=|$)/

  let fence = null, lang = '', prompt = false, base = repoRoot, pending = '', pendingLine = 0
  const check = (cmdLine, lineNo) => {
    if (/\{\{|<[a-z_-]+>/i.test(cmdLine)) return
    for (const seg of cmdLine.split(/&&|\|\||;|\|/)) {
      const words = seg.trim().split(/\s+/).map((w) => w.replace(/^["']|["']$/g, '')).filter(Boolean)
      while (words.length && (/^[A-Z_][A-Z0-9_]*=/.test(words[0]) || words[0] === 'sudo')) words.shift()
      const [cmd, ...rest] = words
      if (!cmd) continue
      if (cmd === 'cd') {
        const target = rest[0] && rest[0] !== '-' ? resolve(base, rest[0]) : null
        // A directory that isn't here is the one just cloned: the repo root.
        base = target && existsSync(target) && statSync(target).isDirectory() && target.startsWith(repoRoot) ? target : repoRoot
        continue
      }
      if (pkgRunners.has(cmd)) {
        if (rest.some((w) => scopeFlags.test(w))) continue
        const args = rest.filter((w) => !w.startsWith('-'))
        let script = null
        if ((args[0] === 'run' || args[0] === 'run-script') && args[1]) script = args[1]
        else if (args[0] === 'test' && cmd !== 'bun') script = 'test'
        if (!script) continue
        if (cmd === 'bun' && /[/.]/.test(script)) continue
        const pkg = readJson(join(base, 'package.json'))
        if (!pkg) add('warn', 'command', `\`${cmd} ${args[0]}${script === 'test' && args[0] === 'test' ? '' : ' ' + script}\`, but no package.json in ${rel(base)}`, lineNo)
        else if (!pkg.scripts?.[script]) add('warn', 'command', `\`${cmd} ${args[0] === 'test' ? 'test' : 'run ' + script}\`: no "${script}" script in ${rel(base) === 'the repo root' ? '' : rel(base) + '/'}package.json`, lineNo)
        continue
      }
      if (cmd === 'make') {
        if (rest.some((w) => /^(-C|-f|--directory|--file|--makefile)/.test(w))) continue
        const goals = rest.filter((w) => !w.startsWith('-') && !w.includes('='))
        const mk = makeTargets(base)
        if (!mk) add('warn', 'command', `\`make${goals.length ? ' ' + goals.join(' ') : ''}\`, but no Makefile in ${rel(base)}`, lineNo)
        else if (!mk.open) for (const g of goals) if (!mk.targets.has(g)) add('warn', 'command', `\`make ${g}\`: no "${g}" target in the Makefile`, lineNo)
        continue
      }
      let path = null
      if (/^\.\.?\//.test(cmd) && cmd !== './configure') path = cmd
      else if (runners.has(cmd)) {
        for (const w of rest) {
          if (stopFlags.has(w)) break
          if (w.startsWith('-')) continue
          path = w
          break
        }
      }
      // Only paths with a folder in them: a bare file name is often one the reader creates.
      if (!path || !path.includes('/') || /^[a-z]+:\/\/|[*?$~]/i.test(path)) continue
      if (!existsSync(resolve(base, path))) add('warn', 'command', `\`${cmd}\` runs ${path}, which isn't in ${rel(base)}`, lineNo)
    }
  }
  lines.forEach((l, i) => {
    const f = l.match(/^\s*(```+|~~~+)\s*([\w-]*)/)
    if (f && !fence) { fence = f[1]; lang = f[2]; prompt = /console|session/i.test(lang); base = repoRoot; pending = ''; return }
    if (f && fence && l.trim().startsWith(fence)) { fence = null; return }
    if (!fence || !shellLang.test(lang)) return
    let cmdLine = l.trim()
    if (prompt || /^[$%] /.test(cmdLine)) {
      if (!pending && !/^[$%] /.test(cmdLine)) return
      cmdLine = cmdLine.replace(/^[$%] /, '')
    }
    if (!pending && (cmdLine.startsWith('#') || !cmdLine)) return
    cmdLine = cmdLine.replace(/\s+#.*$/, '')
    if (!pending) pendingLine = i + 1
    if (cmdLine.endsWith('\\')) { pending += cmdLine.slice(0, -1) + ' '; return }
    check(pending + cmdLine, pendingLine)
    pending = ''
  })
}

// Package manifests: the registry page is a second front door.
{
  const missing = (name, fields) => fields.length &&
    add('info', 'manifest', `${name} has no ${fields.join(', ')}; the registry page and its search use them`)
  const pkgPath = join(repoRoot, 'package.json')
  if (existsSync(pkgPath)) {
    let pkg = null
    try { pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) } catch { add('info', 'manifest', 'package.json is not valid JSON') }
    if (pkg && !pkg.private) missing('package.json', ['description', 'repository', 'homepage', 'keywords'].filter((f) => !pkg[f] || (Array.isArray(pkg[f]) && !pkg[f].length)))
  }
  // TOML is read with line patterns, not a parser: enough to see whether a key is set in a section.
  const section = (src, name) => {
    const m = src.match(new RegExp(`^\\[${name.replace('.', '\\.')}\\]\\s*$([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))`, 'm'))
    return m ? m[1] : null
  }
  const hasKey = (body, key) => new RegExp(`^${key}\\s*=|^${key}\\.`, 'm').test(body)
  const pyPath = join(repoRoot, 'pyproject.toml')
  if (existsSync(pyPath)) {
    const src = readFileSync(pyPath, 'utf8')
    const project = section(src, 'project')
    if (project !== null) {
      const fields = ['description', 'keywords'].filter((k) => !hasKey(project, k))
      if (!hasKey(project, 'urls') && section(src, 'project.urls') === null) fields.push('[project.urls]')
      missing('pyproject.toml', fields)
    }
  }
  const cargoPath = join(repoRoot, 'Cargo.toml')
  if (existsSync(cargoPath)) {
    const pkg = section(readFileSync(cargoPath, 'utf8'), 'package')
    if (pkg !== null && !/^publish\s*=\s*false/m.test(pkg))
      missing('Cargo.toml', ['description', 'repository', 'keywords', 'categories'].filter((k) => !hasKey(pkg, k)))
  }
}

// Sections and community files.
const has = (re) => headings.some((h) => re.test(h.text)) || re.test(text)
if (!has(/licen[cs]e/i)) add('warn', 'license', 'No license mention')
if (!/(install|getting started|quick ?start|usage|open the app)/i.test(text)) add('warn', 'quickstart', 'No install, quick start or usage section')
const community = ['LICENSE', 'CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'CHANGELOG.md']
const missing = community.filter((f) => ![f, `.github/${f}`, `docs/${f}`, f.toLowerCase(), `docs/${f.toLowerCase()}`, `${f.replace('.md', '')}`].some((p) => existsSync(join(root, p))))
if (missing.length) add('info', 'community', `Not found next to the README: ${missing.join(', ')} (CHANGELOG may live in Releases)`)

function localPath(p) {
  const clean = decodeURIComponent(p.split('?')[0])
  return clean.startsWith('/') ? join(root, clean) : resolve(root, clean)
}

// Report.
const order = { error: 0, warn: 1, info: 2 }
findings.sort((a, b) => order[a.level] - order[b.level] || (a.line ?? 0) - (b.line ?? 0))
const summary = {
  file, bytes, lines: lines.length, headings: headings.length, badges: badges.length, images: imgs.length,
  firstCodeLine: firstCode === -1 ? null : firstCode + 1,
}
if (json) console.log(JSON.stringify({ summary, findings }, null, 2))
else {
  console.log(`${file}: ${summary.lines} lines, ${summary.badges} badges, ${summary.images} images, first code block at line ${summary.firstCodeLine ?? '-'}`)
  if (!findings.length) console.log('No findings.')
  for (const f of findings) console.log(`${f.level.padEnd(5)} ${f.rule.padEnd(13)} ${f.line ? `L${f.line}`.padEnd(6) : '      '}${f.message}`)
}
process.exit(findings.some((f) => f.level === 'error') ? 1 : 0)
