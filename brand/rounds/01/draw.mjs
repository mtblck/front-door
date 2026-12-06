// Front Door, round 1: nine sketches on a 3 × 3 grid, in black.
// Rows are structures (symbol, lettermark, wordmark); columns are weirdness 2, 3
// and 4. Drawn with Logowright's logo kit, which is not part of this repo:
//
//   LOGOWRIGHT=/path/to/logowright node brand/rounds/01/draw.mjs
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const KIT = join(process.env.LOGOWRIGHT || join(process.env.HOME, 'mtblck/logowright'), 'skills/logo/scripts')
const { loadFont, text, svg, write, rect, circle, poly } = await import(join(KIT, 'brand.mjs'))
const { union, subtract, intersect, bounds, solid, transform, erode } = await import(join(KIT, 'geometry.mjs'))

const here = dirname(fileURLToPath(import.meta.url))
const out = (f) => join(here, f)
const font = await loadFont('Schibsted Grotesk', 700)

// Each letter of a word as its own outline, laid out with the font's kerning.
function letters(str, size, tracking = 0) {
  const s = size / font.unitsPerEm
  const gs = [...str].map((c) => font.charToGlyph(c))
  let x = 0
  return gs.map((g, i) => {
    if (i > 0) x += font.getKerningValue(gs[i - 1], g) * s + tracking * size
    const p = g.getPath(x, 0, size).toPathData(2)
    x += g.advanceWidth * s
    return { ch: str[i], d: p ? solid(p) : '', raw: p }
  })
}
// A glyph's counters: every subpath but the largest.
const counters = (raw) => {
  const subs = raw.split(/(?=M)/).filter(Boolean).map((d) => ({ d, b: bounds(d) }))
  subs.sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h)
  return subs.slice(1).map((s) => s.d)
}
// A door seen swinging inward: the hinge edge full height, the free edge shorter.
const slab = (x1, y1, x2, y2, swing) => poly([[x1, y1], [x2, y1 + swing], [x2, y2 - swing], [x1, y2]])

const cells = []

// 1 · Symbol · 2: a door ajar in its frame; the gap is where the light comes out.
{
  const frame = subtract(rect(52, 24, 152, 212), rect(78, 50, 100, 186))
  const door = subtract(slab(78, 50, 146, 236, 12), circle(130, 146, 9))
  cells.push(union(frame, door))
}

// 2 · Symbol · 3: an arched front door under a fanlight, the fanlight a rising sun.
{
  const cx = 128, top = 108
  const frame = subtract(union(rect(64, top, 128, 128), circle(cx, top, 64)), union(rect(84, top, 88, 128), circle(cx, top, 44)))
  const rays = [36, 72, 108, 144].map((a) => transform(rect(cx - 4, top - 60, 8, 60), { rotate: a - 90, about: [cx, top] }))
  const fan = subtract(intersect(circle(cx, top, 34), rect(94, 0, 68, top)), ...rays)
  const leaf = subtract(rect(94, top + 10, 68, 118), circle(146, 180, 8))
  cells.push(union(frame, fan, leaf))
}

// 3 · Symbol · 4: the door is the README: a title bar, lines of text and a knob.
{
  const door = rect(64, 20, 128, 216, 6)
  const cuts = [rect(84, 44, 72, 22, 3), rect(84, 84, 88, 10, 5), rect(84, 104, 76, 10, 5), rect(84, 124, 84, 10, 5), rect(84, 144, 52, 10, 5), circle(166, 178, 10)]
  cells.push(subtract(door, ...cuts))
}

// 4 · Lettermark · 2: F inside D; the F's arms double as the door's hinges.
{
  const D = subtract(union(rect(48, 24, 80, 208), circle(128, 128, 104)), rect(0, 0, 48, 256))
  const Dc = subtract(union(rect(80, 56, 48, 144), circle(128, 128, 72)), rect(0, 0, 80, 256))
  const F = union(rect(80, 56, 28, 144), rect(80, 56, 80, 26), rect(80, 116, 60, 24))
  cells.push(union(subtract(D, Dc), intersect(F, Dc)))
}

