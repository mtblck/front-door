import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, renameSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const checker = join(here, '..', 'check-readme-drift.mjs')
const hook = join(here, '..', '..', '..', '..', 'hooks', 'readme-drift-hook.mjs')
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' }

function repo(files) {
  const dir = mkdtempSync(join(tmpdir(), 'fd-drift-'))
  execFileSync('git', ['init', '-q', '-b', 'main', dir], { env })
  commit(dir, files, 'init')
  return dir
}
function commit(dir, files, msg) {
  for (const [p, body] of Object.entries(files)) {
    const f = join(dir, p)
    if (body === null) rmSync(f)
    else { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, typeof body === 'string' ? body : JSON.stringify(body, null, 2)) }
  }
  execFileSync('git', ['-C', dir, 'add', '-A'], { env })
  execFileSync('git', ['-C', dir, 'commit', '-q', '-m', msg], { env })
}
const run = (dir, ...args) => JSON.parse(execFileSync(process.execPath, [checker, dir, '--json', ...args], { encoding: 'utf8', env }))
const runHook = (input) => execFileSync(process.execPath, [hook], { input: JSON.stringify(input), encoding: 'utf8', env })
const kinds = (r) => r.findings.map((f) => `${f.level} ${f.kind}`).sort()

const README = '# demo\n\n```sh\nnpm install demo\nnpm run build\ndemo --verbose\nmake docs\n```\n\nSet `API_KEY`. See [scripts/old.mjs](scripts/old.mjs). ![CI](https://github.com/o/demo/actions/workflows/ci.yml/badge.svg)\n\nMIT\n'
const PKG = { name: 'demo', version: '1.0.0', bin: { demo: 'cli.js' }, scripts: { build: 'x', test: 'y' }, engines: { node: '>=18' }, license: 'MIT' }
const base = () => repo({
  'README.md': README, 'package.json': PKG, 'Makefile': 'docs:\n\techo\nlint:\n\techo\n', 'LICENSE': 'MIT',
  'scripts/old.mjs': '', '.github/workflows/ci.yml': 'on: push', '.env.example': 'API_KEY=\n',
  'bin/cli.js': "program.option('--verbose')\n", 'src/lib.js': 'export const a = 1\n',
})

test('nothing README-facing: no findings', () => {
  const dir = base()
  commit(dir, { 'src/lib.js': 'export const a = 2\n', 'test/lib.test.js': 'x', 'package-lock.json': '{}', 'package.json': { ...PKG, version: '1.0.1' } }, 'patch')
  const r = run(dir)
  assert.equal(r.readmeChanged, false)
  assert.deepEqual(r.findings, [])
})

test('manifest, Makefile, env, flags, license and paths the README names', () => {
  const dir = base()
  renameSync(join(dir, '.github/workflows/ci.yml'), join(dir, '.github/workflows/test.yml'))
  commit(dir, {
    'package.json': { ...PKG, name: '@o/demo', bin: { demo: 'cli.js', 'demo-serve': 'serve.js' }, scripts: { test: 'y', lint: 'z' }, engines: { node: '>=20' } },
    'Makefile': 'lint:\n\techo\n', 'LICENSE': 'Apache-2.0', 'scripts/old.mjs': null, '.env.example': 'API_KEY=\nDB_URL=\n',
    'bin/cli.js': "program.option('--quiet')\n", 'src/lib.js': 'export const t = process.env.TOKEN_SECRET\n',
  }, 'big change')
  const r = run(dir)
  assert.deepEqual(kinds(r), [
    'likely bin', 'likely env', 'likely env', 'likely flag', 'likely license', 'likely make-target', 'likely manifest', 'likely manifest',
    'likely removed-path', 'likely renamed-path', 'likely script-removed', 'possible flag', 'possible script-added',
  ])
  const msg = r.findings.map((f) => f.message).join('\n')
  for (const s of ['"name" changed', '"engines" changed', 'script "build" was removed', 'make target "docs"', 'DB_URL', 'TOKEN_SECRET', '--verbose', 'scripts/old.mjs was deleted', 'ci.yml was renamed', 'command "demo-serve" was added'])
    assert.ok(msg.includes(s), `expected "${s}" in:\n${msg}`)
})

test('--since defaults to the last commit that changed the README', () => {
  const dir = base()
  commit(dir, { 'LICENSE': 'ISC' }, 'one')
  commit(dir, { 'README.md': README + '\nISC\n' }, 'readme')
  commit(dir, { 'src/lib.js': 'export const b = 1\n' }, 'two')
  assert.deepEqual(run(dir).findings, [])
  assert.deepEqual(kinds(run(dir, '--since', 'HEAD~3')), ['likely license'])
  assert.equal(run(dir, '--since', 'HEAD~3').readmeChanged, true)
})

test('the hook notes a commit that left the README behind, and stays quiet otherwise', () => {
  const dir = base()
  commit(dir, { 'package.json': { ...PKG, engines: { node: '>=22' } } }, 'engines')
  const out = JSON.parse(runHook({ cwd: dir, tool_name: 'Bash', tool_input: { command: 'git add -A && git commit -m "bump"' } }))
  assert.equal(out.hookSpecificOutput.hookEventName, 'PostToolUse')
  assert.match(out.hookSpecificOutput.additionalContext, /"engines" changed in package\.json/)
  assert.match(out.hookSpecificOutput.additionalContext, /sync mode/)

  assert.equal(runHook({ cwd: dir, tool_input: { command: 'git status' } }), '')
  assert.equal(runHook({ cwd: dir, tool_input: { command: 'git commit --dry-run' } }), '')
  assert.equal(runHook({ cwd: tmpdir(), tool_input: { command: 'git commit -m x' } }), '')
  assert.equal(execFileSync(process.execPath, [hook], { input: 'not json', encoding: 'utf8', env }), '')

  commit(dir, { 'package.json': { ...PKG, engines: { node: '>=24' } }, 'README.md': README + '\nNode 24+\n' }, 'with readme')
  assert.equal(runHook({ cwd: dir, tool_input: { command: 'git commit -m x' } }), '')
  commit(dir, { 'src/lib.js': 'export const c = 1\n' }, 'inner')
  assert.equal(runHook({ cwd: dir, tool_input: { command: 'git commit -m x' } }), '')
})

test('the hook finds the repo from git -C and can be turned off', () => {
  const dir = base()
  commit(dir, { 'LICENSE': 'ISC' }, 'license')
  assert.match(runHook({ cwd: tmpdir(), tool_input: { command: `git -C ${dir} commit -m x` } }), /LICENSE changed/)
  const off = execFileSync(process.execPath, [hook], { input: JSON.stringify({ cwd: dir, tool_input: { command: 'git commit' } }), encoding: 'utf8', env: { ...env, FRONT_DOOR_README_HOOK: '0' } })
  assert.equal(off, '')
})

test('a first commit that adds the README is left alone', () => {
  const dir = repo({ 'README.md': '# x\n', 'LICENSE': 'MIT' })
  assert.equal(runHook({ cwd: dir, tool_input: { command: 'git commit -m init' } }), '')
  assert.equal(run(dir, '--since', 'HEAD~1').readmeChanged, true)
})
