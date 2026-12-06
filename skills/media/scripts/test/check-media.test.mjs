import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const checker = join(here, '..', 'check-media.mjs')

function run(fixture) {
  try {
    const out = execFileSync(process.execPath, [checker, join(here, 'fixtures', fixture), '--json'], { encoding: 'utf8' })
    return { code: 0, ...JSON.parse(out) }
  } catch (e) {
    return { code: e.status, ...JSON.parse(e.stdout) }
  }
}
const rules = (r) => r.findings.map((f) => `${f.level} ${f.rule}`)

test('a README with a hero, a looping GIF, alt text and its scene has no errors or warnings', () => {
  const r = run('good')
  assert.equal(r.code, 0)
  assert.deepEqual(r.findings.filter((f) => f.level !== 'info'), [])
  assert.deepEqual(r.summary, { images: 2, animated: 1, animatedMB: 0 })
})

test('GIF headers are read: size, frames, length and the loop flag', () => {
  const gif = run('good').files.find((f) => f.kind === 'gif')
  assert.equal(gif.width, 48)
  assert.equal(gif.frames, 10)
  assert.equal(gif.ms, 2000)
  assert.equal(gif.loops, true)
  const long = run('bad').files.find((f) => f.kind === 'gif')
  assert.equal(long.loops, false)
})

test('the scene next to a GIF counts as its source', () => {
  assert.ok(!rules(run('good')).includes('info source'))
})

test('images inside code fences are not checked', () => {
  assert.equal(run('good').files.length, 2)
})

test('a long, non-looping GIF with no alt text and no source is flagged', () => {
  const r = rules(run('bad'))
  for (const want of ['warn length', 'warn loop', 'warn alt', 'info source']) assert.ok(r.includes(want), want)
})

test('no image near the top and an unlinked homepage are noted', () => {
  const r = rules(run('bad'))
  assert.ok(r.includes('info hero'))
  assert.ok(r.includes('info demo-link'))
})
