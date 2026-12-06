// Front Door: the plugin's own logo (locked 2026-12-06, round 2: door D with
// the Nunito 800 wordmark). A front door whose panels are a README: a title
// bar, four lines of text, a coral knob, standing on a doorstep. 256 grid.
//
// Drawn with Logowright's logo kit (github.com/mtblck/logowright), which is not
// part of this repo or a dependency of the plugin. To redraw and re-export:
//
//   LOGOWRIGHT=/path/to/logowright node brand/draw.mjs
//   node $LOGOWRIGHT/skills/logo/scripts/export.mjs brand/brand.json
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = join(process.env.LOGOWRIGHT || join(process.env.HOME, 'mtblck/logowright'), 'skills/logo/scripts')
const { loadFont, svg, write, rect, circle, path, lockup } = await import(join(KIT, 'brand.mjs'))
const { subtract, union } = await import(join(KIT, 'geometry.mjs'))

const here = dirname(fileURLToPath(import.meta.url))
const out = (f) => join(here, f)

export const C = { green: '#1d5c4b', coral: '#f0704f', paper: '#f7f5ef', mint: '#d9e8df', dark: '#0f1714' }

/**
 * The door. w × h: the slab (one corner radius r); title and lines are pills
 * cut out of it (lengths are shares of the inner width); the knob sits in a
 * hole `ring` wider than itself; the doorstep is a pill `gap` below the slab.
 */
export function door({ w = 128, h = 196, r = 16, title = [24, 0.5], lines = [1, 0.84, 0.94, 0.6], lh = 12, step = 22, knob = 11, ring = 5, ky = 0.8, stepH = 16, gap = 8, overhang = 16 } = {}) {
  const x0 = 64, y0 = 0, inset = Math.round(w * 0.17), inner = w - inset * 2
  const ty = y0 + inset
  let y = ty + title[0] + 16
  const cuts = [rect(x0 + inset, ty, Math.round(inner * title[1]), title[0], lh / 2)]
  for (const k of lines) { cuts.push(rect(x0 + inset, y, Math.round(inner * k), lh, lh / 2)); y += step }
  const kx = x0 + w - inset - knob, kcy = y0 + Math.round(h * ky)
  cuts.push(circle(kx, kcy, knob + ring))
  const body = union(subtract(rect(x0, y0, w, h, r), ...cuts), rect(x0 - overhang, y0 + h + gap, w + overhang * 2, stepH, stepH / 2))
  return { body, knob: circle(kx, kcy, knob), box: { x: x0 - overhang, y: y0, w: w + overhang * 2, h: h + gap + stepH } }
}

const m = door()
const draw = (mm, fg, ac = C.coral) => `<g transform="translate(${-mm.box.x} ${-mm.box.y})">${path(mm.body, fg)}${path(mm.knob, ac)}</g>`
const markOf = (fg) => ({ body: draw(m, fg), w: m.box.w, h: m.box.h })

write(out('mark.svg'), svg({ w: m.box.w, h: m.box.h, title: 'Front Door', body: draw(m, C.green) }))
write(out('mark-dark.svg'), svg({ w: m.box.w, h: m.box.h, title: 'Front Door', body: draw(m, C.paper) }))

// Favicon: two thick lines instead of four, a bigger knob and a heavier step,
// so the door still reads at 16 px. The export puts it on a paper tile.
const fm = door({ w: 136, h: 176, r: 18, title: [28, 0.56], lines: [1, 0.7], lh: 20, step: 34, knob: 16, ring: 6, ky: 0.76, stepH: 22, gap: 10, overhang: 14 })
write(out('favicon.svg'), svg({ w: fm.box.w, h: fm.box.h, title: 'Front Door', body: draw(fm, C.green) }))

const font = await loadFont('Nunito', 800)
for (const [layout, file] of [['horizontal', 'logo-horizontal'], ['stacked', 'logo-stacked']]) {
  for (const [suffix, fg] of [['', C.green], ['-dark', C.paper]]) {
    const l = lockup({ mark: markOf(fg), font, name: 'Front Door', layout, color: fg, tracking: -0.01, ...(layout === 'horizontal' ? { capRatio: 0.38, gap: 0.3 } : { capRatio: 0.22, gap: 0.14 }) })
    write(out(`${file}${suffix}.svg`), svg({ w: l.w, h: l.h, title: 'Front Door', body: l.body }))
  }
}

write(
  out('brand.json'),
  JSON.stringify(
    {
      name: 'Front Door',
      shortName: 'Front Door',
      tagline: 'Everything a visitor sees before they clone your repo.',
      about:
        'Front Door is a Claude Code plugin that writes and reviews a GitHub README and the repo page around it, from what widely used projects do.\n\nThe mark is a front door whose panels are a README: a title, four lines of text and a knob, standing on its doorstep. The README is the way in.',
      construction: 'On a 256 grid: a 128 × 196 door with a 16 radius; title and lines are 12-high pills cut 22 apart; the knob, radius 11, sits in a hole 5 wider; the doorstep is a 16-high pill 8 below, 16 wider each side.',
      website: 'github.com/mtblck/front-door',
      colors: [
        { name: 'Door Green', hex: C.green, role: 'primary', usage: 'The door, the wordmark, headings and the brand field.' },
        { name: 'Knob', hex: C.coral, role: 'accent', usage: 'The knob, and one highlight per layout; never body text.' },
        { name: 'Paper', hex: C.paper, role: 'paper', usage: 'Backgrounds, and the door on Door Green.' },
        { name: 'Mint', hex: C.mint, role: 'support', usage: 'Panels, rules and quiet backgrounds.' },
        { name: 'Night', hex: C.dark, role: 'dark', usage: 'The dark page.' },
      ],
      type: { display: { family: 'Nunito', weight: 800 }, text: { family: 'Nunito', weight: 400 } },
      logos: {
        mark: { file: 'mark.svg', dark: 'mark-dark.svg', minWidth: 20 },
        horizontal: { file: 'logo-horizontal.svg', dark: 'logo-horizontal-dark.svg', minWidth: 120 },
        stacked: { file: 'logo-stacked.svg', dark: 'logo-stacked-dark.svg', minWidth: 72 },
      },
      icon: { file: 'mark-dark.svg', background: C.green, favicon: 'favicon.svg', faviconBackground: C.paper },
      clearSpace: 0.25,
      exports: ['icons', 'guidelines', 'palette', 'social'],
      direction: {
        words: ['trustworthy', 'precise', 'welcoming'],
        pairs: { tone: 'between', era: 'between', volume: 'quiet', finish: 'engineered' },
        references: { like: [], avoid: ['GitHub black and green', "Logowright's navy and gold"] },
        lives: 'web',
        weirdness: 4,
      },
      legal: { owner: 'mtblck', codeLicense: 'MIT', contact: 'https://github.com/mtblck/front-door/issues' },
      out: 'dist',
    },
    null,
    2,
  ) + '\n',
)
