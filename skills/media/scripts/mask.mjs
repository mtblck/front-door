// The page script that blurs private data while capture.mjs records. The functions in SCRIPT are turned
// into source and run in the page, before the page's own scripts, in every frame; hideBlind() finds the frames
// where they can't.
//
// Elements that match a mask selector get a blur filter. Text that matches a redaction pattern gets a CSS
// highlight that makes the glyphs transparent and leaves only a blurred shadow, or a filter on its element where
// a highlight can't hide it (inputs, selects, SVG text, selected or zoomed text). No text node, attribute or style is
// changed, which breaks React and friends: the filter is a finished Web Animation, so it doesn't start or stop
// the page's own transitions, and the highlight's rule is a constructed sheet, which a Content-Security-Policy
// doesn't block. Everything is found again before every frame is taken.
// It can't read images, canvases, CSS-generated text or closed shadow roots written in the HTML.

import { within } from './lib.mjs'

// Where the patterns match a run of texts read as one: [{ i, start, end }], one span for each text touched.
export function matchSpans(texts, patterns) {
  const all = texts.join('')
  const spans = []
  for (const re of patterns) for (const m of all.matchAll(re)) {
    const from = m.index, to = m.index + m[0].length
    let at = 0
    texts.forEach((t, i) => {
      const start = Math.max(0, from - at), end = Math.min(t.length, to - at)
      if (start < end) spans.push({ i, start, end })
      at += t.length
    })
  }
  return spans
}

// The document and every shadow root in it.
function allRoots(shadowOf) {
  const out = [document]
  for (let i = 0; i < out.length; i++)
    for (const el of out[i].querySelectorAll('*')) { const r = shadowOf(el); if (r) out.push(r) }
  return out
}

// The text under a root, in runs that read as one line: <b>demo</b>@example.com is one run.
function textRuns(root) {
  const inline = new Map()
  const isInline = (el) => {
    if (!inline.has(el)) inline.set(el, /^(inline|contents|ruby)/.test(getComputedStyle(el).display))
    return inline.get(el)
  }
  const blockOf = (el) => { while (el?.parentElement && isInline(el)) el = el.parentElement; return el }
  const runs = []
  let block = null
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (n) =>
    (n.nodeType === 1 && /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD)$/.test(n.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) })
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.nodeType === 1) { if (n.tagName === 'BR') block = null; continue }
    const b = n.parentElement ? blockOf(n.parentElement) : root
    if (b !== block) { runs.push([]); block = b }
    runs.at(-1).push(n)
  }
  return runs
}

// Calls hide(text node, start, end) for private text, and returns the fields that show some.
function findPrivate(root, patterns, hide) {
  for (const run of textRuns(root)) {
    // Each node alone too: "Key" and "sk_live_..." in two tags join into one word that no pattern starts in.
    for (const nodes of run.length > 1 ? [...run.map((t) => [t]), run] : [run])
      for (const s of matchSpans(nodes.map((t) => t.data), patterns)) hide(nodes[s.i], s.start, s.end)
  }
  return [...root.querySelectorAll('input, textarea, select')].filter((el) => {
    if (el.type === 'password' || el.type === 'hidden') return false
    const shown = el.tagName !== 'SELECT' ? [el.value || el.placeholder || '']
      : [...(el.multiple || el.size > 1 ? el.options : el.selectedOptions)].map((o) => o.label)
    return shown.some((t) => matchSpans([t], patterns).length)
  })
}

// How far to blur an element so nothing in it reads: by its largest text, and by the size of its pictures.
function blurFor(el, shadowOf) {
  let px = 10
  // How much transforms and an SVG's viewBox enlarge an element on screen.
  const scaleOf = (e) => {
    const m = e.ownerSVGElement && e.getScreenCTM?.()
    if (m) return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1
    const b = e.getBoundingClientRect(), cs = getComputedStyle(e)
    return Math.sqrt((b.width * b.height) / ((e.offsetWidth ?? parseFloat(cs.width)) * (e.offsetHeight ?? parseFloat(cs.height)))) || 1
  }
  const own = scaleOf(el)
  const visit = (e) => {
    const scale = e === el ? 1 : scaleOf(e) / own
    px = Math.max(px, parseFloat(getComputedStyle(e).fontSize) * 0.9 * (Number.isFinite(scale) ? Math.max(1, scale) : 1))
    if (/^(img|canvas|video|picture|svg|iframe)$/i.test(e.tagName)) { const b = e.getBoundingClientRect(); px = Math.max(px, Math.min(b.width, b.height) * 0.15) }
    for (const c of [...e.children, ...(shadowOf(e)?.children ?? [])]) visit(c)
  }
  visit(el)
  return Math.round(px)
}

