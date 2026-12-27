#!/usr/bin/env node
// Checks the images and loops a README shows against references/guidelines.md. Zero dependencies, Node 18+.
// Usage: node check-media.mjs [repo dir] [--json]
// Reads README.md and the local image files it points to. Reports; never edits. Exit 1 on any error.

import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs'
import { resolve, join, dirname, extname, basename, relative } from 'node:path'
import { repoOf, isInside } from './paths.mjs'

const args = process.argv.slice(2)
const json = args.includes('--json')
const root = resolve(args.find((a) => !a.startsWith('--')) ?? '.')
const readmeName = ['README.md', 'readme.md', 'Readme.md', '.github/README.md'].find((n) => existsSync(join(root, n)))
if (!readmeName) {
  console.error(`No README.md in ${root}`)
  process.exit(2)
}
const readmePath = join(root, readmeName)
const text = readFileSync(readmePath, 'utf8')
const findings = []
const add = (level, rule, message, line) => findings.push({ level, rule, message, line })
const MB = 1024 * 1024

// Image references: Markdown images and <img>/<source> tags (tags may span lines). Code fences are skipped.
const lineOf = (i) => text.slice(0, i).split('\n').length
const fences = []
for (const m of text.matchAll(/^\s*(```+|~~~+)[^\n]*\n[\s\S]*?^\s*\1\s*$/gm)) fences.push([m.index, m.index + m[0].length])
const inFence = (i) => fences.some(([a, b]) => i >= a && i < b)
// A <picture> with light and dark sources is one picture.
const pictureTags = [...text.matchAll(/<picture\b[\s\S]*?<\/picture>/gi)].map((m) => [m.index, m.index + m[0].length])
const groupOf = (i) => pictureTags.findIndex(([a, b]) => i >= a && i < b)
const refs = []
for (const m of text.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)[^)]*\)/g)) if (!inFence(m.index)) refs.push({ src: m[2], alt: m[1], line: lineOf(m.index), tag: 'md', group: groupOf(m.index) })
for (const m of text.matchAll(/<(img|source|video)\b([^>]*)>/gis)) {
  if (inFence(m.index)) continue
  const attr = (n) => m[2].match(new RegExp(`\\b${n}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1]
  const src = attr('src') ?? attr('srcset')?.split(/[\s,]+/)[0]
  if (src) refs.push({ src, alt: attr('alt'), line: lineOf(m.index), tag: m[1].toLowerCase(), media: attr('media'), group: groupOf(m.index) })
}

// Reads the facts the rules need from GIF, WebP and PNG headers. Anything else is left alone.
function probe(buf) {
  if (buf.slice(0, 3).toString('latin1') === 'GIF') return gif(buf)
  if (buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return webp(buf)
  if (buf.readUInt32BE(0) === 0x89504e47) {
    let frames = 1, ms = 0
    for (let p = 8; p + 8 <= buf.length;) {
      const len = buf.readUInt32BE(p), type = buf.slice(p + 4, p + 8).toString('latin1')
      if (type === 'acTL') frames = buf.readUInt32BE(p + 8)
      if (type === 'fcTL') { const n = buf.readUInt16BE(p + 28), d = buf.readUInt16BE(p + 30) || 100; ms += (n * 1000) / d }
      if (type === 'IEND') break
      p += 12 + len
    }
    return { kind: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), frames, ms, loops: true }
  }
  const head = buf.slice(0, 4096).toString('utf8')
  if (/<svg\b/i.test(head)) {
    const svg = buf.toString('utf8')
    const tag = svg.match(/<svg\b[^>]*>/i)?.[0] ?? ''
    const num = (n) => Number(tag.match(new RegExp(`\\b${n}\\s*=\\s*["']?([\\d.]+)`, 'i'))?.[1]) || undefined
    const box = tag.match(/viewBox\s*=\s*["'][\d.\s-]+?\s([\d.]+)\s+([\d.]+)["']/i)
    // CSS keyframes or SMIL make an SVG move; its timing isn't a frame count, so the loop rules skip it.
    const moves = /@keyframes|<animate(Transform|Motion)?\b|<set\b/i.test(svg)
    return { kind: 'svg', width: num('width') ?? Number(box?.[1]), height: num('height') ?? Number(box?.[2]), frames: 1, animated: moves }
  }
  return null
}

function gif(buf) {
  const width = buf.readUInt16LE(6), height = buf.readUInt16LE(8)
  let p = 13
  if (buf[10] & 0x80) p += 3 * (1 << ((buf[10] & 7) + 1))
  let frames = 0, ms = 0, loops = false, delay = 0
  const skipBlocks = () => { while (p < buf.length && buf[p] !== 0) p += buf[p] + 1; p++ }
  while (p < buf.length) {
    const b = buf[p]
    if (b === 0x3b) break
    if (b === 0x21) {
      const label = buf[p + 1]
      if (label === 0xf9) delay = buf.readUInt16LE(p + 4)
      if (label === 0xff && buf.slice(p + 3, p + 14).toString('latin1') === 'NETSCAPE2.0') loops = true
      p += 2
      skipBlocks()
    } else if (b === 0x2c) {
      frames++
      // Browsers play delays under 2/100 s as 1/10 s.
      ms += (delay < 2 ? 10 : delay) * 10
      delay = 0
      const flags = buf[p + 9]
      p += 10
      if (flags & 0x80) p += 3 * (1 << ((flags & 7) + 1))
      p++
      skipBlocks()
    } else break
  }
  return { kind: 'gif', width, height, frames, ms, loops: frames > 1 ? loops : true }
}

function webp(buf) {
  let width = 0, height = 0, frames = 0, ms = 0, loops = true
  for (let p = 12; p + 8 <= buf.length;) {
    const type = buf.slice(p, p + 4).toString('latin1'), len = buf.readUInt32LE(p + 4)
    if (type === 'VP8X') { width = buf.readUIntLE(p + 12, 3) + 1; height = buf.readUIntLE(p + 15, 3) + 1 }
    if (type === 'VP8 ' && !width) { width = buf.readUInt16LE(p + 14) & 0x3fff; height = buf.readUInt16LE(p + 16) & 0x3fff }
    if (type === 'VP8L' && !width) { const b = buf.readUInt32LE(p + 9); width = (b & 0x3fff) + 1; height = ((b >> 14) & 0x3fff) + 1 }
    if (type === 'ANIM') loops = buf.readUInt16LE(p + 12) === 0
    if (type === 'ANMF') { frames++; ms += buf.readUIntLE(p + 20, 3) }
    p += 8 + len + (len & 1)
  }
  return { kind: 'webp', width, height, frames: frames || 1, ms, loops }
}

const local = (src) => !/^[a-z][a-z0-9+.-]*:|^\/\//i.test(src) && !src.startsWith('#')
// A stray % (100%.png) isn't an escape; take the path as written.
const safeDecode = (s) => { try { return decodeURIComponent(s) } catch { return s } }
const repo = repoOf(root)
const MAX_READ = 100 * MB
// What an image file holds, or null when it isn't one this can read: not a regular file, huge, or cut short.
function read(path, stat) {
  if (!stat.isFile() || stat.size > MAX_READ) return null
  try { return probe(readFileSync(path)) ?? {} } catch { return null }
}
const listText = (p) => (existsSync(p) && isInside(repo, p) && statSync(p).isFile() && statSync(p).size < MB ? readFileSync(p, 'utf8') : '')
const seen = new Map()
let animated = 0, weight = 0
for (const r of refs) {
  if (!local(r.src)) continue
  const rel = safeDecode(r.src.split(/[?#]/)[0])
  const path = rel.startsWith('/') ? join(root, rel) : resolve(dirname(readmePath), rel)
  if (!existsSync(path)) continue
  // The README is untrusted: a path or a link that leaves the repo is never opened.
  if (!isInside(repo, path)) { add('info', 'outside', `${r.src} leads outside the repo; not checked`, r.line); continue }
  if (seen.has(path)) { r.local = { name: relative(root, path), moving: seen.get(path).frames > 1 || Boolean(seen.get(path).animated), kind: seen.get(path).kind }; continue }
  const stat = statSync(path), size = stat.size
  const content = read(path, stat), info = content ?? {}
  if (!content && size <= 10 * MB) add('warn', 'unreadable', `${relative(root, path)} can't be read as an image: it's ${stat.isFile() ? (size ? 'damaged or cut short' : 'empty') : 'not a file'}`, r.line)
  seen.set(path, info)
  const name = relative(root, path)
  const moving = info.frames > 1 || Boolean(info.animated)
  const framed = moving && info.kind !== 'svg'
  r.local = { name, moving, kind: info.kind }
  if (moving) { animated++; weight += size }
  if (size > 10 * MB) add('error', 'too-big', `${name} is ${(size / MB).toFixed(1)} MB; GitHub caps images and GIFs at 10 MB`, r.line)
  else if (moving && size > 5 * MB) add('warn', 'size', `${name} is ${(size / MB).toFixed(1)} MB; keep a loop under 5 MB (shorter, smaller, or fewer colors)`, r.line)
  else if (!moving && size > 2 * MB) add('warn', 'size', `${name} is ${(size / MB).toFixed(1)} MB; keep a still under 2 MB`, r.line)
  if (framed && info.ms > 10000) add('warn', 'length', `${name} runs ${(info.ms / 1000).toFixed(1)} s; keep a loop under 10 s, one feature each`, r.line)
  if (framed && !info.loops) add('warn', 'loop', `${name} plays once and stops; render it to loop`, r.line)
  if (framed && info.width && info.width < 1000) add('info', 'resolution', `${name} is ${info.width} px wide; at 2x (1600 or more) it stays sharp on high-density screens`, r.line)
  if (r.tag !== 'source' && (r.alt === undefined || !r.alt.trim())) add('warn', 'alt', `${name} has no alt text; say what it shows, since a paused or blocked loop shows only that`, r.line)
  else if (moving && r.alt && r.alt.trim().split(/\s+/).length < 4) add('info', 'alt', `${name}: alt "${r.alt}" is short; say what happens in the loop`, r.line)
  if (framed) {
    const dir = dirname(path), stem = basename(path, extname(path))
    const sources = existsSync(dir) ? readdirSync(dir).filter((f) => f.startsWith(stem + '.') && /\.(html|json)$/.test(f)) : []
    // A variant's GIF (report-dark.gif) comes from the shot named "report".
    const names = stem.split('-').map((_, i, parts) => parts.slice(0, parts.length - i).join('-'))
    const listed = existsSync(dir) && readdirSync(dir).some((f) => /shots\.json$/.test(f) && names.some((n) => listText(join(dir, f)).includes(`"${n}"`)))
    if (!sources.length && !listed) add('info', 'source', `${name} has no scene or shot list next to it (${stem}.html, or a shots.json naming "${stem}"); it can't be re-rendered when the feature changes`, r.line)
  }
}

// What a failed capture leaves behind is scratch, and can show private data: a page as it gave up.
const readmeDir = join(root, '.github', 'readme')
if (existsSync(readmeDir)) {
  for (const f of readdirSync(readmeDir).filter((f) => /\.failed\.png$|^capture-report\.md$/.test(f)))
    add('warn', 'scratch', `.github/readme/${f} is left from a failed capture; delete it rather than commit it`)
}

// The first screen: a still or a loop near the top, and a link to try it when the project has one.
// What the images show, judged against what the README claims (guidelines section 1). Images existing is not
// the bar: a hero alone, stills where a feature is an action, or features with no picture beside their
// siblings' each get a recommendation. Whether a picture fits its feature is for a person to judge; the
// inventory below lists each one with the section it sits in, so the review can open them one by one.
const headings = []
for (const m of text.matchAll(/^(#{1,6})\s+(.+?)\s*#*\s*$|<h([1-6])\b[^>]*>([\s\S]*?)<\/h\3>/gm)) {
  if (inFence(m.index)) continue
  headings.push({ level: (m[1] ?? '#'.repeat(Number(m[3]))).length, text: (m[2] ?? m[4]).replace(/<[^>]+>/g, '').replace(/[*_`]/g, '').trim(), line: lineOf(m.index) })
}
const sectionAt = (line) => [...headings].reverse().find((h) => h.line <= line && h.level >= 2) ?? null
const parentOf = (h) => [...headings].reverse().find((p) => p.line < h.line && p.level < h.level) ?? null
const BADGE = /shields\.io|badgen\.net|badge|\/actions\/workflows\/|codecov\.io|coveralls\.io|contrib\.rocks|opencollective\.com|sponsors/i
const LOGO = /\b(logo|wordmark|logotype)\b/i
const imageLike = (r) => local(r.src) || /user-attachments|githubusercontent|\.(gif|png|jpe?g|webp|svg|mp4|mov|webm)(\?|$)/i.test(r.src)
const pictures = []
for (const r of refs) {
  if (!imageLike(r) || BADGE.test(r.src)) continue
  // The light and dark images of one <picture> are one picture; so are repeats of one file.
  const same = pictures.find((p) => (r.group >= 0 && p.group === r.group) || p.src === r.src)
  const moving = r.local ? r.local.moving : r.tag === 'video' || /\.(gif|mp4|mov|webm)(\?|$)|user-attachments\/assets/i.test(r.src)
  if (same) { same.moving ||= moving; if (!same.alt && r.alt) same.alt = r.alt; continue }
  const logo = LOGO.test(r.alt ?? '') || LOGO.test(basename(r.src.split(/[?#]/)[0]))
  pictures.push({ src: r.src, alt: r.alt, line: r.line, group: r.group, moving, logo, section: sectionAt(r.line)?.text ?? null })
}
const shows = pictures.filter((p) => !p.logo)
const loops = shows.filter((p) => p.moving)

// Features the README claims: bold-led bullets at the top or under a features-like heading, else that
// heading's subsections.
const FEATURE_HEAD = /feature|highlight|what (it|you can) do|why\b|styles?\b|capabilit|tour|showcase/i
const BOILER = /install|getting started|get started|quick ?start|requirements|prerequisite|usage|use\b|api\b|develop|build|contribut|licen[cs]e|security|support|versioning|changelog|release|faq|credits?|acknowledg|sponsor|thanks|author|hosting|deploy|docs|documentation|privacy|related|alternatives|limits?\b|limitations|roadmap|community|code of conduct|test/i
const firstH2 = headings.find((h) => h.level === 2)?.line ?? Infinity
const under = (line, h) => {
  const end = headings.find((x) => x.line > h.line && x.level <= h.level)?.line ?? Infinity
  return line > h.line && line < end
}
const featureHeads = headings.filter((h) => h.level === 2 && FEATURE_HEAD.test(h.text))
const features = []
let offset = 0
text.split('\n').forEach((l, i) => {
  const line = i + 1, at = offset
  offset += l.length + 1
  if (inFence(at)) return
  const m = l.match(/^\s{0,3}[-*+]\s+\*\*([^*]+?)\*\*/)
  if (!m) return
  if (line < firstH2 || featureHeads.some((h) => under(line, h))) features.push({ name: m[1].replace(/[.:]\s*$/, '').trim(), line })
})
if (!features.length) {
  for (const h of headings) if (h.level === 3 && featureHeads.some((f) => under(h.line, f))) features.push({ name: h.text, line: h.line })
}
const listOf = (xs, n = 6) => xs.slice(0, n).map((x) => `"${x}"`).join(', ') + (xs.length > n ? ` and ${xs.length - n} more` : '')

if (!shows.length) {
  const logoOnly = pictures.some((p) => p.logo)
  add('info', 'hero', logoOnly
    ? 'The only images are logos; nothing shows the project. Add a hero that shows it working, and a loop per feature with something to see'
    : 'No image of the project in the first 40 lines; a screenshot, loop or explainer there shows what it is before anyone reads')
} else {
  if (!shows.some((p) => p.line <= 40)) add('info', 'hero', 'No image of the project in the first 40 lines; a screenshot, loop or explainer there shows what it is before anyone reads')
  if (shows.length === 1) {
    add('info', 'one-image', features.length >= 2
      ? `One picture for ${features.length} features (${listOf(features.map((f) => f.name))}). The hero says what it is; a short loop under each feature that has something to see shows it working. Pick the features a first-time visitor needs`
      : `The ${shows[0].moving ? 'hero' : 'still hero'} is the only picture. It says what the project is; a short loop under each feature that has something to see shows it working`, shows[0].line)
  } else if (!loops.length) {
    add('info', 'stills', `All ${shows.length} pictures are stills. Where a feature is an action or a change (a drag, a scan, a setting switched, before and after), a 3 to 8 s loop shows it happening; animate those stills or add a loop beside them`, shows[0].line)
  }
  // A per-feature pattern with gaps: sibling sections show a picture, these don't.
  const shownIn = new Set(shows.map((p) => sectionAt(p.line)?.line))
  const gaps = []
  for (const h of headings.filter((x) => x.level >= 2 && !shownIn.has(x.line) && !BOILER.test(x.text))) {
    const parent = parentOf(h)
    if (parent && h.level > 2 && BOILER.test(parent.text)) continue
    const siblings = headings.filter((x) => x !== h && x.level === h.level && parentOf(x) === parent)
    if (siblings.filter((x) => shownIn.has(x.line)).length >= 2) gaps.push(h)
  }
  if (gaps.length) add('info', 'unshown', `${listOf(gaps.map((g) => g.text))} ${gaps.length === 1 ? 'has' : 'have'} no picture where the sections beside ${gaps.length === 1 ? 'it' : 'them'} do; show ${gaps.length === 1 ? 'it' : 'each'} the same way, or say why not`, gaps[0].line)
}
const homepage = (() => {
  try { return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).homepage } catch { return undefined }
})()
if (homepage && !/github\.com/.test(homepage) && !text.includes(homepage.replace(/\/$/, ''))) add('info', 'demo-link', `package.json homepage ${homepage} isn't linked from the README`)

const summary = { images: seen.size, animated, animatedMB: Number((weight / MB).toFixed(1)), pictures: shows.length, loops: loops.length, features: features.length }
const files = [...seen].map(([p, i]) => ({ file: relative(root, p), ...i }))
const inventory = pictures.map(({ group, ...p }) => ({ ...p, kind: p.logo ? 'logo' : p.moving ? 'loop' : 'still' }))
if (json) console.log(JSON.stringify({ file: readmePath, summary, files, pictures: inventory, features, findings }, null, 2))
else {
  console.log(`${relative(process.cwd(), readmePath) || readmePath}: ${summary.images} local images, ${animated} animated (${summary.animatedMB} MB); ${shows.length} picture(s) of the project, ${loops.length} moving, for ${features.length} feature(s)`)
  for (const p of inventory) console.log(`  ${`L${p.line}`.padEnd(6)}${p.kind.padEnd(6)}${(p.section ?? '(top)').slice(0, 28).padEnd(30)}${p.alt ? `"${p.alt.slice(0, 70)}"` : p.src}`)
  if (features.length) console.log(`  features: ${features.map((f) => f.name).join('; ')}`)
  for (const f of findings) console.log(`${f.level.padEnd(5)} ${f.rule.padEnd(11)} ${f.line ? `L${f.line}`.padEnd(6) : '      '}${f.message}`)
  if (!findings.length) console.log('No findings in the files. Still match each feature to the picture that shows it, and each loop to what it shows (guidelines section 1).')
}
process.exit(findings.some((f) => f.level === 'error') ? 1 : 0)
