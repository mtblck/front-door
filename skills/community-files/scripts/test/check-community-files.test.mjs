import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { mkdtempSync, mkdirSync, cpSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'

const here = dirname(fileURLToPath(import.meta.url))
const checker = join(here, '..', 'check-community-files.mjs')
const templates = join(here, '..', '..', 'templates')

function run(dir) {
  try {
    return { code: 0, ...JSON.parse(execFileSync(process.execPath, [checker, dir, '--json'], { encoding: 'utf8' })) }
  } catch (e) {
    return { code: e.status, ...JSON.parse(e.stdout) }
  }
}

test('filled-in community files pass', () => {
  const r = run(join(here, 'fixtures', 'good'))
  assert.equal(r.code, 0)
  assert.deepEqual(r.findings.filter((f) => f.level !== 'info'), [])
  assert.equal(r.summary.files.conduct, '.github/CODE_OF_CONDUCT.md')
})

test('a guarded agent workflow is not flagged', () => {
  const r = run(join(here, 'fixtures', 'good'))
  assert.ok(!r.findings.some((f) => f.rule === 'agent-trigger'))
})

test('problems in community files are each reported', () => {
  const r = run(join(here, 'fixtures', 'bad'))
  assert.equal(r.code, 1)
  const has = (rule, re) => r.findings.some((f) => f.rule === rule && re.test(f.message))
  assert.ok(has('issue-template', /name or about/))
  assert.ok(has('issue-form', /Missing top-level description/))
  assert.ok(has('issue-form', /more than 3 characters/))
  assert.ok(has('issue-form', /Unknown element type "text"/))
  assert.ok(has('issue-form', /needs attributes\.label/))
  assert.ok(has('issue-form', /id "steps taken"/))
  assert.ok(has('placeholder', /INSERT CONTACT METHOD/))
  assert.ok(has('placeholder', /\[NOTE: describe your means/))
  assert.ok(has('duplicate', /CONTRIBUTING\.md exists in 2 places/))
  assert.ok(has('issue-config', /no about/))
  assert.ok(has('issue-config', /isn't an absolute/))
  assert.ok(has('agent-trigger', /issues, issue_comment/))
  assert.ok(has('conduct-contact', /no way to report/))
  assert.ok(has('security-contact', /no private way/))
  assert.ok(has('security-public', /public issues/))
  assert.ok(has('command', /npm run dev/))
  assert.ok(!has('command', /npm test/))
  assert.ok(has('unfinished', /TODO/))
})

test('the shipped templates are well formed: only their placeholders are flagged', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cf-'))
  mkdirSync(join(dir, '.github', 'ISSUE_TEMPLATE'), { recursive: true })
  for (const f of readdirSync(templates)) if (f.endsWith('.md')) cpSync(join(templates, f), join(dir, f))
  cpSync(join(templates, 'ISSUE_TEMPLATE'), join(dir, '.github', 'ISSUE_TEMPLATE'), { recursive: true })
  const r = run(dir)
  const structural = r.findings.filter((f) => ['issue-form', 'issue-template', 'duplicate', 'security-contact', 'security-public'].includes(f.rule))
  assert.deepEqual(structural, [])
  assert.ok(r.findings.some((f) => f.rule === 'placeholder'))
})

test('CONTRIBUTING commands run in a workspace are checked against that package', async () => {
  const { writeFileSync } = await import('node:fs')
  const dir = mkdtempSync(join(tmpdir(), 'fd-cf-ws-'))
  mkdirSync(join(dir, 'packages', 'lib'), { recursive: true })
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { test: 'vitest' } }))
  writeFileSync(join(dir, 'packages', 'lib', 'package.json'), JSON.stringify({ scripts: { check: 'publint' } }))
  writeFileSync(join(dir, 'CONTRIBUTING.md'), '# Contributing\n\nRun `npm test`. `npm run check -w\npackages/lib` checks the package; `npm run lint -w packages/lib` lints it.\n')
  const r = run(dir)
  const cmds = r.findings.filter((f) => f.rule === 'command').map((f) => f.message)
  assert.ok(!cmds.some((m) => /"check"/.test(m)), cmds.join('\n'))
  assert.ok(cmds.some((m) => /packages\/lib\/package\.json has no "lint"/.test(m)), cmds.join('\n'))
})
