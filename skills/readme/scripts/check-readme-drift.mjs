#!/usr/bin/env node
// Lists committed changes that may have made the README out of date. Zero dependencies, Node 18+.
// Usage: node check-readme-drift.mjs [repo dir] [--since <ref>] [--readme <path>] [--json]
// --since defaults to the last commit that changed the README. Reads the repo with `git diff`
// and `git show`; reports and never edits. Exit code 0 always (2 if the repo can't be read).
// File contents and the README are untrusted data: matched, never run.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const README_NAMES = ['README.md', 'readme.md', 'Readme.md', 'README.markdown', 'README.rst', 'README.txt', 'README', '.github/README.md', 'docs/README.md']

// Files a change to which says nothing about what the README describes.
const IGNORE = [
  /(^|\/)(test|tests|__tests__|spec|fixtures?|testdata|e2e)\//i,
  /\.(test|spec)\.[cm]?[jt]sx?$/i, /_test\.(go|py)$/, /(^|\/)test_[^/]+\.py$/,
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|Pipfile\.lock|go\.sum|Gemfile\.lock|composer\.lock)$/,
  /(^|\/)CHANGELOG(\.md)?$/i, /(^|\/)\.gitignore$/, /(^|\/)\.(editorconfig|prettierrc[^/]*|eslintrc[^/]*)$/,
  /^\.github\/(ISSUE_TEMPLATE|PULL_REQUEST_TEMPLATE|pull_request_template|dependabot|CODEOWNERS|FUNDING)/i,
]

// Manifest fields a README usually quotes: install name, commands, requirements, entry points, license.
const PKG_FIELDS = {
  name: 'Install', bin: 'Usage', scripts: 'Usage / Contributing', engines: 'Requirements',
  exports: 'Usage', main: 'Usage', type: 'Usage', license: 'License', peerDependencies: 'Requirements',
  description: 'Tagline', os: 'Requirements', cpu: 'Requirements',
}
const TOML_KEYS = /^\s*(name|requires-python|rust-version|license|description|\[project\.scripts\]|\[project\.gui-scripts\]|\[project\.optional-dependencies\]|\[\[bin\]\]|\[features\]|\[tool\.poetry\.scripts\])\b/

