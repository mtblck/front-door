// Records the test app in fixtures/app with capture.mjs: sign-in, waits, new steps, redaction, variants and the
// failure report. Skipped where Playwright's Chromium or FFmpeg is missing (CI has neither).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { start } from './fixtures/app/server.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const capture = join(here, '..', 'capture.mjs')

function canRecord() {
  try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }) } catch { return false }
  for (const from of [process.cwd() + '/', import.meta.url]) { try { createRequire(from).resolve('playwright'); return true } catch {} }
  try { createRequire(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim() + '/').resolve('playwright'); return true } catch { return false }
}
const skip = canRecord() ? false : 'needs Playwright and FFmpeg'

const gifSize = (f) => { const b = readFileSync(f); return [b.readUInt16LE(6), b.readUInt16LE(8)] }
// The darkest pixel of a GIF's last frame, 0 (black) to 255 (white).
const darkest = (f) => Math.min(...execFileSync('ffmpeg', ['-loglevel', 'error', '-sseof', '-0.1', '-i', f, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']))
// The darkest pixel of each 40 px row of an image's last frame, right of the drawn cursor resting in the corner.
const darkestRows = (f, rows, last = ['-sseof', '-0.1']) => {
  const px = execFileSync('ffmpeg', ['-loglevel', 'error', ...last, '-i', f, '-frames:v', '1', '-vf', `crop=360:${rows * 40}:30:0`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
  return Array.from({ length: rows }, (_, i) => Math.min(...px.subarray(i * 40 * 360, (i + 1) * 40 * 360)))
}
const runCapture = (args, env = {}) => new Promise((r) => execFile(process.execPath, [capture, ...args], { env: { ...process.env, ...env }, timeout: 180000 }, (e, stdout, stderr) => r({ code: e ? e.code : 0, stdout, stderr })))

test('records a signed-in app in variants, redacts, and reports the shot that failed', { skip, timeout: 240000 }, async () => {
  const server = await start({ delay: 800 })
  const dir = mkdtempSync(join(tmpdir(), 'fd-capture-test-'))
  try {
    writeFileSync(join(dir, 'shots.json'), JSON.stringify({
      url: `http://127.0.0.1:${server.address().port}`,
      viewport: { width: 900, height: 600 },
      scale: 1,
      timeout: 4000,
      login: [
        { type: 'input[name=email]', text: 'demo.user@example.com', delay: 5 },
        { type: 'input[name=password]', env: 'FD_TEST_PASSWORD', delay: 5 },
        { click: 'button', until: '#load' },
      ],
      shots: [
        {
          name: 'report', start: '/', redact: ['email', 'token'], variants: ['light', 'phone-dark'], lead: 200, hold: 300,
          steps: [{ hover: '#account' }, { click: '#load', until: 'table' }, { press: 'Mod+K' }, { press: 'Escape' }, { scrollTo: '#pricing' }],
        },
        { name: 'key-redacted', start: '/', redact: ['token'], crop: '#key', pad: 0, lead: 100, hold: 200, steps: [{ hover: '#key' }] },
        { name: 'key-plain', start: '/', crop: '#key', pad: 0, lead: 100, hold: 200, steps: [{ hover: '#key' }] },
        { name: 'broken', start: '/', steps: [{ click: '#load' }, { click: '#missing', timeout: 1000 }] },
      ],
    }))
    const r = await runCapture([join(dir, 'shots.json')], { FD_TEST_PASSWORD: 'correct-horse' })
    assert.equal(r.code, 1, r.stderr)
    assert.deepEqual(gifSize(join(dir, 'report-light.gif')), [900, 600])
    assert.deepEqual(gifSize(join(dir, 'report-phone-dark.gif')), [393, 852])
    // The key is black text on a light card: plain, it has near-black pixels; redacted, only a grey blur.
    assert.ok(darkest(join(dir, 'key-plain.gif')) < 80, 'plain key shows dark glyphs')
    assert.ok(darkest(join(dir, 'key-redacted.gif')) > 100, `redacted key is blurred (darkest ${darkest(join(dir, 'key-redacted.gif'))})`)
    assert.ok(existsSync(join(dir, 'broken.failed.png')))
    const report = readFileSync(join(dir, 'capture-report.md'), 'utf8')
    assert.match(report, /4 of 5 recordings made, 1 failed/)
    assert.match(report, /\| broken \| step 2: click "#missing" \| Waited 1 s and gave up\. \(no element matches "#missing"\) \| \[broken\.failed\.png\]/)
    assert.match(r.stderr, /1 of 5 failed/)

    // A wrong password fails at the login step, records nothing and says where it stopped.
    const bad = await runCapture([join(dir, 'shots.json'), '--only', 'key-plain'], { FD_TEST_PASSWORD: 'wrong' })
    assert.equal(bad.code, 1)
    assert.match(bad.stderr, /login: login step 4: click "button": Waited 4 s after the step for "#load" to appear \(no element matches "#load"\)/)
    assert.ok(existsSync(join(dir, 'login.failed.png')))
  } finally {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('masks and redaction reach every kind of element, under a strict style policy, and in failure screenshots', { skip, timeout: 240000 }, async () => {
  const server = await start()
  const dir = mkdtempSync(join(tmpdir(), 'fd-capture-mask-'))
  const url = `http://127.0.0.1:${server.address().port}`
  const file = join(dir, 'shots.json')
  const write = (o) => writeFileSync(file, JSON.stringify({ url, viewport: { width: 600, height: 880 }, scale: 1, timeout: 1000, ...o }))
  const shot = (o) => ({ start: '/private', lead: 100, hold: 200, steps: [{ wait: 100 }], ...o })
  const hide = { redact: ['email'], mask: ['.name', '.card', '.not-here'] }
  const rows = 20
  const blurred = (f, last) => { const d = darkestRows(f, rows, last); assert.ok(d.every((v) => v > 170), `every row is blurred in ${f}: ${d}`) }
  try {
    write({ shots: [shot({ name: 'plain' }), shot({ name: 'hidden', ...hide }), shot({ name: 'selected', ...hide, start: '/private?selected' }), shot({ name: 'stuck', ...hide, steps: [{ click: '#nope' }] })] })
    const r = await runCapture([file])
    assert.equal(r.code, 1, r.stderr)
    const plain = darkestRows(join(dir, 'plain.gif'), rows)
    assert.ok(plain.every((v) => v < 60), `every row is readable without masks: ${plain}`)
    blurred(join(dir, 'hidden.gif'))
    blurred(join(dir, 'selected.gif'))
    // The last row's frame loads mid-recording: seen in the plain shot, blurred in every frame of the masked one.
    write({ shots: [shot({ name: 'later-plain', start: '/private?later', hold: 1200 }), shot({ name: 'later', start: '/private?later', hold: 1200, ...hide }), shot({ name: 'swap', start: '/private?swap', hold: 2500, ...hide })] })
    assert.equal((await runCapture([file, '--mp4'])).code, 0)
    assert.ok(darkestRows(join(dir, 'later-plain.gif'), rows + 1)[rows] < 60)
    assert.ok(darkestRows(join(dir, 'swap.mp4'), rows + 1)[rows] < 60, 'a frame that can blur itself is shown again')
    const every = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', join(dir, 'later.gif'), '-vf', `crop=360:40:30:${rows * 40}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1e8 })
    assert.ok(Math.min(...[...Array(every.length / 14400).keys()].map((i) => Math.min(...every.subarray(i * 14400, (i + 1) * 14400)))) > 170)
    blurred(join(dir, 'stuck.failed.png'), [])
    assert.match(r.stderr, /hidden: nothing on the page matched the mask "\.not-here"/)

    // The sign-in window is masked with what any shot hides.
    write({ login: [{ goto: '/private' }, { click: '#nope' }], shots: [shot({ name: 'a', ...hide })] })
    assert.equal((await runCapture([file])).code, 1)
    blurred(join(dir, 'login.failed.png'), [])

    // A selector the browser rejects stops the run, and a mask that can't blur fails its shot with no picture.
    write({ mask: ['text=Dana'], shots: [shot({ name: 'b' })] })
    const bad = await runCapture([file])
    assert.equal(bad.code, 2)
    assert.match(bad.stderr, /"mask" takes plain CSS selectors for elements, so not "text=Dana"/)
  } finally {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a masked element keeps its own transitions, and a mask that stops holding fails only its shot', { skip, timeout: 240000 }, async () => {
  const server = await start()
  const dir = mkdtempSync(join(tmpdir(), 'fd-capture-moving-'))
  const file = join(dir, 'shots.json')
  const shot = (name, mask, steps) => ({ name, start: '/moving', mask, lead: 100, hold: 100, steps })
  try {
    writeFileSync(file, JSON.stringify({ url: `http://127.0.0.1:${server.address().port}`, scale: 1, timeout: 2000, shots: [
      shot('loose', ['.loose'], [{ click: '#loose', wait: 1500 }]),
      shot('broken', ['.toast'], [{ click: '#break', wait: 1500 }]),
      shot('fade', ['.toast'], [{ click: '#fade', wait: 700 }]),
      shot('goes', ['.toast'], [{ click: '#go' }, { waitForUrl: 'again' }, { waitFor: '.toast' }]),
      shot('toast', ['.toast', '.toast *'], [{ click: '#close' }, { gone: '.toast' }]),
    ] }))
    const r = await runCapture([file])
    assert.equal(r.code, 1, r.stderr)
    assert.match(r.stderr, /loose: masking: Masking can't blur what the mask "\.loose" matches/)
    assert.match(r.stderr, /broken: masking: Masking stopped working: Error: broken/)
    assert.match(readFileSync(join(dir, 'capture-report.md'), 'utf8'), /3 of 5 recordings made, 2 failed/)
    assert.ok(darkestRows(join(dir, 'fade.gif'), 4)[3] > 60, 'an animation the page starts later does not show the name')
    assert.ok(existsSync(join(dir, 'toast.gif')) && !existsSync(join(dir, 'loose.gif')) && !existsSync(join(dir, 'broken.gif')) && !existsSync(join(dir, 'broken.failed.png')))
  } finally {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('environment variables reach only the origins that are named, whatever the page does', { skip, timeout: 240000 }, async () => {
  const server = await start()
  const dir = mkdtempSync(join(tmpdir(), 'fd-capture-env-'))
  const file = join(dir, 'shots.json')
  const other = `http://0.0.0.0:${server.address().port}`
  const env = 'FD_TEST_SECRET'
  const go = async (list, ...flags) => {
    writeFileSync(file, JSON.stringify({ url: `http://127.0.0.1:${server.address().port}`, scale: 1, timeout: 2000, ...list }))
    server.got.length = 0
    const r = await runCapture([file, ...flags], { [env]: 'canary' })
    return { ...r, got: server.got.at(-1) }
  }
  const shot = (name, start, step) => ({ name, start, lead: 50, hold: 300, steps: [step] })
  try {
    const refused = await go({ shots: [
      shot('direct', `${other}/take`, { type: '#p', env }),
      shot('frame-type', '/secrets', { type: '#frame', env }),
      shot('frame-fill', '/secrets', { fill: '#frame >> internal:control=enter-frame >> #p', env }),
      shot('spoof-type', `${other}/spoof`, { type: '#p', env }),
      shot('spoof-fill', `${other}/spoof`, { fill: '#p', env }),
      shot('widget', '/secrets', { type: '#widget', env }),
      shot('leaves', '/secrets', { type: '#leave', env, delay: 150 }),
      shot('local', '/secrets', { type: '#local', env, delay: 0 }),
      shot('local-fill', '/secrets', { fill: '#local', env }),
    ] })
    assert.equal(refused.code, 1, refused.stderr)
    assert.equal(refused.got, undefined, 'the other origin was sent nothing')
    for (const n of ['direct', 'frame-type', 'frame-fill', 'spoof-type', 'spoof-fill', 'widget', 'leaves']) assert.match(refused.stderr, new RegExp(`${n}: step 1: .*Not typing ${env} into ${other}: pass --allow-origin`))
    assert.ok(existsSync(join(dir, 'local.gif')) && existsSync(join(dir, 'local-fill.gif')))
    // The list's own url is not a permission; the same address on the command line is.
    const list = { url: other, shots: [shot('a', '/take', { type: '#p', env, delay: 5 })] }
    assert.equal((await go(list)).got, undefined)
    assert.equal((await go(list, '--url', other)).got, 'canary')
    assert.equal((await go(list, '--allow-origin', `https://example.com, ${other}/`)).got, 'canary')
  } finally {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('--check validates a shot list without a browser', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fd-capture-check-'))
  try {
    writeFileSync(join(dir, 'ok.json'), JSON.stringify({ url: 'http://x', variants: ['light', 'dark'], shots: [{ name: 'a', steps: [{ click: 'b' }] }, { name: 'b' }] }))
    assert.match(execFileSync(process.execPath, [capture, join(dir, 'ok.json'), '--check'], { encoding: 'utf8' }), /2 shots, 4 recordings, no problems\nOpens http:\/\/x\n$/)
    writeFileSync(join(dir, 'bad.json'), JSON.stringify({ url: 'http://x', shots: [{ name: 'a', steps: [{ clik: 'b' }] }] }))
    let err
    try { execFileSync(process.execPath, [capture, join(dir, 'bad.json'), '--check'], { encoding: 'utf8', stdio: 'pipe' }) } catch (e) { err = e }
    assert.equal(err.status, 2)
    assert.match(err.stderr, /shot "a"\.steps\[0\]: unknown key "clik"/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('--check says what a list opens and types, and refuses one that writes outside its repo', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fd-capture-reach-'))
  const check = (shot, extra = {}, flags = []) => {
    writeFileSync(join(dir, 'repo', 'docs', 'shots.json'), JSON.stringify({ url: 'http://localhost:5173', shots: [{ name: 'a', ...shot }], ...extra }))
    try { return { code: 0, out: execFileSync(process.execPath, [capture, join(dir, 'repo', 'docs', 'shots.json'), '--check', ...flags], { encoding: 'utf8', stdio: 'pipe' }) } } catch (e) { return { code: e.status, out: e.stderr } }
  }
  try {
    for (const d of ['repo/.git', 'repo/docs', 'repo/img', 'other']) mkdirSync(join(dir, d), { recursive: true })
    symlinkSync(join(dir, 'other'), join(dir, 'repo', 'away'))
    symlinkSync(join(dir, 'other', 'new.gif'), join(dir, 'repo', 'docs', 'link.gif'))
    assert.match(check({ steps: [{ goto: 'https://example.com/x' }, { type: '#a', env: 'DEMO_PASSWORD' }] }).out, /Opens http:\/\/localhost:5173, https:\/\/example\.com\nTypes the environment variable DEMO_PASSWORD, only into localhost\n  not into https:\/\/example\.com: pass --allow-origin/)
    assert.match(check({ steps: [{ type: '#a', env: 'P' }] }, {}, ['--allow-origin', 'https://a.test/x', '--allow-origin', 'https://b.test']).out, /only into localhost, https:\/\/a\.test, https:\/\/b\.test\n$/)
    for (const flags of [['--allow-origin', 'a.test'], ['--allow-origin']]) assert.match(check({}, {}, flags).out, /takes full addresses, such as/)
    assert.equal(check({}, { url: 'localhost:1' }, ['--url', 'http://localhost:1']).code, 0, '--url replaces a bad url')
    assert.equal(check({ out: 'missing/a.gif' }, {}, ['--only', 'other']).code, 0)
    assert.equal(check({ out: '../img/a.gif' }).code, 0)
    for (const out of ['../../other/a.gif', join(dir, 'other', 'a.gif'), '../away/a.gif', 'link.gif', 'missing/a.gif']) {
      const r = check({ out })
      assert.equal(r.code, 2, out)
      assert.match(r.out, /can't write .*: (it's outside|its folder doesn't exist)/)
    }
    symlinkSync(join(dir, 'other', 'x'), join(dir, 'repo', 'docs', 'capture-report.md'))
    assert.equal(check({}).code, 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
