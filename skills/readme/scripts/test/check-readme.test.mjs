import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const checker = join(here, '..', 'check-readme.mjs')

function run(fixture) {
  try {
    const out = execFileSync(process.execPath, [checker, join(here, 'fixtures', fixture, 'README.md'), '--json'], { encoding: 'utf8' })
    return { code: 0, ...JSON.parse(out) }
  } catch (e) {
    return { code: e.status, ...JSON.parse(e.stdout) }
  }
}

test('a clean README has no errors or warnings', () => {
  const r = run('good')
  assert.equal(r.code, 0)
  const loud = r.findings.filter((f) => f.level !== 'info')
  assert.deepEqual(loud, [])
  assert.equal(r.summary.badges, 2)
})

test('a wordmark inside a multi-line <h1> counts as the H1', () => {
  const r = run('good')
  assert.ok(!r.findings.some((f) => f.rule === 'h1'))
})

test('problems in a bad README are each reported', () => {
  const r = run('bad')
  assert.equal(r.code, 1)
  const rules = new Set(r.findings.map((f) => f.rule))
  for (const rule of ['placeholder', 'h1', 'alt', 'broken-image', 'broken-link', 'anchor', 'badges', 'wording', 'unfinished', 'heading-skip', 'license'])
    assert.ok(rules.has(rule), `expected a ${rule} finding`)
})

test('commands name scripts, make targets and files that exist', () => {
  const r = run('commands')
  const cmds = r.findings.filter((f) => f.rule === 'command').map((f) => `${f.line} ${f.message}`)
  assert.deepEqual(cmds, [
    '20 `npm run deploy`: no "deploy" script in package.json',
    '27 `pnpm run storybook`: no "storybook" script in packages/web/package.json',
    '28 `make serve`, but no Makefile in packages/web',
    "29 `node` runs ./scripts/missing.mjs, which isn't in packages/web",
  ])
  assert.ok(r.findings.every((f) => f.level !== 'error'))
})

test('a package.json without registry fields gets a manifest note', () => {
  const r = run('commands')
  const m = r.findings.find((f) => f.rule === 'manifest')
  assert.equal(m?.level, 'info')
  assert.match(m.message, /description, repository, homepage, keywords/)
  assert.ok(!run('good').findings.some((f) => f.rule === 'manifest' || f.rule === 'command'))
})