// 5 · Lettermark · 3: a D laid on its back is an arched doorway, a door ajar inside.
{
  const [Dl] = letters('D', 300)
  const d = transform(Dl.d, { rotate: -90, about: [0, 0] })
  const b = bounds(d)
  const D = transform(d, { x: 128 - b.x - b.w / 2, y: 128 - b.y - b.h / 2 })
  const c = counters(transform(Dl.raw, { rotate: -90, about: [0, 0] }) )
  const cb = bounds(transform(c[0], { x: 128 - b.x - b.w / 2, y: 128 - b.y - b.h / 2 }))
  const counter = transform(c[0], { x: 128 - b.x - b.w / 2, y: 128 - b.y - b.h / 2 })
  const leaf = intersect(counter, rect(cb.x - 1, cb.y - 1, cb.w * 0.74, cb.h + 2))
  cells.push(union(D, subtract(leaf, circle(cb.x + cb.w * 0.58, cb.y + cb.h * 0.6, 9))))
}

// 6 · Lettermark · 4: the markdown # is the door frame; its middle square is a door ajar.
{
  const w = 30
  const hash = union(rect(64, 16, w, 224), rect(162, 16, w, 224), rect(16, 64, 224, w), rect(16, 162, 224, w))
  const inner = [94, 94, 68, 68]
  const leaf = subtract(slab(94, 94, 142, 162, 8), circle(130, 130, 5))
  cells.push(union(subtract(hash, rect(...inner)), leaf))
}

// 7 · Wordmark · 2: "Front Door", the D's counter a door left ajar.
{
  const ls = letters('Front Door', 120, -0.01)
  const D = ls[6], c = counters(D.raw)[0], cb = bounds(c)
  const leaf = intersect(erode(c, 6), slab(cb.x, cb.y, cb.x + cb.w * 0.62, cb.y + cb.h, 6))
  cells.push(union(...ls.map((l) => l.d).filter(Boolean), leaf))
}

// 8 · Wordmark · 3: "front door", the n is an arched doorway with its door inside.
{
  const ls = letters('front door', 120, -0.01)
  const n = ls[3], nb = bounds(n.d)
  const opening = subtract(rect(nb.x + 1, nb.y, nb.w - 2, -nb.y), n.d)
  const parts = opening.split(/(?=M)/).filter(Boolean).map((d) => ({ d, b: bounds(d) })).sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h)
  const leaf = subtract(erode(parts[0].d, 5), circle(parts[0].b.x + parts[0].b.w - 12, -24, 4.5))
  cells.push(union(...ls.map((l) => l.d).filter(Boolean), leaf))
}

// 9 · Wordmark · 4: "front door" looking back: the oo of door are eyes behind a letterbox flap.
{
  const ls = letters('front door', 120, -0.01)
  const o1 = bounds(ls[7].d), o2 = bounds(ls[8].d)
  const eye = (b) => circle(b.x + b.w * 0.42, b.y + b.h * 0.6, b.w * 0.2)
  const flap = rect(o1.x - 6, o1.y - 10, o2.x + o2.w - o1.x + 12, o1.h * 0.34, 6)
  const word = union(...ls.map((l) => l.d).filter(Boolean))
  cells.push(union(subtract(word, rect(o1.x - 12, o1.y - 16, o2.x + o2.w - o1.x + 24, o1.h * 0.34 + 12)), flap, eye(o1), eye(o2)))
}

cells.forEach((d, i) => {
  const b = bounds(d), p = 2
  write(out(`${i + 1}.svg`), svg({ w: b.w + p * 2, h: b.h + p * 2, title: `Front Door sketch ${i + 1}`, body: `<path d="${d}" fill="#000" fill-rule="evenodd" transform="translate(${p - b.x} ${p - b.y})"/>` }))
})
execFileSync('node', [join(KIT, 'render.mjs'), ...cells.map((_, i) => out(`${i + 1}.svg`)), '--sheet', out('round-1.png'), '--rows', 'Symbol,Lettermark,Wordmark', '--cols', 'Weirdness 2,Weirdness 3,Weirdness 4', '--title', 'Front Door · round 1 · nine unrefined sketches, pick one to three', '--mono'], { stdio: 'inherit' })