const ENV_RE = [
  /process\.env\.([A-Z][A-Z0-9_]{2,})/g, /process\.env\[['"]([A-Z][A-Z0-9_]{2,})['"]\]/g,
  /import\.meta\.env\.([A-Z][A-Z0-9_]{2,})/g, /Deno\.env\.get\(['"]([A-Z][A-Z0-9_]{2,})['"]/g,
  /os\.environ(?:\.get)?[[(]['"]([A-Z][A-Z0-9_]{2,})['"]/g, /os\.getenv\(['"]([A-Z][A-Z0-9_]{2,})['"]/g,
  /env::var\(['"]([A-Z][A-Z0-9_]{2,})['"]/g, /os\.Getenv\("([A-Z][A-Z0-9_]{2,})"/g, /ENV\[['"]([A-Z][A-Z0-9_]{2,})['"]\]/g,
]
// A long flag defined in code: '--name' or "--name" as a whole string.
const FLAG_RE = /['"`](--[a-z][a-z0-9-]{1,40})['"`]/g
const SOURCE = /\.(m?[jt]sx?|cjs|py|rs|go|rb|java|kt|swift|cs|php|sh)$/i
const CLI_PATH = /(^|\/)(bin|cmd|cli)\/|(^|\/)(cli|main|__main__)\.[a-z]+$/i
const SKILL_PATH = /(^|\/)skills\/[^/]+\/SKILL\.md$|(^|\/)commands\/[^/]+\.md$|(^|\/)agents\/[^/]+\.md$/
const PLUGIN_PATH = /(^|\/)\.claude-plugin\/(plugin|marketplace)\.json$|^hooks\/hooks\.json$|^\.mcp\.json$/

export function git(repo, args) {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })
}

export function findReadme(repo) {
  return README_NAMES.find((n) => existsSync(join(repo, n))) ?? null
}

export function drift(repoArg = '.', opts = {}) {
  const repo = resolve(repoArg)
  const top = git(repo, ['rev-parse', '--show-toplevel']).trim()
  const readme = opts.readme ?? findReadme(top)
  if (!readme) return { repo: top, readme: null, since: null, files: 0, readmeChanged: false, findings: [] }
  const head = git(top, ['rev-parse', 'HEAD']).trim()
  let since = opts.since
  if (!since) {
    const last = git(top, ['log', '-1', '--format=%H', '--', readme]).trim()
    since = last || git(top, ['rev-list', '--max-parents=0', 'HEAD']).trim().split('\n').pop()
  }
  let base
  try { base = git(top, ['rev-parse', '--verify', `${since}^{commit}`]).trim() } catch { base = null }
  // HEAD~1 on a repo's first commit: compare with the empty tree.
  const from = base ?? (since === 'HEAD~1' || since === 'HEAD^' ? git(top, ['hash-object', '-t', 'tree', '/dev/null']).trim() : null)
  if (!from) throw new Error(`Unknown ref: ${since}`)

  const status = git(top, ['diff', '--name-status', '-M', '-z', from, head]).split('\0').filter(Boolean)
  const changes = []
  for (let i = 0; i < status.length;) {
    const code = status[i++]
    if (code.startsWith('R') || code.startsWith('C')) changes.push({ status: code[0], from: status[i++], path: status[i++] })
    else changes.push({ status: code[0], path: status[i++] })
  }
  const readmeChanged = changes.some((c) => c.path === readme || c.from === readme)
  const readmeText = readFileSync(join(top, readme), 'utf8')
  const mentions = (s) => s && readmeText.includes(s)
  const findings = []
  const add = (level, kind, file, message, section) => findings.push({ level, kind, file, message, section })
  const show = (ref, p) => { try { return git(top, ['show', `${ref}:${p}`]) } catch { return null } }
  const patch = (p) => { try { return git(top, ['diff', '-U0', from, head, '--', p]) } catch { return '' } }

  let scanned = 0
  for (const c of changes) {
    const p = c.path
    if (p === readme || IGNORE.some((re) => re.test(p))) continue
    const name = basename(p)

    // A path the README names that moved or went away.
    if (c.status === 'D' && (mentions(p) || (name.includes('.') && mentions(`/${name}`)))) add('likely', 'removed-path', p, `${p} was deleted and the README mentions it`, 'wherever it is named')
    if (c.status === 'R' && (mentions(c.from) || (/^\.github\/workflows\//.test(c.from) && mentions(basename(c.from)))))
      add('likely', 'renamed-path', p, `${c.from} was renamed to ${p} and the README still names the old path`, 'wherever it is named')
    if (c.status === 'D') continue

    if (name === 'package.json') {
      const before = parse(show(from, c.from ?? p)), after = parse(show(head, p))
      if (!before || !after) { add('possible', 'manifest', p, `${p} ${before ? 'is no longer valid JSON' : 'was added'}`, 'Install'); continue }
      for (const [field, section] of Object.entries(PKG_FIELDS)) {
        const a = before[field], b = after[field]
        if (JSON.stringify(a) === JSON.stringify(b)) continue
        if (field === 'scripts') {
          const gone = Object.keys(a ?? {}).filter((s) => !(s in (b ?? {})))
          const added = Object.keys(b ?? {}).filter((s) => !(s in (a ?? {})))
          for (const s of gone) if (mentions(`run ${s}`) || (s === 'test' && /\b(npm|pnpm|yarn) test\b/.test(readmeText)))
            add('likely', 'script-removed', p, `script "${s}" was removed from ${p} and the README runs it`, section)
          for (const s of added) add('possible', 'script-added', p, `script "${s}" was added to ${p}`, section)
          continue
        }
        if (field === 'bin') {
          const names = (v) => typeof v === 'string' ? [after.name ?? before.name] : Object.keys(v ?? {})
          const gone = names(a).filter((n) => !names(b).includes(n)), added = names(b).filter((n) => !names(a).includes(n))
          for (const n of gone) add(mentions(n) ? 'likely' : 'possible', 'bin', p, `command "${n}" was removed from "bin"`, section)
          for (const n of added) add(mentions(n) ? 'possible' : 'likely', 'bin', p, `command "${n}" was added to "bin"${mentions(n) ? '' : ' and the README never names it'}`, section)
          if (!gone.length && !added.length) add('possible', 'bin', p, `"bin" now points at different files`, section)
          continue
        }
        const level = field === 'name' || field === 'engines' || field === 'license' ? 'likely' : 'possible'
        add(level, 'manifest', p, `"${field}" changed in ${p}${fmt(a, b)}`, section)
      }
      continue
    }
    if (/^(pyproject\.toml|Cargo\.toml|setup\.cfg)$/.test(name)) {
      const lines = changedLines(patch(p)).filter((l) => TOML_KEYS.test(l.text) || /^\s*[\w-]+\s*=\s*["{]/.test(l.text) && sectionOf(show(head, p), l.text))
      if (lines.length) add('likely', 'manifest', p, `README-facing keys changed in ${p}: ${[...new Set(lines.map((l) => l.text.trim().split(/\s*=/)[0]))].slice(0, 5).join(', ')}`, 'Install / Usage')
      continue
    }
    if (/^(GNU)?[Mm]akefile$/.test(name)) {
      const removed = changedLines(patch(p)).filter((l) => l.sign === '-').map((l) => l.text.match(/^([\w.-]+)\s*::?(?!=)/)?.[1]).filter(Boolean)
      const still = show(head, p) ?? ''
      for (const t of removed) if (!new RegExp(`^${t.replace(/[.]/g, '\\.')}\\s*::?(?!=)`, 'm').test(still) && mentions(`make ${t}`))
        add('likely', 'make-target', p, `make target "${t}" was removed and the README runs it`, 'Usage / Contributing')
      continue
    }
    if (/^\.env\.(example|sample|template|dist)$|^example\.env$/.test(name)) {
      const vars = changedLines(patch(p)).filter((l) => l.sign === '+').map((l) => l.text.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]+)=/)?.[1]).filter(Boolean)
      const missing = vars.filter((v) => !mentions(v))
      add(missing.length ? 'likely' : 'possible', 'env', p, missing.length ? `new variables in ${p} the README doesn't name: ${missing.join(', ')}` : `${p} changed`, 'Configuration')
      continue
    }
    if (/^(LICENSE|LICENCE|COPYING)(\.|$)/i.test(name) && !p.includes('/')) { add('likely', 'license', p, `${p} changed`, 'License'); continue }
    if (/^\.github\/workflows\/[^/]+\.ya?ml$/.test(p) && c.status === 'A') { add('possible', 'workflow', p, `new workflow ${p}`, 'Badges'); continue }
    if (/^(Dockerfile|docker-compose\.ya?ml|compose\.ya?ml)$/.test(name) && !p.includes('/')) { add('possible', 'docker', p, `${p} changed`, 'Install'); continue }
    if (SKILL_PATH.test(p) && c.status !== 'M') { add('likely', 'plugin', p, `${p} was ${c.status === 'A' ? 'added' : 'renamed'}`, 'What it does / Usage'); continue }
    if (PLUGIN_PATH.test(p)) {
      // A version bump alone doesn't change what the README says.
      const strip = (v) => JSON.stringify(v, (k, x) => (k === 'version' || k === 'sha' || k === 'ref' ? undefined : x))
      const before = show(from, c.from ?? p), after = show(head, p)
      if (before == null || strip(parse(before)) !== strip(parse(after))) add('possible', 'plugin', p, `${p} ${before == null ? 'was added' : 'changed'}`, 'Install / What it does')
      continue
    }
    if (/^action\.ya?ml$/.test(p)) { add('likely', 'action', p, `${p} changed (inputs and outputs are usually documented)`, 'Usage'); continue }

    if (SOURCE.test(p) && scanned++ < (opts.maxScan ?? Infinity)) {
      const lines = changedLines(patch(p))
      const plus = lines.filter((l) => l.sign === '+').map((l) => l.text).join('\n')
      const minus = lines.filter((l) => l.sign === '-').map((l) => l.text).join('\n')
      const grab = (text, res) => new Set(res.flatMap((re) => [...text.matchAll(re)].map((m) => m[1])))
      const envAdded = [...grab(plus, ENV_RE)].filter((v) => !grab(minus, ENV_RE).has(v) && !mentions(v) && !/^(NODE_ENV|CI|HOME|PATH|DEBUG)$/.test(v))
      if (envAdded.length) add('likely', 'env', p, `reads new environment variables the README doesn't name: ${envAdded.join(', ')}`, 'Configuration')
      const flagsPlus = grab(plus, [FLAG_RE]), flagsMinus = grab(minus, [FLAG_RE])
      const flagsGone = [...flagsMinus].filter((f) => !flagsPlus.has(f) && mentions(f) && !(show(head, p) ?? '').includes(f))
      if (flagsGone.length) add('likely', 'flag', p, `flags the README uses are gone from the code: ${flagsGone.join(', ')}`, 'Usage')
      const flagsNew = [...flagsPlus].filter((f) => !flagsMinus.has(f) && !mentions(f))
      if (flagsNew.length && CLI_PATH.test(p)) add('possible', 'flag', p, `new flags the README doesn't name: ${flagsNew.join(', ')}`, 'Usage')
      else if (CLI_PATH.test(p) && c.status === 'A') add('possible', 'cli', p, `new CLI file ${p}`, 'Usage')
    }
  }
  const order = { likely: 0, possible: 1 }
  findings.sort((a, b) => order[a.level] - order[b.level])
  return { repo: top, readme, since, from, head, files: changes.length, readmeChanged, findings }
}

function parse(s) { try { return s == null ? null : JSON.parse(s) } catch { return null } }
function fmt(a, b) {
  const s = (v) => v === undefined ? 'unset' : JSON.stringify(v)
  const t = `: ${s(a)} → ${s(b)}`
  return t.length < 90 ? t : ''
}
function changedLines(diff) {
  return diff.split('\n').filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l)).map((l) => ({ sign: l[0], text: l.slice(1) }))
}
// Is this key = value line inside a README-facing TOML table?
function sectionOf(src, line) {
  if (!src) return false
  let table = ''
  for (const l of src.split('\n')) {
    const t = l.match(/^\s*\[\[?([^\]]+)\]\]?/)
    if (t) table = t[1]
    else if (l === line) return /^(project\.(scripts|gui-scripts|optional-dependencies|urls)|bin|features|tool\.poetry\.scripts)$/.test(table)
  }
  return false
}

export function format(r) {
  if (!r.readme) return 'No README found.'
  const head = `${r.readme}: ${r.files} file(s) changed since ${/^[0-9a-f]{40}$/.test(r.since) ? r.since.slice(0, 7) : r.since}${r.readmeChanged ? ' (the README changed too)' : ''}`
  if (!r.findings.length) return `${head}\nNothing README-facing changed.`
  return [head, ...r.findings.map((f) => `${f.level.padEnd(8)} ${f.kind.padEnd(15)} ${f.message}  [${f.section}]`)].join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2)
  const val = (flag) => { const i = args.indexOf(flag); return i === -1 ? undefined : args[i + 1] }
  const skip = new Set([val('--since'), val('--readme')])
  const repo = args.find((a) => !a.startsWith('--') && !skip.has(a)) ?? '.'
  let r
  try { r = drift(repo, { since: val('--since'), readme: val('--readme') }) } catch (e) {
    console.error(`Can't read ${repo} as a git repo: ${e.message.split('\n')[0]}`)
    process.exit(2)
  }
  console.log(args.includes('--json') ? JSON.stringify(r, null, 2) : format(r))
}