// Blurs elements, and drops the blur of those that aren't asked for any more.
function blurrer() {
  let held = new Map()
  // The newest animation wins, so one the page starts later takes the blur away until it's made again.
  const holds = (el, { anim, px }) => anim.playState === 'finished' && getComputedStyle(el).filter === `blur(${px}px)`
  return (wanted) => {
    for (const [el, h] of held) if (!wanted.has(el)) h.anim.cancel()
    const next = new Map()
    for (const [el, px] of wanted) {
      let h = held.get(el)
      if (!h || h.px !== px || !holds(el, h)) {
        const anim = el.animate([{ filter: `blur(${px}px)` }, { filter: `blur(${px}px)` }], { duration: 1, fill: 'both' })
        anim.finish()
        h?.anim.cancel()
        h = { px, anim }
      }
      next.set(el, h)
    }
    held = next
  }
}

// Whether an element shows something that no blur covers. Dialogs and popovers are drawn above the page, outside
// their parents' filters; a display:contents element has no box of its own to blur.
function isBare(el, topLayer) {
  const range = document.createRange()
  range.selectNodeContents(el)
  if (!el.getClientRects().length && !range.getClientRects().length) return false
  for (let e = el; e;) {
    const cs = getComputedStyle(e)
    if (cs.display !== 'contents' && parseFloat(cs.filter.match(/blur\(([\d.]+)px/)?.[1] ?? 0) >= 8) return false
    if (e.matches(topLayer)) return true
    e = e.assignedSlot ?? e.parentElement ?? e.getRootNode().host
  }
  return true
}

// The rule that hides redacted text, as a function that returns its sheet. A sheet belongs to the document it was
// made in, and a frame's first about:blank gives way to its real page.
function redactionSheet() {
  let sheet = null, sheetFor = null
  return () => {
    if (sheetFor === document) return sheet
    sheet = new CSSStyleSheet()
    sheetFor = document
    // ::target-text is what a link to a phrase (#:~:text=) marks, drawn over every highlight.
    for (const s of ['::highlight(fd-redact)', '::target-text']) sheet.insertRule(`${s}{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:0 0 1em rgba(128,128,128,.95)!important;background-color:rgba(128,128,128,.18)!important}`)
    return sheet
  }
}

// Updates a child frame: what its masks match, or null for one that can't blur itself, because it runs no
// scripts or this one broke there. A cross-origin frame can't be asked, and sees to itself.
function updateFrame(f) {
  if (f.hasAttribute('sandbox') && !f.sandbox.contains('allow-scripts')) return null
  try { if (!f.contentWindow?.document) return [] } catch { return [] }
  try { return f.contentWindow.__fdMask().seen } catch { return null }
}

function install(selectors, sources) {
  const TOP = ':is(:modal, :popover-open, :fullscreen)'
  const patterns = sources.map((s) => new RegExp(s, 'g'))
  const child = window !== window.top
  // Closed shadow roots can't be reached from outside, so note each one as it's made.
  const closed = new WeakMap()
  const attach = Element.prototype.attachShadow
  Element.prototype.attachShadow = function (init) {
    const root = attach.call(this, init)
    if (init?.mode === 'closed') closed.set(this, root)
    return root
  }
  const shadowOf = (el) => el.shadowRoot ?? closed.get(el)
  const hl = new Highlight()
  hl.priority = 2 ** 30 // above the page's own highlights, such as search results
  const sheetNow = redactionSheet()
  const blur = blurrer()
  // Elements around frames that can't blur themselves, found by hideBlind() from outside the page.
  window.__fdBlind = new Set()
  // Nothing outside a child frame hears that a blur failed in it, so it hides itself, and its open dialogs.
  const hideAll = (radii = new Map()) => {
    for (const el of [document.documentElement, ...allRoots(shadowOf).flatMap((r) => [...r.querySelectorAll(TOP)])]) if (el) radii.set(el, 40)
    blur(radii)
  }

  const redact = (roots, wanted) => {
    if (CSS.highlights.get('fd-redact') !== hl) CSS.highlights.set('fd-redact', hl)
    hl.clear()
    // The selection's colors are drawn over every highlight, and a shadow doesn't grow with CSS zoom, so there
    // blur elements instead.
    const selecting = getSelection()?.type === 'Range'
    const hide = (node, start, end) => {
      const el = node.parentElement?.closest('text') ?? (selecting || node.parentElement?.currentCSSZoom > 1 ? node.parentElement ?? node.getRootNode().host : null)
      if (el) wanted.add(el)
      else hl.add(new StaticRange({ startContainer: node, startOffset: start, endContainer: node, endOffset: end }))
    }
    for (const r of roots) {
      if (!r.adoptedStyleSheets.includes(sheetNow())) r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheetNow()]
      for (const el of findPrivate(r, patterns, hide)) wanted.add(el)
    }
  }

  // Brings every blur up to date. Returns the mask selectors that match something (`seen`), here and in the
  // frames it can reach, and what it couldn't blur (`lost`).
  window.__fdMask = () => {
    if (!document.documentElement) return { seen: [], lost: [] }
    const roots = allRoots(shadowOf)
    const find = (s) => roots.flatMap((r) => [...r.querySelectorAll(s)]).map((el) => el.closest('text, select') ?? el)
    const blind = new Set([...window.__fdBlind].filter((f) => f.isConnected)), wanted = new Set(blind), seen = new Set(), masked = new Map()
    if (patterns.length) redact(roots, wanted)
    for (const s of selectors) {
      const els = find(s)
      if (els.length) seen.add(s)
      masked.set(s, els.flatMap((el) => [el, ...el.querySelectorAll(TOP)]))
      for (const el of masked.get(s)) wanted.add(el)
    }
    for (const f of find('iframe, frame')) {
      const inside = updateFrame(f)
      if (!inside) { wanted.add(f); blind.add(f) }
      for (const s of inside ?? []) seen.add(s)
    }
    const radii = new Map([...wanted].map((el) => [el, blind.has(el) ? 40 : blurFor(el, shadowOf)]))
    blur(radii)
    const lost = [...masked].filter(([, els]) => els.some((el) => isBare(el, TOP))).map(([s]) => `what the mask "${s}" matches`)
    if ([...wanted].some((el) => isBare(el, TOP)) && !lost.length) lost.push('something private on the page')
    if (lost.length && child) hideAll(radii)
    return { seen: [...seen], lost }
  }
  const loop = () => {
    try { window.__fdMask() } catch { if (child) hideAll() }
    requestAnimationFrame(loop)
  }
  loop()
}

