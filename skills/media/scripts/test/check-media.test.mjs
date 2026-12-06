import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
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

test('a variant GIF counts its shot list as its source, and failed-capture leftovers are flagged', async () => {
  const { mkdtempSync, cpSync, copyFileSync, writeFileSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const dir = mkdtempSync(join(tmpdir(), 'fd-media-'))
  try {
    cpSync(join(here, 'fixtures', 'good'), dir, { recursive: true })
    const media = join(dir, '.github', 'readme')
    copyFileSync(join(media, 'checker.gif'), join(media, 'report-dark.gif'))
    writeFileSync(join(media, 'shots.json'), JSON.stringify({ url: 'http://x', variants: ['light', 'dark'], shots: [{ name: 'report' }] }))
    writeFileSync(join(media, 'report-light.failed.png'), '')
    writeFileSync(join(dir, 'README.md'), readFileSync(join(dir, 'README.md'), 'utf8') + '\n![The report loads and its table fills in](.github/readme/report-dark.gif)\n')
    const out = JSON.parse(spawnSync(process.execPath, [checker, dir, '--json'], { encoding: 'utf8' }).stdout)
    assert.ok(!out.findings.some((f) => f.rule === 'source' && f.message.includes('report-dark')), JSON.stringify(out.findings))
    assert.ok(out.findings.some((f) => f.level === 'warn' && f.rule === 'scratch' && f.message.includes('report-light.failed.png')))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
