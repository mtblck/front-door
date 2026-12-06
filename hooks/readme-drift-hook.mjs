#!/usr/bin/env node
// PostToolUse hook: after a Bash call that ran `git commit`, checks what the new commit changed. If it
// changed something a README usually describes and left the README alone, it tells Claude which files
// and README sections, as additionalContext. Otherwise it prints nothing. It never blocks and never edits.
// Off switch: FRONT_DOOR_README_HOOK=0 in the environment (or in settings.json "env").

import { resolve } from 'node:path'
import { drift, git } from '../skills/readme/scripts/check-readme-drift.mjs'

const MAX_AGE_S = 300 // a commit older than this wasn't made by the command that just ran
const MAX_SHOWN = 8

try {
  if (process.env.FRONT_DOOR_README_HOOK === '0') process.exit(0)
  const input = JSON.parse(await stdin())
  const command = String(input?.tool_input?.command ?? '')
  // `git commit`, `git -C dir commit`, `git -c k=v commit`; not `git commit-tree` or `--dry-run`.
  const m = command.match(/(?:^|[\s;&|(])git((?:\s+(?:-C|-c)\s+\S+|\s+--?[\w-]+(?:=\S+)?)*)\s+commit(?=\s|$)/)
  if (!m || /\s--dry-run\b/.test(command)) process.exit(0)
  const dashC = m[1].match(/-C\s+("[^"]+"|'[^']+'|\S+)/)?.[1]?.replace(/^["']|["']$/g, '')
  const repo = resolve(input.cwd ?? process.cwd(), dashC ?? '.')

  const age = Date.now() / 1000 - Number(git(repo, ['log', '-1', '--format=%ct']).trim())
  if (!(age >= -60 && age <= MAX_AGE_S)) process.exit(0)

  const r = drift(repo, { since: 'HEAD~1', maxScan: 200 })
  if (!r.readme || r.readmeChanged || !r.findings.length) process.exit(0)

  const sha = r.head.slice(0, 7)
  const likely = r.findings.filter((f) => f.level === 'likely')
  const shown = r.findings.slice(0, MAX_SHOWN)
  const lines = shown.map((f) => `- ${f.level}: ${f.message} (README section: ${f.section})`)
  if (r.findings.length > shown.length) lines.push(`- and ${r.findings.length - shown.length} more`)
  const context = [
    `Front Door: commit ${sha} changed README-facing files and did not change ${r.readme}.`,
    `${likely.length ? `${likely.length} change(s) likely make the README out of date` : 'These changes may affect the README'}:`,
    ...lines,
    `The readme skill's sync mode (/front-door:readme sync ${sha}~1) compares the diff with ${r.readme} and drafts any edits.`,
    'Nothing has been changed. Set FRONT_DOOR_README_HOOK=0 to turn this note off.',
  ].join('\n')
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: context } }))
} catch {
  // Not a git repo, no commits, git missing, odd input: stay quiet.
}
process.exit(0)

function stdin() {
  return new Promise((ok) => {
    let s = ''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (d) => { s += d })
    process.stdin.on('end', () => ok(s))
  })
}
