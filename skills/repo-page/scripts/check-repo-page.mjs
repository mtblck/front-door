#!/usr/bin/env node
// Checks the repo page around a README against references/guidelines.md: the About
// description, website and topics, the latest release, community files and the
// package manifest the registry page is built from. Zero dependencies, Node 18+.
//
// Usage: node check-repo-page.mjs [repo dir] [--github <dir>] [--json]
//   repo dir   the repo checkout (default: current directory)
//   --github   a folder of JSON saved from the GitHub REST API (see SKILL.md):
//              repo.json, release.json, community.json. Without it, only local
//              files are checked.
// Reads only local files and never edits anything. Exit code 1 if any error.

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'

const args = process.argv.slice(2)
const json = args.includes('--json')
const ghIndex = args.indexOf('--github')
const ghDir = ghIndex === -1 ? null : resolve(args[ghIndex + 1] ?? '')
const positional = args.filter((a, i) => !a.startsWith('--') && (ghIndex === -1 || i !== ghIndex + 1))
const root = resolve(positional[0] ?? '.')
if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`No repo folder at ${root}`)
  process.exit(2)
}
const findings = []
const add = (level, rule, message) => findings.push({ level, rule, message })
const readJson = (p) => {
  if (!existsSync(p)) return undefined
  try { return JSON.parse(readFileSync(p, 'utf8')) } catch { add('warn', 'input', `${p} is not valid JSON`); return undefined }
}

// The README's tagline: the first plain sentence under the H1.
const readmePath = ['README.md', '.github/README.md', 'docs/README.md', 'readme.md'].map((p) => join(root, p)).find(existsSync)
const tagline = readmePath ? findTagline(readFileSync(readmePath, 'utf8')) : null
if (!readmePath) add('warn', 'readme', 'No README found; the repo page has nothing under the file list')
else if (!tagline) add('info', 'tagline', 'Could not find a one-sentence tagline under the H1 to compare with the About text')

function findTagline(text) {
  const out = []
  let fence = null
  for (const l of text.split('\n')) {
    const m = l.match(/^\s*(```+|~~~+)/)
    if (m) { fence = fence ? (l.trim().startsWith(fence) ? null : fence) : m[1]; continue }
    if (!fence) out.push(l)
  }
  const body = out.join('\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<h1\b[\s\S]*?<\/h1>/gi, '')
    .replace(/^#\s.*$/m, '')
  for (const block of body.split(/\n\s*\n/).slice(0, 12)) {
    if (/^\s*#{2,6}\s/.test(block)) return null // reached the first section
    const plain = block
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // images
      .replace(/<img\b[^>]*>/gi, '')
      .replace(/<a\b[^>]*>\s*<\/a>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*_`]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!plain || /\s[·|]\s/.test(plain)) continue // empty, badge row or nav row
    if (plain.split(' ').length >= 4) return plain.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? plain
  }
  return null
}

// Two descriptions "match" when they share most of their words; wording can differ a little.
const words = (s) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((w) => w.length > 2))
function similar(a, b) {
  const x = words(a), y = words(b)
  if (!x.size || !y.size) return false
  let shared = 0
  for (const w of x) if (y.has(w)) shared++
  return shared / Math.max(x.size, y.size) >= 0.6
}

// GitHub facts, saved from the REST API.
const repo = ghDir ? readJson(join(ghDir, 'repo.json')) : undefined
const release = ghDir ? readJson(join(ghDir, 'release.json')) : undefined
const community = ghDir ? readJson(join(ghDir, 'community.json')) : undefined
if (!ghDir) add('info', 'github', 'No --github folder: About, topics, website and releases not checked (SKILL.md says how to save them)')
else if (!repo) add('warn', 'github', `No repo.json in ${ghDir}: About, topics and website not checked`)

