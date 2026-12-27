// Shared helpers for render.mjs and capture.mjs (not the checker, which stays zero-dependency).

import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

// Splits argv into positionals and --options. Options named in `valued` take the next word as their value;
// ones in `lists` may be repeated, and their values are joined with commas.
export function parseArgs(argv, valued, lists = []) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) out._.push(a)
    else if (valued.includes(a)) out[a.slice(2)] = lists.includes(a) && a.slice(2) in out ? `${out[a.slice(2)]},${argv[++i] ?? ''}` : argv[++i]
    else out[a.slice(2)] = true
  }
  return out
}

// A promise that fails if it has no answer in time. A browser call can wait forever on a page that went away.
export function within(promise, ms) {
  let timer
  return Promise.race([promise, new Promise((_, no) => { timer = setTimeout(() => no(new Error(`no answer in ${ms / 1000} s`)), ms) })]).finally(() => clearTimeout(timer))
}

export function needFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
  } catch {
    console.error('FFmpeg not found. Install it (apt install ffmpeg, brew install ffmpeg) and run again.')
    process.exit(2)
  }
}

// Playwright from the project, then from a global install. Claude's cloud sandbox has it globally.
export async function loadPlaywright() {
  for (const from of [process.cwd() + '/', import.meta.url]) {
    try {
      return createRequire(from)('playwright')
    } catch {}
  }
  try {
    const root = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()
    return createRequire(root + '/')('playwright')
  } catch {}
  console.error('Playwright not found. Run `npm i -D playwright && npx playwright install chromium`, or use an environment that has it.')
  process.exit(2)
}

const ff = (args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] })

// A palette built from the clip itself and no dithering: flat illustration and UI stay clean, and only the
// rectangle that changed is stored for each frame, which keeps the file small.
export function encodeGif(input, fps, out, filters = '') {
  const pre = filters ? filters + ',' : ''
  const inArgs = input.endsWith('.txt') ? ['-f', 'concat', '-safe', '0', '-i', input] : ['-framerate', String(fps), '-i', input]
  ff([...inArgs, '-vf', `${pre}fps=${fps},split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, '-loop', '0', out])
}

// H.264 in yuv420p plays in every browser; GitHub recommends H.264 for uploaded video.
export function encodeMp4(input, fps, out, filters = '') {
  const pre = filters ? filters + ',' : ''
  const inArgs = input.endsWith('.txt') ? ['-f', 'concat', '-safe', '0', '-i', input] : ['-framerate', String(fps), '-i', input]
  ff([...inArgs, '-vf', `${pre}fps=${fps},scale=trunc(iw/2)*2:trunc(ih/2)*2`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', out])
}