const SCRIPT = [matchSpans, allRoots, textRuns, findPrivate, blurFor, blurrer, isBare, redactionSheet, updateFrame, install]
export const maskScript = (selectors, sources) => `(() => {\n${SCRIPT.join('\n')}\ninstall(${JSON.stringify(selectors)}, ${JSON.stringify(sources)})\n})()`

// The mask selectors that can't work: ones the browser rejects (masks are plain CSS, so not Playwright's text=
// or :has-text()), and pseudo-elements, which are masked through their element.
export const badSelectors = (page, selectors) => page.evaluate((list) => list.filter((s) => {
  if (/::|:(before|after|first-line|first-letter)\b/.test(s.replace(/"[^"]*"|'[^']*'/g, ''))) return true
  try { document.createDocumentFragment().querySelector(s); return false } catch { return true }
}), selectors)

// An error that says masking failed, so the report can name it rather than the step that was running.
export const maskError = (message) => Object.assign(new Error(message), { masking: true })
export const lostError = (lost) => maskError(`Masking can't blur ${lost.join(', or ')}; mask a parent element instead`)

// Finds the frames that can't blur themselves and has the page around them do it. A page can't tell from inside: a
// frame sandboxed by its own response headers looks like any frame from another site. Its masks are installed but
// never run, as no callback does. Returns the selectors that match in the others (`seen`), and whether it `hid` one.
export async function hideBlind(page, frames = page.frames()) {
  const seen = []
  let hid = false
  for (const f of frames) {
    if (!f.parentFrame() || f.isDetached()) continue
    const own = await within(f.evaluate(() => {
      let runs = false
      const t = new EventTarget()
      t.addEventListener('x', () => { runs = true })
      t.dispatchEvent(new Event('x'))
      return runs && window.__fdMask().seen
    }), 2000).catch(() => null)
    seen.push(...(own || []))
    try {
      // A frame can also fail to answer because it's navigating, so one that answers later is shown again.
      const added = await within((async () => (await f.frameElement()).evaluate((el, blind) => {
        const known = el.ownerDocument.defaultView.__fdBlind
        if (!blind) known.delete(el)
        return blind && !known.has(el) && Boolean(known.add(el))
      }, !own))(), 2000)
      hid ||= added
    } catch (e) {
      if (!own && !f.isDetached() && !page.isClosed()) throw maskError(`Masking can't reach a frame (${e.message.split('\n')[0]})`)
    }
  }
  return { seen, hid }
}

// Updates the masks and throws if something isn't blurred, or if they never got into the page.
export async function assertMasked(page) {
  const { seen } = await hideBlind(page)
  const r = await page.evaluate(() => (window.__fdMask ? window.__fdMask() : null))
  if (!r) throw maskError('Masking did not load in this page')
  if (r.lost.length) throw lostError(r.lost)
  return [...seen, ...r.seen]
}
