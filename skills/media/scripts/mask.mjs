// The page script that blurs private data while capture.mjs records. Zero dependencies: the functions in SCRIPT
// are turned into source and run in the page, before the page's own scripts, in every frame that runs scripts.
//
// Elements that match a mask selector get a blur filter. Text that matches a redaction pattern gets a CSS
// highlight that makes the glyphs transparent and leaves only a blurred shadow, or a filter on its element where
// a highlight can't hide it (inputs, selects, SVG text, selected text). No text node, attribute or style is
// changed, which breaks React and friends: the filter is a finished Web Animation, so it doesn't start or stop
// the page's own transitions, and the highlight's rule is a constructed sheet, which a Content-Security-Policy
// doesn't block. Everything is found again before every frame is taken.
// It can't read images, canvases, CSS-generated text or closed shadow roots written in the HTML.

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
  const visit = (e) => {
    px = Math.max(px, parseFloat(getComputedStyle(e).fontSize) * 0.9)
    if (/^(img|canvas|video|picture|svg|iframe)$/i.test(e.tagName)) { const b = e.getBoundingClientRect(); px = Math.max(px, Math.min(b.width, b.height) * 0.15) }
    for (const c of [...e.children, ...(shadowOf(e)?.children ?? [])]) visit(c)
  }
  visit(el)
  return Math.round(px)
}

// Blurs elements, and drops the blur of those that aren't asked for any more.
function blurrer() {
  let held = new Map()
  const holds = (a) => a.playState === 'finished' && a.replaceState !== 'removed'
  return (wanted) => {
    for (const [el, h] of held) if (!wanted.has(el)) h.anim.cancel()
    const next = new Map()
    for (const [el, px] of wanted) {
      let h = held.get(el)
      if (!h || h.px !== px || !holds(h.anim)) {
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
  const sheet = new CSSStyleSheet()
  sheet.insertRule('::highlight(fd-redact){color:transparent;-webkit-text-fill-color:transparent;text-shadow:0 0 1em rgba(128,128,128,.95);background-color:rgba(128,128,128,.18)}')
  const blur = blurrer()
  // A frame that can't run this script can't blur anything in itself. A cross-origin one that can does.
  const isBlind = (f) => {
    if (f.hasAttribute('sandbox') && !f.sandbox.contains('allow-scripts')) return true
    try { return Boolean(f.contentWindow?.document) && !f.contentWindow.__fdMask } catch { return false }
  }

  const redact = (roots, wanted) => {
    if (CSS.highlights.get('fd-redact') !== hl) CSS.highlights.set('fd-redact', hl)
    hl.clear()
    // The selection's colors are drawn over every highlight, so while there is one, blur elements instead.
    const selecting = getSelection()?.type === 'Range'
    const hide = (node, start, end) => {
      const el = node.parentElement?.closest('text') ?? (selecting ? node.parentElement ?? node.getRootNode().host : null)
      if (el) wanted.add(el)
      else hl.add(new StaticRange({ startContainer: node, startOffset: start, endContainer: node, endOffset: end }))
    }
    for (const r of roots) {
      if (!r.adoptedStyleSheets.includes(sheet)) r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet]
      for (const el of findPrivate(r, patterns, hide)) wanted.add(el)
    }
  }

  // Brings every blur up to date. Returns the mask selectors that match something (`seen`), here and in the
  // frames it can reach, and what it couldn't blur (`lost`).
  window.__fdMask = () => {
    if (!document.documentElement) return { seen: [], lost: [] }
    const roots = allRoots(shadowOf)
    const find = (s) => roots.flatMap((r) => [...r.querySelectorAll(s)]).map((el) => el.closest('text') ?? el)
    const wanted = new Set(), blind = new Set(), seen = new Set(), masked = new Map()
    if (patterns.length) redact(roots, wanted)
    for (const s of selectors) {
      const els = find(s)
      if (els.length) seen.add(s)
      masked.set(s, els.flatMap((el) => [el, ...el.querySelectorAll(TOP)]))
      for (const el of masked.get(s)) wanted.add(el)
    }
    for (const f of find('iframe, frame')) {
      if (isBlind(f)) { wanted.add(f); blind.add(f) } else try { for (const s of f.contentWindow.__fdMask().seen) seen.add(s) } catch {}
    }
    const radii = new Map([...wanted].map((el) => [el, blind.has(el) ? 40 : blurFor(el, shadowOf)]))
    blur(radii)
    const lost = [...masked].filter(([, els]) => els.some((el) => isBare(el, TOP))).map(([s]) => `what the mask "${s}" matches`)
    if ([...wanted].some((el) => isBare(el, TOP)) && !lost.length) lost.push('something private on the page')
    // Nothing outside a child frame hears about this, so it hides itself.
    if (lost.length && child) blur(radii.set(document.documentElement, 40))
    return { seen: [...seen], lost }
  }
  const loop = () => { try { window.__fdMask() } catch {} requestAnimationFrame(loop) }
  loop()
}

const SCRIPT = [matchSpans, allRoots, textRuns, findPrivate, blurFor, blurrer, isBare, install]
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

// Updates the masks and throws if something isn't blurred, or if they never got into the page.
export async function assertMasked(page) {
  const r = await page.evaluate(() => (window.__fdMask ? window.__fdMask() : null))
  if (!r) throw maskError('Masking did not load in this page')
  if (r.lost.length) throw lostError(r.lost)
}
