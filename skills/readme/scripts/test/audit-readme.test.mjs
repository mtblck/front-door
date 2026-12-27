import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const script = join(here, '..', 'audit-readme.mjs')
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' }

const run = (target, ...args) => execFileSync(process.execPath, [script, target, ...args], { encoding: 'utf8', env })
const audit = (target) => JSON.parse(run(target, '--json'))
const rules = (r, cat) => r.findings.filter((f) => !cat || f.category === cat).map((f) => f.rule)

function repo(files) {
  const dir = mkdtempSync(join(tmpdir(), 'fd-audit-'))
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true })
    writeFileSync(join(dir, p), typeof body === 'string' ? body : JSON.stringify(body, null, 2))
  }
  return dir
}

const STALE = `# jsonfmt

A command-line JSON formatter that keeps comments, for Node.js 16+.

[![npm](https://img.shields.io/npm/v/jsonfmt)](https://www.npmjs.com/package/jsonfmt) [![CI](https://github.com/acme/jsonfmt/actions/workflows/ci.yml/badge.svg)](https://github.com/acme/jsonfmt/actions)

## License

MIT

## Install

\`\`\`bash
npm install -g jsonfmt
npm install -D typescript
\`\`\`

## Usage

\`\`\`bash
jsonfmt --indent 2 --sort-keys file.json
JSONFMT_THEME=dark jsonfmt file.json
\`\`\`

The formatter lives in \`src/formatter.js\`; it's 10x faster than the old one. Run \`/jf:review\` in Claude Code.
`
const staleRepo = () => repo({
  'README.md': STALE,
  'package.json': { name: '@acme/jsonfmt', version: '2.0.0', bin: { jsonfmt: 'bin/cli.js' }, engines: { node: '>=20' }, license: 'Apache-2.0', devDependencies: { typescript: '5.0.0' } },
  'LICENSE': 'Apache License\n   Version 2.0, January 2004\n',
  'bin/cli.js': "program.option('--indent <n>'); const c = process.env.JSONFMT_COLOR\n",
  'src/format.js': 'export const a = 1\n',
  '.github/workflows/test.yml': 'on: push\n',
  '.claude-plugin/plugin.json': { name: 'jf' },
  'skills/readme/SKILL.md': '---\nname: readme\n---\n',
})

test('a README that drifted from the code: each stale claim is found', () => {
  const r = audit(staleRepo())
  const acc = r.findings.filter((f) => f.category === 'accuracy').map((f) => `${f.rule} L${f.line}`).sort()
  assert.deepEqual(acc, ['badge L5', 'badge L5', 'badge L5', 'env L22', 'flag L21', 'install-name L14', 'license-mismatch L9', 'path L25', 'requirement L3', 'skill L25'])
  assert.equal(r.scores.accuracy.score, 0)
  assert.ok(rules(r).includes('proof'), 'unexplained "10x faster"')
  assert.ok(rules(r).includes('order'), 'License above Install')
  assert.equal(r.grade, 'F')
  // Claims the code backs aren't flagged.
  const msgs = r.findings.map((f) => f.message).join('\n')
  for (const ok of ['--indent', 'typescript', 'JSONFMT_COLOR']) assert.ok(!msgs.includes(ok), `${ok} should not be flagged`)
})

test('--patch fixes what the repo settles, and the patch applies', () => {
  const dir = staleRepo()
  const patch = run(dir, '--patch')
  for (const line of ['+A command-line JSON formatter that keeps comments, for Node.js 20+.', '+Apache-2.0', '+npm install -g @acme/jsonfmt'])
    assert.ok(patch.includes(line), `expected ${line} in\n${patch}`)
  assert.match(patch, /\+.*img\.shields\.io\/npm\/v\/@acme\/jsonfmt.*npmjs\.com\/package\/@acme\/jsonfmt.*workflows\/test\.yml\/badge\.svg/)
  writeFileSync(join(dir, 'readme.patch'), patch)
  execFileSync('git', ['init', '-q', dir], { env })
  execFileSync('git', ['-C', dir, 'apply', 'readme.patch'], { env })
  const after = audit(dir)
  const left = rules(after, 'accuracy').sort()
  assert.deepEqual(left, ['env', 'flag', 'path', 'skill'], 'the judgment calls stay for Claude or the user')
  assert.equal(after.fixable, 0)
  assert.equal(run(dir, '--patch'), '')
  assert.ok(readFileSync(join(dir, 'README.md'), 'utf8').includes('npm install -D typescript'), 'other installs untouched')
})

