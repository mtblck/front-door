import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateList, expandVariants, outName, redactSources, keyCombo, keyLabel, describeStep, reportMarkdown, REDACT_PATTERNS, mayTypeSecrets, reach } from '../shots.mjs'

const list = (shots, extra = {}) => ({ url: 'http://localhost:5173', shots, ...extra })

test('the template and a list using every feature have no problems', async () => {
  const { readFileSync } = await import('node:fs')
  const template = JSON.parse(readFileSync(new URL('../../templates/shots.json', import.meta.url), 'utf8'))
  assert.deepEqual(validateList(template), [])
  assert.deepEqual(validateList(list([{
    name: 'all', start: '/', crop: { x: 0, y: 0, width: 10, height: 10 }, variants: ['light', 'phone-dark', { name: 'wide', viewport: { width: 1600, height: 900 } }],
    mask: ['.avatar'], redact: ['email', 'acct-\\d+'],
    steps: [{ hover: 'a' }, { scrollTo: '#x', block: 'start' }, { press: 'Mod+K' }, { select: 'select', label: 'Two' }, { idle: true }, { gone: '.spinner' },
      { waitForText: 'Saved' }, { waitForUrl: '/done' }, { click: 'b', until: 'idle', timeout: 2000 }, { type: '#pw', env: 'DEMO_PASSWORD' }, { wait: 300 }],
  }], { login: [{ goto: '/login' }, { fill: '#user', env: 'DEMO_USER' }], storageState: 'auth.json', showKeys: false, timeout: 5000, $comment: 'notes are allowed' })), [])
})

test('unknown keys, two actions in a step and bad values are reported with where they are', () => {
  const errors = validateList(list([
    { name: 'a', steps: [{ click: 'x', hover: 'y' }, { klick: 'x' }, { scroll: '200' }, { idle: 1 }, { type: '#a', text: 'x', env: 'Y' }] },
    { name: 'a', variants: ['sepia'], redact: ['('], crop: 5 },
  ], { theme: 'blue', login: 'no' }))
  const has = (s) => assert.ok(errors.some((e) => e.includes(s)), `expected an error with "${s}" in:\n${errors.join('\n')}`)
  has('list: "theme" is light or dark')
  has('list.login: a list of steps')
  has('shot "a".steps[0]: one action a step, found click and hover')
  has('shot "a".steps[1]: no action')
  has('shot "a".steps[1]: unknown key "klick"')
  has('shot "a".steps[2]: "scroll" takes a number')
  has('shot "a".steps[3]: "idle" takes true')
  has('give "text" or "env", not both')
  has('two shots have this name')
  has('"sepia" is not one of')
  has('"(" is neither email, token nor a regular expression')
  has('"crop" is a selector or')
  assert.deepEqual(validateList([]), ['the file holds a JSON object with "url" and "shots"'])
  assert.ok(validateList({ url: 'x', shots: [] }).some((e) => e.includes('at least one shot')))
})

test('variants: none gives one recording, presets combine, a shot overrides the list', () => {
  assert.deepEqual(expandVariants({ theme: 'dark' }, { name: 'a' }), [{ name: '', theme: 'dark', viewport: { width: 1280, height: 800 }, scale: 2, isMobile: false }])
  const v = expandVariants({ variants: ['light', 'phone-dark'], viewport: { width: 1000, height: 600 } }, { name: 'a' })
  assert.deepEqual(v.map((x) => [x.name, x.theme, x.viewport.width, x.isMobile]), [['light', 'light', 1000, false], ['phone-dark', 'dark', 393, true]])
  assert.deepEqual(expandVariants({ variants: ['light', 'dark'] }, { name: 'a', variants: ['dark'] }).map((x) => x.name), ['dark'])
  assert.equal(expandVariants({ scale: 1 }, { name: 'a', variants: [{ name: 'wide', viewport: { width: 1600, height: 900 } }] })[0].scale, 1)
  assert.equal(outName({ name: 'a' }, { name: '' }), 'a.gif')
  assert.equal(outName({ name: 'a' }, { name: 'dark' }), 'a-dark.gif')
  assert.equal(outName({ name: 'a', out: '../x/b.gif' }, { name: 'phone' }), '../x/b-phone.gif')
})

