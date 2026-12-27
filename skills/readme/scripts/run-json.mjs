import { spawnSync } from 'node:child_process'

// Runs a checker for its JSON: { result }, or { error } saying why there is none. Exit 1 only means that it
// found errors.
export function runJson(script, target) {
  const r = spawnSync(process.execPath, [script, target, '--json'], { encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024 })
  try {
    const result = JSON.parse(r.stdout)
    if (Array.isArray(result?.findings)) return { result }
  } catch {}
  const line = r.stderr?.split('\n').find((l) => /^\w*Error\b/.test(l)) ?? r.stderr?.trim().split('\n')[0]
  return { error: r.error?.code === 'ETIMEDOUT' ? 'it took over 60 s' : line || `exit code ${r.status}` }
}
