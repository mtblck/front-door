// Which files a shot list or a README may reach: those in its own repo. Zero dependencies.
import { existsSync, lstatSync, realpathSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'

// The repo holding a folder (links followed), or the folder itself with no repo.
export function repoOf(folder) {
  const start = realpathSync(folder)
  for (let d = start; ; d = dirname(d)) {
    if (existsSync(join(d, '.git'))) return d
    if (dirname(d) === d) return start
  }
}

// Whether an existing path is in the repo, once links are followed.
export function isInside(root, path) {
  const real = realpathSync(path)
  return real === root || real.startsWith(root.endsWith(sep) ? root : root + sep)
}

// Why a file can't be written at a path, or null when it can: its folder has to exist, and neither the folder
// nor a link at the path itself may lead out of the repo.
export function cantWrite(path, root) {
  if (!existsSync(dirname(path))) return 'its folder doesn\'t exist'
  const linked = lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()
  if (!isInside(root, dirname(path)) || (linked && !(existsSync(path) && isInside(root, path)))) return `it's outside ${root}`
  return null
}
