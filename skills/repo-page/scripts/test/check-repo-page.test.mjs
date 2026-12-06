import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const checker = join(here, '..', 'check-repo-page.mjs')

function run(fixture, withGithub = true) {
  const dir = join(here, 'fixtures', fixture)
  const args = [checker, dir, '--json']
  if (withGithub) args.push('--github', join(dir, 'github'))
  try {
    return { code: 0, ...JSON.parse(execFileSync(process.execPath, args, { encoding: 'utf8' })) }
  } catch (e) {
    return { code: e.status, ...JSON.parse(e.stdout) }
  }
}

test('a complete repo page has no findings', () => {
  const r = run('good')
  assert.equal(r.code, 0)
  assert.deepEqual(r.findings, [])
  assert.equal(r.summary.tagline, 'A command-line JSON formatter that keeps comments.')
  assert.equal(r.summary.latestRelease.tag, 'v1.2.0')
})

test('the tagline skips badge and nav rows', () => {
  const r = run('good')
  assert.ok(!/·/.test(r.summary.tagline))
})

test('problems on a bare repo page are each reported', () => {
  const r = run('bad')
  assert.equal(r.code, 1)
  const has = (rule, re) => r.findings.some((f) => f.rule === rule && re.test(f.message))
  assert.ok(has('about', /empty/))
  assert.ok(has('topics', /Image Tools/))
  assert.ok(has('website', /No website/))
  assert.ok(has('release', /No releases/))
  assert.ok(has('community', /No LICENSE/))
  assert.ok(has('community', /28%/))
  assert.ok(has('issue-template', /name or about/))
  assert.ok(has('manifest', /package\.json description \("Utilities"\) differs/))
  assert.ok(has('manifest', /package\.json has no repository, homepage, keywords/))
  assert.ok(has('manifest', /Cargo\.toml keywords/))
  assert.ok(has('manifest', /Cargo\.toml has no description, repository, categories/))
})

test('without GitHub facts it checks local files and says what it skipped', () => {
  const r = run('good', false)
  assert.equal(r.code, 0)
  assert.equal(r.summary.github, false)
  assert.deepEqual(r.findings.map((f) => f.rule), ['github'])
})

test('a release 10 days before the last push is not flagged', () => {
  const r = run('good')
  assert.ok(!r.findings.some((f) => f.rule === 'release'))
})