test('redaction finds emails and common tokens, and leaves ordinary text alone', () => {
  const re = (name) => new RegExp(REDACT_PATTERNS[name])
  for (const s of ['demo.user@example.com', 'a+b@mail.co.uk']) assert.ok(re('email').test(s), s)
  for (const s of ['sk_test_51Hd8Qx2eZvKYlo2C', 'sk-ant-api03-abcdefghijklmnop', 'ghp_abcdefghijklmnopqrstuvwxyz0123', 'xoxb-1234567890-abc',
    'AKIAIOSFODNN7EXAMPLE', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.dozjgNryP4J3jVmNHl0w5N', '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b'])
    assert.ok(re('token').test(s), s)
  for (const s of ['Sign in', 'commit 9f86d08', 'user@localhost', 'risk-assessment-guide', '$12,480']) assert.ok(!re('email').test(s) && !re('token').test(s), s)
  assert.deepEqual(redactSources({ redact: ['email'] }, { redact: ['email', 'acct-\\d+'] }), [REDACT_PATTERNS.email, 'acct-\\d+'])
})

test('key presses: Mod is ControlOrMeta, and the badge reads like the keyboard', () => {
  assert.equal(keyCombo('Mod+Shift+P'), 'ControlOrMeta+Shift+P')
  assert.equal(keyCombo('Escape'), 'Escape')
  assert.equal(keyLabel('Mod+k', 'linux'), 'Ctrl K')
  assert.equal(keyLabel('Mod+Shift+p', 'darwin'), '⌘ ⇧ P')
  assert.equal(keyLabel('Enter'), '↵')
})

test('steps describe themselves without showing secrets', () => {
  assert.equal(describeStep({ click: 'button.save' }), 'click "button.save"')
  assert.equal(describeStep({ type: '#pw', env: 'DEMO_PASSWORD' }), 'type $DEMO_PASSWORD into "#pw"')
  assert.equal(describeStep({ idle: true }), 'wait for the network to go quiet')
  assert.equal(describeStep({ wait: 300 }), 'wait 300 ms')
})

test('the report lists each failure with its step, reason and screenshot, then what was made', () => {
  const md = reportMarkdown([
    { label: 'add (dark)', ok: false, where: 'step 2: click "#add"', reason: 'Waited 10 s | gave up', screenshot: 'add-dark.failed.png', url: 'http://localhost/', pageErrors: ['TypeError: x is undefined'] },
    { label: 'add (light)', ok: true, out: 'add-light.gif', size: '300 KB', seconds: '5.1' },
  ], { listFile: 'shots.json', date: new Date('2026-12-06T08:00:00Z') })
  assert.match(md, /2026-12-06 08:00 UTC: 1 of 2 recordings made, 1 failed/)
  assert.match(md, /\| add \(dark\) \| step 2: click "#add" \| Waited 10 s \\\| gave up \| \[add-dark\.failed\.png\]\(add-dark\.failed\.png\) \|/)
  assert.match(md, /Page error: TypeError: x is undefined/)
  assert.match(md, /- add-light\.gif \(300 KB, 5\.1 s\)/)
})

test('numbers, paths and addresses are checked before they reach FFmpeg or the browser', () => {
  const bad = (shot, extra) => validateList(list([{ name: 'a', ...shot }], extra)).length
  for (const k of ['width', 'pad', 'lead', 'hold']) assert.equal(bad({ [k]: "400,iw)':-2,metadata=mode=print" }), 1, k)
  for (const s of [{ width: 0 }, { out: 5 }, { out: 'a.sh' }, { start: 5 }, { start: 'file:///etc/hostname' }, { alt: 7 }, { steps: [{ goto: 'data:text/html,x' }] },
    { variants: [{ name: 'v', scale: '2' }] }, { variants: [{ name: 'v', isMobile: 'yes' }] }]) assert.equal(bad(s), 1, JSON.stringify(s))
  for (const url of ['file:///tmp/x.html', 'localhost:5173', 5]) assert.equal(bad({}, { url }), 1, String(url))
  assert.equal(bad({}, { fps: '25' }), 1)
  assert.equal(bad({ width: 1200, pad: 0, lead: 0, hold: 0, out: '../x.gif', start: 'http://localhost:3000/a', steps: [{ goto: '/b?c=1:2' }] }), 0)
})

test('environment variables go only to this machine or an origin named on the command line', () => {
  for (const u of ['http://localhost:5173/login', 'http://127.0.0.1:80/', 'http://[::1]:3000/', 'http://app.localhost/']) assert.ok(mayTypeSecrets(u), u)
  for (const u of ['https://example.com/', 'http://localhost.example.com/', 'http://127.0.0.1.example.com/', 'file:///x', 'about:blank']) assert.ok(!mayTypeSecrets(u), u)
  assert.ok(mayTypeSecrets('https://staging.example.com/login', ['https://staging.example.com']))
  assert.ok(!mayTypeSecrets('https://evil.example/', ['https://staging.example.com']))
  assert.deepEqual(reach(list([{ name: 'a', start: '/x', setup: [{ goto: 'http://b.test/' }], steps: [{ fill: '#k', env: 'K' }] }], { login: [{ type: '#p', env: 'P' }] }), 'http://localhost:1'),
    { origins: ['http://localhost:1', 'http://b.test'], env: ['P', 'K'] })
})