if (repo) {
  const desc = (repo.description ?? '').trim()
  if (!desc) add('error', 'about', 'The About description is empty: search results and link previews show nothing')
  else if (tagline && !similar(desc, tagline)) add('warn', 'about', `About ("${desc}") and README tagline ("${tagline}") say different things; use one sentence for both`)
  if (!repo.homepage) add('info', 'website', 'No website in About: add the docs site, app or registry page if there is one')
  const topics = repo.topics ?? []
  if (!topics.length) add('warn', 'topics', 'No topics: they are how people browse GitHub by subject')
  for (const t of topics) if (!/^[a-z0-9][a-z0-9-]{0,49}$/.test(t)) add('warn', 'topics', `Topic "${t}" isn't lowercase letters, numbers and hyphens, 50 characters or less`)
  if (repo.archived) add('info', 'archived', 'The repo is archived: say so at the top of the README and point to what replaced it')
  if (repo.fork) add('info', 'fork', "A fork: GitHub's community profile isn't available for forks")
}

// Latest release. release.json may hold GitHub's 404 body ({"message":"Not Found"}) when there is none.
if (ghDir && repo) {
  const none = !release || release.message === 'Not Found' || !release.published_at
  if (none) add('info', 'release', 'No releases: the sidebar shows no version or date. Publish one with notes when there is something to depend on')
  else if (repo.pushed_at) {
    const days = Math.round((Date.parse(repo.pushed_at) - Date.parse(release.published_at)) / 86400000)
    if (days > 180) add('info', 'release', `Latest release ${release.tag_name} is ${days} days older than the last push: the sidebar makes the project look quieter than it is`)
  }
}