test('a clean README grades A with nothing to fix', () => {
  const r = audit(join(here, 'fixtures', 'good', 'README.md'))
  assert.equal(r.grade, 'A')
  assert.deepEqual(rules(r, 'accuracy'), [])
  assert.equal(r.patch, '')
})

test('a broken README grades low, with the checker findings scored', () => {
  const r = audit(join(here, 'fixtures', 'bad', 'README.md'))
  assert.ok(r.score < 70, `score ${r.score}`)
  for (const rule of ['placeholder', 'broken-image', 'broken-link']) assert.ok(rules(r, 'accuracy').includes(rule), rule)
  assert.ok(rules(r, 'sections').includes('section'), 'no install section')
})

test('length bands follow the sample', () => {
  const body = (n) => Array.from({ length: n }, (_, i) => `Line ${i} of the guide.`).join('\n')
  const head = '# tool\n\nA command-line tool that formats JSON files and keeps comments.\n\n## Install\n\n```bash\nnpm i tool\n```\n\n'
  const short = audit(repo({ 'README.md': head + body(10) }))
  assert.equal(short.band, 'short')
  assert.ok(rules(short, 'length').includes('length'), 'short with no docs link')
  assert.ok(!rules(audit(repo({ 'README.md': head + 'See the [docs](https://tool.dev/docs).\n' })), 'length').length, 'short is fine with docs')
  assert.equal(audit(repo({ 'README.md': head + body(150) })).band, 'typical')
  const long = audit(repo({ 'README.md': head + body(400) }))
  assert.equal(long.band, 'long')
  assert.equal(long.scores.length.score, 75)
  const toc = '- [a](#a)\n- [b](#b)\n- [c](#c)\n- [d](#d)\n'
  assert.equal(audit(repo({ 'README.md': head + toc + body(400) })).scores.length.score, 95)
})

test('things that look stale but are not', () => {
  const dir = repo({
    'README.md': [
      '# nvm', '', 'A version manager for Node.js, written as a POSIX shell script.', '',
      '## Install', '', '```sh', 'curl -o- https://example.com/install.sh | bash', 'npm install -g grunt', '```', '',
      'Run `npx nvmrc` to check a file. With [zsh-nvm](https://github.com/x/zsh-nvm) set `NVM_AUTO_USE=true`.', '',
      '## Options', '', 'In node 4.2+ the agent keeps sockets alive.', 'Write it to `~/.config/nvm/default` or `path/to/file.txt`.', '',
      '## License', '', 'MIT. The logo is CC BY 4.0, and the docs are Apache 2.0 licensed content.', '',
    ].join('\n'),
    'package.json': { name: 'nvm', engines: { node: '>=6' }, license: 'MIT' },
    'LICENSE.md': 'Permission is hereby granted, free of charge, to any person',
    'nvm.sh': 'nvm() { :; }\n',
  })
  const r = audit(dir)
  assert.deepEqual(rules(r, 'accuracy'), [], JSON.stringify(r.findings.filter((f) => f.category === 'accuracy'), null, 1))
})

test('Python, Rust and Go requirements and names', () => {
  const py = audit(repo({
    'README.md': '# rich\n\nA Python library for rich text and formatting in the terminal.\n\n## Install\n\nRich requires Python 3.8 or later.\n\n```sh\npip install rich-text\n```\n',
    'pyproject.toml': '[project]\nname = "rich"\nrequires-python = ">=3.10"\nlicense = "MIT"\n',
  }))
  assert.deepEqual(rules(py, 'accuracy').sort(), ['install-name', 'requirement'])
  assert.ok(py.patch.includes('+Rich requires Python 3.10 or later.'))
  assert.ok(py.patch.includes('+pip install rich'))
  const rs = audit(repo({
    'README.md': '# fd\n\nA simple, fast alternative to find, written in Rust.\n\n## Install\n\nNeeds Rust 1.70 or later.\n\n```sh\ncargo install fd-find\n```\n',
    'Cargo.toml': '[package]\nname = "fd-find"\nrust-version = "1.77.2"\n',
  }))
  assert.deepEqual(rules(rs, 'accuracy'), ['requirement'])
  assert.ok(rs.patch.includes('+Needs Rust 1.77 or later.'))
})

