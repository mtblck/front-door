#!/usr/bin/env node
// Checks the images and loops a README shows against references/guidelines.md. Zero dependencies, Node 18+.
// Usage: node check-media.mjs [repo dir] [--json]
// Reads README.md and the local image files it points to. Reports; never edits. Exit 1 on any error.

import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs'
import { resolve, join, dirname, extname, basename, relative } from 'node:path'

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
const refs = []
for (const m of text.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)[^)]*\)/g)) if (!inFence(m.index)) refs.push({ src: m[2], alt: m[1], line: lineOf(m.index), tag: 'md' })
for (const m of text.matchAll(/<(img|source|video)\b([^>]*)>/gis)) {
  if (inFence(m.index)) continue
  const attr = (n) => m[2].match(new RegExp(`\\b${n}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1]
  const src = attr('src') ?? attr('srcset')?.split(/[\s,]+/)[0]
  if (src) refs.push({ src, alt: attr('alt'), line: lineOf(m.index), tag: m[1].toLowerCase(), media: attr('media') })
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
const seen = new Map()
let animated = 0, weight = 0
for (const r of refs) {
  if (!local(r.src)) continue
  const rel = decodeURIComponent(r.src.split(/[?#]/)[0])
  const path = rel.startsWith('/') ? join(root, rel) : resolve(dirname(readmePath), rel)
  if (!existsSync(path) || seen.has(path)) continue
  const size = statSync(path).size
  const info = probe(readFileSync(path)) ?? {}
  seen.set(path, info)
  const name = relative(root, path)
  const moving = info.frames > 1
  if (moving) { animated++; weight += size }
  if (size > 10 * MB) add('error', 'too-big', `${name} is ${(size / MB).toFixed(1)} MB; GitHub caps images and GIFs at 10 MB`, r.line)
  else if (moving && size > 5 * MB) add('warn', 'size', `${name} is ${(size / MB).toFixed(1)} MB; keep a loop under 5 MB (shorter, smaller, or fewer colors)`, r.line)
  else if (!moving && size > 2 * MB) add('warn', 'size', `${name} is ${(size / MB).toFixed(1)} MB; keep a still under 2 MB`, r.line)
  if (moving && info.ms > 10000) add('warn', 'length', `${name} runs ${(info.ms / 1000).toFixed(1)} s; keep a loop under 10 s, one feature each`, r.line)
  if (moving && !info.loops) add('warn', 'loop', `${name} plays once and stops; render it to loop`, r.line)
  if (moving && info.width && info.width < 1000) add('info', 'resolution', `${name} is ${info.width} px wide; at 2x (1600 or more) it stays sharp on high-density screens`, r.line)
  if (r.tag !== 'source' && (r.alt === undefined || !r.alt.trim())) add('warn', 'alt', `${name} has no alt text; say what it shows, since a paused or blocked loop shows only that`, r.line)
  else if (moving && r.alt && r.alt.trim().split(/\s+/).length < 4) add('info', 'alt', `${name}: alt "${r.alt}" is short; say what happens in the loop`, r.line)
  if (moving) {
    const dir = dirname(path), stem = basename(path, extname(path))
    const sources = existsSync(dir) ? readdirSync(dir).filter((f) => f.startsWith(stem + '.') && /\.(html|json)$/.test(f)) : []
    // A variant's GIF (report-dark.gif) comes from the shot named "report".
    const names = stem.split('-').map((_, i, parts) => parts.slice(0, parts.length - i).join('-'))
    const listed = existsSync(dir) && readdirSync(dir).some((f) => /shots\.json$/.test(f) && names.some((n) => readFileSync(join(dir, f), 'utf8').includes(`"${n}"`)))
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
const firstShown = refs.filter((r) => local(r.src) || /user-attachments|githubusercontent|\.(gif|png|jpe?g|webp|svg)(\?|$)/i.test(r.src)).filter((r) => !/shields\.io|badge/i.test(r.src))
if (!firstShown.some((r) => r.line <= 40)) add('info', 'hero', 'No image of the project in the first 40 lines; a screenshot, loop or explainer there shows what it is before anyone reads')
const homepage = (() => {
  try { return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).homepage } catch { return undefined }
})()
if (homepage && !/github\.com/.test(homepage) && !text.includes(homepage.replace(/\/$/, ''))) add('info', 'demo-link', `package.json homepage ${homepage} isn't linked from the README`)

const summary = { images: seen.size, animated, animatedMB: Number((weight / MB).toFixed(1)) }
const files = [...seen].map(([p, i]) => ({ file: relative(root, p), ...i }))
if (json) console.log(JSON.stringify({ file: readmePath, summary, files, findings }, null, 2))
else {
  console.log(`${relative(process.cwd(), readmePath) || readmePath}: ${summary.images} local images, ${animated} animated (${summary.animatedMB} MB)`)
  for (const f of findings) console.log(`${f.level.padEnd(5)} ${f.rule.padEnd(11)} ${f.line ? `L${f.line}`.padEnd(6) : '      '}${f.message}`)
  if (!findings.length) console.log('No findings.')
}
process.exit(findings.some((f) => f.level === 'error') ? 1 : 0)
