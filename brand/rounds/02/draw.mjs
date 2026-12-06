// Front Door, round 2: sketch 3 (the README door) drawn properly, three ways,
// and its horizontal lockup in three rounded faces.
//
//   LOGOWRIGHT=/path/to/logowright node brand/rounds/02/draw.mjs
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const KIT = join(process.env.LOGOWRIGHT || join(process.env.HOME, 'mtblck/logowright'), 'skills/logo/scripts')
const { loadFont, svg, write, rect, circle, path, lockup } = await import(join(KIT, 'brand.mjs'))
const { subtract, bounds } = await import(join(KIT, 'geometry.mjs'))

const here = dirname(fileURLToPath(import.meta.url))
const out = (f) => join(here, f)
export const C = { green: '#1d5c4b', coral: '#f0704f', paper: '#f7f5ef', dark: '#0f1714' }

// The README door. Lines are pills; the door has one corner radius. Line and
// title lengths are shares of the inner width; step adds a doorstep under it.
function door({ w = 128, h = 208, r = 16, title = [24, 0.5], lines = [1, 0.84, 0.94, 0.6], lh = 12, step = 22, knob = 11, ky = 0.8, accent = 'knob', doorstep = false }) {
  const x0 = 128 - w / 2, y0 = 128 - h / 2 - (doorstep ? 10 : 0), inset = Math.round(w * 0.17), inner = w - inset * 2
  const D = rect(x0, y0, w, h, r)
  const ty = y0 + inset
  const titleBar = rect(x0 + inset, ty, Math.round(inner * title[1]), title[0], 6)
  let y = ty + title[0] + 16
  const ls = lines.map((k) => { const d = rect(x0 + inset, y, Math.round(inner * k), lh, lh / 2); y += step; return d })
  const kx = x0 + w - inset - knob, kcy = y0 + h * ky
  const cuts = [...ls]
  const extra = doorstep ? rect(x0 - 16, y0 + h + 8, w + 32, 16, 8) : ''
  let body
  if (accent === 'knob') {
    cuts.push(titleBar, circle(kx, kcy, knob + 5))
    body = (fg, ac) => path(subtract(D, ...cuts) + extra, fg) + path(circle(kx, kcy, knob), ac)
  } else {
    cuts.push(circle(kx, kcy, knob), rect(x0 + inset - 5, ty - 5, Math.round(inner * title[1]) + 10, title[0] + 10, 11))
    body = (fg, ac) => path(subtract(D, ...cuts) + extra, fg) + path(titleBar, ac)
  }
  return { body, box: { x: x0 - (doorstep ? 16 : 0), y: y0, w: w + (doorstep ? 32 : 0), h: h + (doorstep ? 24 : 0) } }
}

const marks = {
  A: door({}),
  B: door({ w: 152, h: 200, r: 24, title: [28, 0.5], lines: [1, 0.74, 0.86], lh: 16, step: 28, knob: 13, ky: 0.82 }),
  C: door({ w: 136, h: 208, r: 20, title: [28, 0.62], lines: [1, 0.72, 0.86], lh: 14, step: 26, knob: 10, accent: 'title' }),
  D: door({ doorstep: true, h: 196 }),
}
const files = []
const markSvg = (m, fg = C.green, ac = C.coral) => ({ w: m.box.w, h: m.box.h, body: `<g transform="translate(${-m.box.x} ${-m.box.y})">${m.body(fg, ac)}</g>` })
for (const [k, m] of Object.entries(marks)) {
  const s = markSvg(m)
  write(out(`mark-${k}.svg`), svg({ w: s.w, h: s.h, title: `Front Door mark ${k}`, body: s.body }))
  files.push(out(`mark-${k}.svg`))
}
for (const [i, [fam, wt, tr]] of [['Nunito', 800, -0.01], ['M PLUS Rounded 1c', 800, -0.01], ['Rubik', 600, -0.01]].entries()) {
  const font = await loadFont(fam, wt)
  const L = lockup({ mark: markSvg(marks.A), font, name: 'Front Door', color: C.green, tracking: tr, capRatio: 0.4, gap: 0.3 })
  write(out(`lockup-${i + 1}.svg`), svg({ w: L.w, h: L.h, title: `Front Door, ${fam} ${wt}`, body: L.body }))
  files.push(out(`lockup-${i + 1}.svg`))
}
execFileSync('node', [join(KIT, 'render.mjs'), ...files, '--sheet', out('round-2.png'), '--title', 'Front Door - round 2 - the README door four ways (A to D), and lockups in Nunito, M PLUS Rounded, Rubik'], { stdio: 'inherit' })