test('a License paragraph naming other packages\' licenses is not a mismatch', () => {
  const dir = repo({
    'README.md': '# tool\n\nA tool.\n\n## License\n\nMIT. SVGO is MIT. Potrace\n(GPL) and the `@imgly` packages (AGPL) are deliberately not used.\n',
    'package.json': { name: 'tool', license: 'MIT' },
    'LICENSE': 'MIT License\n',
  })
  const r = audit(dir)
  assert.ok(!rules(r).includes('license-mismatch'))
})

test('a README that names the wrong project license is still a mismatch', () => {
  const dir = repo({
    'README.md': '# tool\n\nA tool.\n\n## License\n\nGPL-3.0.\n',
    'package.json': { name: 'tool', license: 'MIT' },
    'LICENSE': 'MIT License\n',
  })
  assert.ok(rules(audit(dir)).includes('license-mismatch'))
})

test('visuals from the media checker are listed as recommendations and cost no points', () => {
  const dir = repo({
    'README.md': '# App\n\nTurns photos into one tidy PDF in the browser.\n\n![The app with six pages in a grid](shot.png)\n\n## Features\n\n- **Arrange** by dragging.\n- **Crop** any page.\n\n## Install\n\n```sh\nnpm install app\n```\n',
    'package.json': '{"name":"app"}',
  })
  writeFileSync(join(dir, 'shot.png'), readFileSync(join(here, '..', '..', '..', 'media', 'scripts', 'test', 'fixtures', 'good', '.github', 'readme', 'hero.png')))
  const r = audit(dir)
  assert.deepEqual(r.visualSummary, { pictures: 1, loops: 0, features: 2 })
  assert.ok(r.visuals.some((f) => f.rule === 'one-image'), JSON.stringify(r.visuals))
  assert.ok(!r.findings.some((f) => f.rule === 'one-image'))
  assert.match(run(dir), /Visuals \(recommended, not scored\)/)
})

test('a stray % in a link hides nothing: every other finding still costs points', () => {
  const body = '# App\n\nTurns photos into one tidy PDF.\n\n{{TAGLINE}}\n\n![The app](missing.png)\n'
  const before = audit(repo({ 'README.md': body }))
  const after = audit(repo({ 'README.md': body + '\nSee [this](docs/100%.md), [that](#100%) and ![a chart](50%.png).\n' }))
  for (const rule of ['placeholder', 'broken-image', 'broken-link', 'anchor']) assert.ok(rules(after, 'accuracy').includes(rule), rule)
  assert.ok(after.score < before.score, `${before.score} to ${after.score}`)
  assert.ok(!rules(audit(repo({ 'README.md': '# App\n\n[x](100%.md)\n', '100%.md': 'x' }))).includes('broken-link'), 'a file really named that way is found')
})

test('a checker that fails is reported, and without the README checker there is no grade', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fd-audit-skills-'))
  cpSync(join(here, '..'), join(dir, 'readme', 'scripts'), { recursive: true })
  mkdirSync(join(dir, 'media', 'scripts'), { recursive: true })
  writeFileSync(join(dir, 'media', 'scripts', 'check-media.mjs'), "throw new Error('media broke')\n")
  const target = repo({ 'README.md': '# App\n\nA tool.\n' })
  const go = () => spawnSync(process.execPath, [join(dir, 'readme', 'scripts', 'audit-readme.mjs'), target], { encoding: 'utf8', env })
  const media = go()
  assert.equal(media.status, 0)
  assert.match(media.stdout, /Visuals: not checked, check-media\.mjs failed \(Error: media broke\)/)
  writeFileSync(join(dir, 'readme', 'scripts', 'check-readme.mjs'), "throw new Error('readme broke')\n")
  const readme = go()
  assert.equal(readme.status, 2)
  assert.equal(readme.stdout, '')
  assert.match(readme.stderr, /Not graded: check-readme\.mjs failed on README\.md \(Error: readme broke\)/)
})
