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
  assert.deepEqual(r.summary, { images: 2, animated: 1, animatedMB: 0, pictures: 2, loops: 1, features: 0 })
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

// Writes a README (and any files) to a temp repo, runs the checker, and cleans up.
async function runText(readme, files = {}) {
  const { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const dir = mkdtempSync(join(tmpdir(), 'fd-media-'))
  try {
    writeFileSync(join(dir, 'README.md'), readme)
    for (const [name, body] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true })
      if (body.startsWith('copy:')) copyFileSync(join(here, 'fixtures', body.slice(5)), join(dir, name))
      else writeFileSync(join(dir, name), body)
    }
    return JSON.parse(spawnSync(process.execPath, [checker, dir, '--json'], { encoding: 'utf8' }).stdout)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const png = 'copy:good/.github/readme/hero.png'
const gifFile = 'copy:good/.github/readme/checker.gif'

test('a hero alone, with features listed, still gets loops recommended', async () => {
  const r = await runText([
    '# App', '', 'Turns photos into a PDF.', '',
    '<picture>', '  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.png">', '  <img alt="The app with six pages in a grid" src="docs/light.png">', '</picture>', '',
    '## Features', '', '- **Arrange** by dragging.', '- **Crop** any page.', '- **Export** a PDF.', '',
    '## License', '', 'MIT',
  ].join('\n'), { 'docs/dark.png': png, 'docs/light.png': png })
  assert.equal(r.summary.pictures, 1, 'light and dark sources are one picture')
  assert.deepEqual(r.features.map((f) => f.name), ['Arrange', 'Crop', 'Export'])
  const f = r.findings.find((x) => x.rule === 'one-image')
  assert.ok(f && f.message.includes('"Arrange"'), JSON.stringify(r.findings))
})

test('several stills and no loop: animating them is recommended', async () => {
  const r = await runText([
    '# Tool', '', '![The tool open on a project](a.png)', '', '## Styles', '', '### One', '', '![Style one](b.png)', '', '### Two', '', '![Style two](c.png)',
  ].join('\n'), { 'a.png': png, 'b.png': png, 'c.png': png })
  assert.ok(r.findings.some((x) => x.rule === 'stills'), JSON.stringify(r.findings))
  assert.ok(!r.findings.some((x) => x.rule === 'one-image'))
})

test('a section with no picture beside siblings that have one is named', async () => {
  const r = await runText([
    '# Kit', '', '![Every style in a row](hero.gif)', '', '## Styles', '', '### One', '', '![Style one moving](a.gif)', '', '### Two', '', '![Style two moving](b.gif)', '', '### Portraits', '', 'Text only.', '',
    '## Contributing', '', 'PRs welcome.',
  ].join('\n'), { 'hero.gif': gifFile, 'a.gif': gifFile, 'b.gif': gifFile })
  const f = r.findings.find((x) => x.rule === 'unshown')
  assert.ok(f && f.message.includes('"Portraits"') && !f.message.includes('Contributing'), JSON.stringify(r.findings))
  assert.ok(!r.findings.some((x) => x.rule === 'stills'))
})

test('an SVG with CSS keyframes counts as moving, and a logo alone does not count as showing the project', async () => {
  const moving = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="200"><style>@keyframes b{50%{opacity:0}}</style></svg>'
  const r = await runText('# Kit\n\n![Avatars blinking](banner.svg)\n', { 'banner.svg': moving })
  assert.equal(r.files[0].kind, 'svg')
  assert.equal(r.files[0].animated, true)
  assert.equal(r.summary.loops, 1)
  const logo = await runText('# Kit\n\n<img src="brand/logo.svg" alt="Kit logo">\n\n## Features\n\n- **Fast** things.\n- **Small** things.\n', { 'brand/logo.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>' })
  const f = logo.findings.find((x) => x.rule === 'hero')
  assert.ok(f && /only images are logos/.test(f.message), JSON.stringify(logo.findings))
})

test('images that are damaged, not files or outside the repo are handled, not crashed on', async () => {
  const { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const dir = mkdtempSync(join(tmpdir(), 'fd-media-bad-'))
  try {
    const repo = join(dir, 'repo')
    mkdirSync(join(repo, 'folder'), { recursive: true })
    mkdirSync(join(repo, '.git'))
    writeFileSync(join(repo, 'empty.png'), '')
    writeFileSync(join(repo, 'short.gif'), 'GIF89a')
    writeFileSync(join(dir, 'outside.png'), readFileSync(join(here, 'fixtures', 'good', '.github', 'readme', 'hero.png')))
    symlinkSync('/dev/zero', join(repo, 'endless.png'))
    const up = '../'.repeat(30)
    writeFileSync(join(repo, 'README.md'), `# x\n\n${['empty.png', 'short.gif', 'folder', '100%.png', '../outside.png', 'endless.png', `${up}dev/zero`].map((f) => `![what it shows](${f})`).join('\n')}\n`)
    const r = spawnSync(process.execPath, [checker, repo, '--json'], { encoding: 'utf8', timeout: 20000 })
    assert.equal(r.status, 0, r.stderr)
    const out = JSON.parse(r.stdout)
    assert.deepEqual(out.findings.filter((f) => f.rule === 'unreadable').map((f) => f.message), [
      "empty.png can't be read as an image: it's empty", "short.gif can't be read as an image: it's damaged or cut short", "folder can't be read as an image: it's not a file"])
    assert.deepEqual(out.files.map((f) => f.file), ['empty.png', 'short.gif', 'folder'])
    assert.equal(out.findings.filter((f) => f.rule === 'outside').length, 3)
    // A package's README may show an image from elsewhere in its repo. Its shot list isn't read if it's a link out.
    mkdirSync(join(repo, 'packages', 'a'), { recursive: true })
    writeFileSync(join(repo, 'packages', 'a', 'README.md'), '# a\n\n![](../../loop.gif)\n')
    writeFileSync(join(repo, 'loop.gif'), readFileSync(join(here, 'fixtures', 'good', '.github', 'readme', 'checker.gif')))
    symlinkSync('/dev/zero', join(repo, 'shots.json'))
    const nested = spawnSync(process.execPath, [checker, join(repo, 'packages', 'a'), '--json'], { encoding: 'utf8', timeout: 20000 })
    assert.deepEqual(JSON.parse(nested.stdout).findings.map((f) => f.rule).filter((x) => x === 'alt' || x === 'source'), ['alt', 'source'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
