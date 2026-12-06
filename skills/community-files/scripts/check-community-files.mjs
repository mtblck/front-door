#!/usr/bin/env node
// Checks a repo's community files against references/guidelines.md: CONTRIBUTING,
// SECURITY, CODE_OF_CONDUCT, SUPPORT, issue forms and templates, the issue chooser
// config, the PR template, and AI-agent workflows that issues and comments can start.
// Zero dependencies, Node 18+. YAML is read with line patterns, not a parser.
//
// Usage: node check-community-files.mjs [repo dir] [--json]
// Reads only local files and never edits anything. Exit code 1 if any error.

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { resolve, join, relative } from 'node:path'

const args = process.argv.slice(2)
const json = args.includes('--json')
const root = resolve(args.find((a) => !a.startsWith('--')) ?? '.')
if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`No repo folder at ${root}`)
  process.exit(2)
}
const findings = []
const add = (level, rule, message, file) => findings.push({ level, rule, message, file: file ? relative(root, file) : undefined })
const read = (p) => readFileSync(p, 'utf8')

// Where each file lives. GitHub reads .github first, then the root, then docs.
const dirs = ['.github', '', 'docs']
function locateAll(name) {
  const hits = []
  for (const d of dirs) {
    const dir = join(root, d)
    if (!existsSync(dir)) continue
    for (const e of readdirSync(dir)) if (e.toLowerCase() === name.toLowerCase() && statSync(join(dir, e)).isFile()) hits.push(join(dir, e))
  }
  return hits
}
const files = {}
for (const [key, name] of [['contributing', 'CONTRIBUTING.md'], ['security', 'SECURITY.md'], ['conduct', 'CODE_OF_CONDUCT.md'], ['support', 'SUPPORT.md'], ['pr', 'pull_request_template.md']]) {
  const hits = locateAll(name)
  if (hits.length > 1) add('warn', 'duplicate', `${name} exists in ${hits.length} places (${hits.map((h) => relative(root, h) || '.').join(', ')}); GitHub shows the first of .github, root, docs, so the others drift`)
  files[key] = hits[0] ?? null
}

const missing = []
if (!files.contributing) missing.push('CONTRIBUTING.md')
if (!files.security) missing.push('SECURITY.md')
if (!files.conduct) missing.push('CODE_OF_CONDUCT.md')
if (!files.pr) missing.push('pull request template')
if (missing.length) add('info', 'missing', `Not found: ${missing.join(', ')}`)
if (!files.support) add('info', 'missing', 'No SUPPORT.md: optional, but it keeps "how do I…" questions out of the bug tracker')

// Text checks on every file we found.
const contactRe = /[\w.+-]+@[\w-]+\.[\w.-]+|https?:\/\/\S+|security\/advisories|report a vulnerability/i
const allText = []
for (const p of Object.values(files)) if (p) allText.push([p, read(p)])
const tdir = join(root, '.github', 'ISSUE_TEMPLATE')
const templates = existsSync(tdir) ? readdirSync(tdir).filter((f) => /\.(md|ya?ml)$/i.test(f)).map((f) => join(tdir, f)) : []
for (const p of templates) allText.push([p, read(p)])

for (const [p, text] of allText) {
  if (/\{\{[^}]+\}\}/.test(text)) add('error', 'placeholder', 'Unfilled template placeholder', p)
  // Contributor Covenant placeholders: 2.x uses [INSERT CONTACT METHOD], 3.0 uses [NOTE: ...].
  for (const cov of text.matchAll(/\[INSERT [A-Z ]+\]|\[NOTE: [^\]]{0,60}/g))
    add('error', 'placeholder', `Unfilled placeholder ${cov[0].length > 40 ? cov[0].slice(0, 40) + '…' : cov[0]}`, p)
  if (/\b(TODO|TBD|lorem ipsum)\b/i.test(text)) add('warn', 'unfinished', 'Unfinished text (TODO, TBD or lorem ipsum)', p)
}

if (files.conduct && !contactRe.test(read(files.conduct)))
  add('warn', 'conduct-contact', 'Names no way to report a problem (an email address or a link)', files.conduct)