// Community files: GitHub's profile when we have it, local files always (the profile skips SECURITY and SUPPORT).
const locate = (names) => ['.github', '', 'docs'].some((dir) => {
  const d = join(root, dir)
  if (!existsSync(d)) return false
  const entries = readdirSync(d).map((e) => e.toLowerCase())
  return names.some((n) => entries.includes(n.toLowerCase()))
})
const local = {
  license: locate(['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'COPYING', 'LICENSE-MIT', 'LICENSE-APACHE']),
  contributing: locate(['CONTRIBUTING.md']),
  code_of_conduct: locate(['CODE_OF_CONDUCT.md']),
  security: locate(['SECURITY.md']),
  support: locate(['SUPPORT.md']),
  issue_template: existsSync(join(root, '.github', 'ISSUE_TEMPLATE')) || locate(['ISSUE_TEMPLATE.md']),
  pull_request_template: locate(['PULL_REQUEST_TEMPLATE.md', 'pull_request_template.md']) || existsSync(join(root, '.github', 'PULL_REQUEST_TEMPLATE')),
}
const labels = {
  license: 'LICENSE', contributing: 'CONTRIBUTING', code_of_conduct: 'CODE_OF_CONDUCT', security: 'SECURITY',
  support: 'SUPPORT', issue_template: 'issue templates', pull_request_template: 'PR template',
}
const present = { ...local }
if (community?.files) {
  for (const k of ['license', 'contributing', 'code_of_conduct', 'issue_template', 'pull_request_template'])
    present[k] = present[k] || Boolean(community.files[k])
  if (typeof community.health_percentage === 'number' && community.health_percentage < 100)
    add('info', 'community', `GitHub's community profile is at ${community.health_percentage}%`)
}
if (!present.license) add('error', 'community', 'No LICENSE: without one, nobody may legally reuse the code')
const missing = ['contributing', 'security', 'code_of_conduct', 'issue_template', 'pull_request_template', 'support'].filter((k) => !present[k])
if (missing.length) add('info', 'community', `Not found: ${missing.map((k) => labels[k]).join(', ')}`)

// Issue templates count for the profile only with the keys GitHub requires.
const tdir = join(root, '.github', 'ISSUE_TEMPLATE')
if (existsSync(tdir)) {
  for (const f of readdirSync(tdir)) {
    if (/^config\.ya?ml$/i.test(f)) continue
    const src = readFileSync(join(tdir, f), 'utf8')
    if (/\.md$/i.test(f)) {
      const fm = src.match(/^---\s*\n([\s\S]*?)\n---/)?.[1] ?? ''
      const lack = ['name', 'about'].filter((k) => !new RegExp(`^${k}:\\s*\\S`, 'm').test(fm))
      if (lack.length) add('warn', 'issue-template', `.github/ISSUE_TEMPLATE/${f} has no ${lack.join(' or ')} in its front matter, so GitHub doesn't count it`)
    } else if (/\.ya?ml$/i.test(f)) {
      const lack = ['name', 'description'].filter((k) => !new RegExp(`^${k}:\\s*\\S`, 'm').test(src))
      if (lack.length) add('warn', 'issue-template', `.github/ISSUE_TEMPLATE/${f} has no top-level ${lack.join(' or ')}, so GitHub doesn't count it`)
    }
  }
}

// Package manifests: the registry page is a second front door, built from these fields.
const manifests = []
{
  const missingFields = (name, fields) => fields.length &&
    add('info', 'manifest', `${name} has no ${fields.join(', ')}; the registry page and its search use them`)
  const compare = (name, desc) => {
    manifests.push({ file: name, description: desc ?? null })
    const about = (repo?.description ?? '').trim()
    const target = tagline || about
    if (desc && target && !similar(desc, target))
      add('warn', 'manifest', `${name} description ("${desc}") differs from the ${tagline ? 'README tagline' : 'About text'}; registry search, the package page and GitHub should say the same thing`)
  }
  const pkgPath = join(root, 'package.json')
  if (existsSync(pkgPath)) {
    let pkg = null
    try { pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) } catch { add('info', 'manifest', 'package.json is not valid JSON') }
    if (pkg && !pkg.private) {
      missingFields('package.json', ['description', 'repository', 'homepage', 'keywords'].filter((f) => !pkg[f] || (Array.isArray(pkg[f]) && !pkg[f].length)))
      compare('package.json', pkg.description)
    }
  }
  // TOML is read with line patterns, not a parser: enough to see whether a key is set in a section.
  const section = (src, name) => {
    const m = src.match(new RegExp(`^\\[${name.replace('.', '\\.')}\\]\\s*$([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))`, 'm'))
    return m ? m[1] : null
  }
  const hasKey = (body, key) => new RegExp(`^${key}\\s*=|^${key}\\.`, 'm').test(body)
  const strKey = (body, key) => body.match(new RegExp(`^${key}\\s*=\\s*["']([^"']*)["']`, 'm'))?.[1]
  const pyPath = join(root, 'pyproject.toml')
  if (existsSync(pyPath)) {
    const src = readFileSync(pyPath, 'utf8')
    const project = section(src, 'project')
    if (project !== null) {
      const fields = ['description', 'keywords'].filter((k) => !hasKey(project, k))
      if (!hasKey(project, 'urls') && section(src, 'project.urls') === null) fields.push('[project.urls]')
      missingFields('pyproject.toml', fields)
      compare('pyproject.toml', strKey(project, 'description'))
    }
  }
  const cargoPath = join(root, 'Cargo.toml')
  if (existsSync(cargoPath)) {
    const pkg = section(readFileSync(cargoPath, 'utf8'), 'package')
    if (pkg !== null && !/^publish\s*=\s*false/m.test(pkg)) {
      missingFields('Cargo.toml', ['description', 'repository', 'keywords', 'categories'].filter((k) => !hasKey(pkg, k)))
      const kw = pkg.match(/^keywords\s*=\s*\[([^\]]*)\]/m)?.[1]
      if (kw) {
        const list = [...kw.matchAll(/["']([^"']*)["']/g)].map((m) => m[1])
        if (list.length > 5 || list.some((k) => k.length > 20)) add('warn', 'manifest', 'Cargo.toml keywords: crates.io allows at most 5, each 20 characters or less')
      }
      compare('Cargo.toml', strKey(pkg, 'description'))
    }
  }
}

// Report.
const order = { error: 0, warn: 1, info: 2 }
findings.sort((a, b) => order[a.level] - order[b.level])
const summary = {
  root, readme: readmePath ?? null, tagline, github: Boolean(repo),
  about: repo?.description ?? null, homepage: repo?.homepage || null, topics: repo?.topics ?? null,
  latestRelease: release?.tag_name ? { tag: release.tag_name, published: release.published_at } : null,
  community: present, manifests,
}
if (json) console.log(JSON.stringify({ summary, findings }, null, 2))
else {
  console.log(`${root}: tagline ${tagline ? `"${tagline}"` : '-'}; GitHub facts ${repo ? 'read' : 'not given'}`)
  if (!findings.length) console.log('No findings.')
  for (const f of findings) console.log(`${f.level.padEnd(5)} ${f.rule.padEnd(15)}${f.message}`)
}
process.exit(findings.some((f) => f.level === 'error') ? 1 : 0)