if (files.security) {
  const text = read(files.security)
  if (!contactRe.test(text)) add('warn', 'security-contact', 'Gives no private way to report: an email address or the repo\'s "Report a vulnerability" link (/security/advisories/new)', files.security)
  if (/(open|file|create)\s+(a|an)\s+(public\s+)?(github\s+)?issue/i.test(text) && !/(do not|don't|never|not)\s+(open|file|create)/i.test(text))
    add('warn', 'security-public', 'Seems to send reports to public issues; vulnerabilities should be reported privately', files.security)
}

// Commands in CONTRIBUTING must exist.
if (files.contributing) {
  // Wrapped prose lines are joined, so a command split across two lines reads whole.
  const text = read(files.contributing).replace(/([^\n])\n(?=[^\n#>*|`-])/g, '$1 ')
  const scriptsIn = (dir) => {
    const p = join(dir, 'package.json')
    if (!existsSync(p)) return null
    try { return JSON.parse(read(p)).scripts ?? {} } catch { return null }
  }
  const rootScripts = scriptsIn(root)
  if (rootScripts) {
    const seen = new Set()
    for (const m of text.matchAll(/\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+([\w:.-]+)|(test|start)\b)([^\n`;&|]*)/g)) {
      const name = m[1] ?? m[2]
      // A workspace or folder flag runs the script from another package.json.
      const ws = m[3].match(/(?:^|\s)(?:-w|--workspace|-C|--dir|--prefix|--cwd)(?:=|\s+)(\S+)/)
      if (/(?:^|\s)(?:--filter|-F|--workspaces|-ws)\b/.test(m[3])) continue
      const where = ws ? ws[1] : '.'
      const key = `${where}:${name}`
      if (seen.has(key)) continue
      seen.add(key)
      const scripts = ws ? scriptsIn(join(root, ws[1])) : rootScripts
      if (!scripts) continue // a workspace named by package name, not path: can't tell
      if (!(name in scripts)) add('warn', 'command', `Runs "${m[0].trim()}", but ${ws ? ws[1] + '/' : ''}package.json has no "${name}" script`, files.contributing)
    }
  }
}

// Issue forms and templates.
const allowedTypes = new Set(['markdown', 'textarea', 'input', 'dropdown', 'checkboxes', 'upload'])
const names = new Map()
let formsOrTemplates = 0
for (const p of templates) {
  const f = p.slice(tdir.length + 1)
  const text = read(p)
  if (/^config\.ya?ml$/i.test(f)) continue
  formsOrTemplates++
  let name
  if (/\.md$/i.test(f)) {
    const fm = text.match(/^---\s*\n([\s\S]*?)\n---/)?.[1] ?? ''
    const lack = ['name', 'about'].filter((k) => !new RegExp(`^${k}:\\s*\\S`, 'm').test(fm))
    if (lack.length) add('error', 'issue-template', `No ${lack.join(' or ')} in the front matter, so GitHub doesn't offer it`, p)
    name = fm.match(/^name:\s*["']?(.*?)["']?\s*$/m)?.[1]
  } else {
    const lack = ['name', 'description', 'body'].filter((k) => !new RegExp(`^${k}:`, 'm').test(text))
    if (lack.length) add('error', 'issue-form', `Missing top-level ${lack.join(', ')}; an issue form needs name, description and body`, p)
    name = text.match(/^name:\s*["']?(.*?)["']?\s*$/m)?.[1]
    if (name !== undefined && name.length <= 3) add('error', 'issue-form', `name "${name}" must be more than 3 characters`, p)
    const body = text.split(/^body:\s*$/m)[1] ?? ''
    const items = body.split(/^\s*-\s+type:/m).slice(1)
    if (!items.length && /^body:/m.test(text)) add('error', 'issue-form', 'body has no elements', p)
    const ids = new Set()
    let fields = 0
    for (const item of items) {
      const type = item.match(/^\s*["']?(\w+)/)?.[1]
      if (!allowedTypes.has(type)) { add('error', 'issue-form', `Unknown element type "${type}"; use ${[...allowedTypes].join(', ')}`, p); continue }
      if (type === 'markdown') {
        if (!/^\s+value:/m.test(item)) add('error', 'issue-form', 'A markdown element needs attributes.value', p)
        continue
      }
      fields++
      if (!/^\s+label:\s*\S/m.test(item)) add('error', 'issue-form', `A ${type} element needs attributes.label`, p)
      const id = item.match(/^\s+id:\s*["']?(.*?)["']?\s*$/m)?.[1]
      if (id) {
        if (!/^[A-Za-z0-9_-]+$/.test(id)) add('error', 'issue-form', `id "${id}" may only use letters, numbers, - and _`, p)
        if (ids.has(id)) add('error', 'issue-form', `id "${id}" is used twice`, p)
        ids.add(id)
      }
    }
    if (items.length && !fields) add('warn', 'issue-form', 'Only markdown elements: the form asks the reporter nothing', p)
  }
  if (name) {
    if (names.has(name)) add('error', 'issue-template', `name "${name}" is also used by ${names.get(name)}; template names must be unique`, p)
    else names.set(name, f)
  }
}

// The issue chooser config.
const configPath = ['config.yml', 'config.yaml'].map((f) => join(tdir, f)).find(existsSync)
if (configPath) {
  const text = read(configPath)
  if (/^blank_issues_enabled:\s*false/m.test(text) && !formsOrTemplates)
    add('warn', 'issue-config', 'Blank issues are off and there are no templates: people without write access can only use the contact links', configPath)
  const links = (text.split(/^contact_links:\s*$/m)[1] ?? '').split(/^\s*-\s+/m).slice(1)
  for (const l of links) {
    const lack = ['name', 'url', 'about'].filter((k) => !new RegExp(`(^|\\n)\\s*${k}:\\s*\\S`).test(l))
    if (lack.length) add('warn', 'issue-config', `A contact link has no ${lack.join(' or ')}`, configPath)
    const url = l.match(/url:\s*["']?(\S+?)["']?\s*$/m)?.[1]
    if (url && !/^https?:\/\//.test(url)) add('warn', 'issue-config', `Contact link URL "${url}" isn't an absolute http(s) URL`, configPath)
  }
}

// AI agents that issues and comments can start. An issue template invites strangers to write
// text an agent will read; a workflow that runs an agent on those events should check who wrote it.
const wdir = join(root, '.github', 'workflows')
if (existsSync(wdir)) {
  const agentRe = /uses:\s*["']?(anthropics\/claude-code-action|anthropics\/claude-code-base-action|openai\/codex-action|google-github-actions\/run-gemini-cli)@/i
  for (const f of readdirSync(wdir).filter((n) => /\.ya?ml$/i.test(n))) {
    const p = join(wdir, f)
    const text = read(p)
    if (!agentRe.test(text)) continue
    const onBlock = text.match(/^on:\s*([\s\S]*?)(?=^\S)/m)?.[1] ?? text.match(/^on:\s*(.*)$/m)?.[1] ?? ''
    const events = ['issues', 'issue_comment', 'discussion', 'discussion_comment', 'pull_request_target', 'pull_request_review_comment', 'pull_request_review'].filter((e) => new RegExp(`(^|[\\s,\\[])${e}(:|[\\s,\\]]|$)`, 'm').test(onBlock))
    if (!events.length) continue
    if (!/author_association/.test(text) && !/allowed_(non_write_)?users|allowed_bots/.test(text))
      add('warn', 'agent-trigger', `Runs an AI agent on ${events.join(', ')} with no author_association check: anyone who can open an issue or comment can put instructions in front of it`, p)
  }
}

if (!['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'COPYING'].some((n) => existsSync(join(root, n))))
  add('info', 'license', 'No LICENSE at the root; the repo-page skill covers choosing one with the user')

// Report.
const order = { error: 0, warn: 1, info: 2 }
findings.sort((a, b) => order[a.level] - order[b.level] || (a.file ?? '').localeCompare(b.file ?? ''))
const summary = {
  root,
  files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v ? relative(root, v) : null])),
  issueTemplates: templates.map((p) => relative(root, p)),
}
if (json) console.log(JSON.stringify({ summary, findings }, null, 2))
else {
  console.log(`${root}: ${Object.values(files).filter(Boolean).length} community files, ${templates.length} issue template files`)
  if (!findings.length) console.log('No findings.')
  for (const f of findings) console.log(`${f.level.padEnd(5)} ${f.rule.padEnd(17)}${f.file ? `${f.file}: ` : ''}${f.message}`)
}
process.exit(findings.some((f) => f.level === 'error') ? 1 : 0)
