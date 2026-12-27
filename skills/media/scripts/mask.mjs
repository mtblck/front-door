// The page script that blurs private data while capture.mjs records. Zero dependencies: install() is turned
// into source and runs in the page, before the page's own scripts, in every frame of it.

// Blurs every element matching a mask selector (a CSS filter on it) and every stretch of text matching a
// redaction pattern: a CSS highlight that makes the glyphs transparent and leaves only a blurred shadow, or a
// filter on the element where a highlight can't hide them (inputs, selects, SVG text). No text node is rewritten
// (that breaks React and friends). The styles are constructed sheets, which a page's Content-Security-Policy
// doesn't block, and they go in every shadow root too. Matches are found again before every frame is taken.
// It can't see text in images, canvases, or CSS-generated content: mask those by selector.
function install(selectors, sources) {
  const res = sources.map((s) => new RegExp(s, 'g'))
  const MARK = 'data-fd-redact'
  const sheet = new CSSStyleSheet()
  // One rule each, so that one selector can't take the others down with it. No transition, or the blur fades in.
  // The radius follows the font size: 6 px hides body text but leaves a 20 px address readable.
  for (const s of selectors) sheet.insertRule(`${s}{filter:blur(max(10px,.9em))!important;transition:none!important}`)
  sheet.insertRule(`[${MARK}]{filter:blur(max(8px,.7em))!important;transition:none!important}`)
  const hl = typeof Highlight === 'function' && CSS.highlights ? new Highlight() : null
  if (hl) {
    CSS.highlights.set('fd-redact', hl)
    sheet.insertRule('::highlight(fd-redact){color:transparent;-webkit-text-fill-color:transparent;text-shadow:0 0 1em rgba(128,128,128,.95);background-color:rgba(128,128,128,.18)}')
  }
  // Closed shadow roots can't be reached from outside, so note each one as it's made.
  const closed = new WeakMap()
  const attach = Element.prototype.attachShadow
  Element.prototype.attachShadow = function (init) {
    const root = attach.call(this, init)
    if (init?.mode === 'closed') closed.set(this, root)
    return root
  }

  const roots = () => {
    const out = [document]
    for (let i = 0; i < out.length; i++)
      for (const el of out[i].querySelectorAll('*')) { const r = el.shadowRoot ?? closed.get(el); if (r) out.push(r) }
    return out
  }
  const hits = (text) => res.some((re) => { re.lastIndex = 0; return re.test(text) })
  let marked = new Set()

  // Redacts the text under a root. Text is matched node by node, and again joined across inline elements, so
  // <b>demo</b>@example.com is found as well.
  function redactText(root, marks) {
    const inline = new Map()
    const isInline = (el) => {
      if (!inline.has(el)) inline.set(el, /^(inline|contents|ruby)/.test(getComputedStyle(el).display))
      return inline.get(el)
    }
    const blockOf = (el) => { while (el?.parentElement && isInline(el)) el = el.parentElement; return el }
    const blur = (node, start, end) => {
      const svgText = node.parentElement?.closest('text')
      if (svgText) marks.add(svgText)
      else if (hl) hl.add(new StaticRange({ startContainer: node, startOffset: start, endContainer: node, endOffset: end }))
      else if (node.parentElement) marks.add(node.parentElement)
    }
    let run = [], block
    const flush = () => {
      const texts = run.length > 1 ? [...run.map((t) => [t]), run] : [run]
      for (const nodes of texts) {
        const text = nodes.map((t) => t.data).join('')
        for (const re of res) {
          re.lastIndex = 0
          for (let m = re.exec(text); m; m = re.exec(text)) {
            if (!m[0]) { re.lastIndex++; continue }
            let at = 0
            for (const t of nodes) {
              const a = Math.max(0, m.index - at), b = Math.min(t.length, m.index + m[0].length - at)
              if (a < b) blur(t, a, b)
              at += t.length
            }
          }
        }
      }
      run = []
    }
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (n) =>
      (n.nodeType === 1 && /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD)$/.test(n.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) })
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeType === 1) { if (n.tagName === 'BR') flush(); continue }
      const b = n.parentElement ? blockOf(n.parentElement) : root
      if (b !== block) { flush(); block = b }
      run.push(n)
    }
    flush()
  }

  function redactFields(root, marks) {
    for (const el of root.querySelectorAll('input, textarea, select')) {
      if (el.type === 'password' || el.type === 'hidden') continue
      const shown = el.tagName !== 'SELECT' ? [el.value || el.placeholder || '']
        : [...(el.multiple || el.size > 1 ? el.options : el.selectedOptions)].map((o) => o.label)
      if (shown.some(hits)) marks.add(el)
    }
  }

  // Brings every blur up to date. Returns the mask selectors that match something now.
  window.__fdMask = () => {
    if (!document.documentElement) return []
    const all = roots()
    for (const r of all) if (!r.adoptedStyleSheets.includes(sheet)) r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet]
    if (res.length) {
      const marks = new Set()
      hl?.clear()
      for (const r of all) { redactText(r, marks); redactFields(r, marks) }
      for (const el of marked) if (!marks.has(el)) el.removeAttribute(MARK)
      for (const el of marks) if (!el.hasAttribute(MARK)) el.setAttribute(MARK, '')
      marked = marks
    }
    return selectors.filter((s) => all.some((r) => r.querySelector(s)))
  }
  // What should be blurred and isn't: a page style that wins, or an element a filter does nothing to.
  window.__fdMaskLost = () => {
    window.__fdMask()
    const all = roots()
    const lost = (el) => {
      const cs = getComputedStyle(el)
      if (cs.display === 'none') return false
      return !cs.filter.includes('blur') || cs.display === 'contents' || (el instanceof SVGElement && /^(tspan|textPath)$/.test(el.tagName))
    }
    return [...selectors, `[${MARK}]`].filter((s) => all.some((r) => [...r.querySelectorAll(s)].some(lost)))
  }
  const loop = () => { try { window.__fdMask() } catch {} requestAnimationFrame(loop) }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', loop); else loop()
}

export const maskScript = (selectors, sources) => `(${install})(${JSON.stringify(selectors)}, ${JSON.stringify(sources)})`

// The mask selectors a browser rejects. Masks are plain CSS; Playwright's text= and :has-text() aren't.
export const badSelectors = (page, selectors) => page.evaluate((list) => list.filter((s) => {
  try { document.createDocumentFragment().querySelector(s); return false } catch { return true }
}), selectors)

// Updates the masks and throws if any of them doesn't blur what it matches, or never got into the page.
export async function assertMasked(page) {
  const lost = await page.evaluate(() => (window.__fdMaskLost ? window.__fdMaskLost() : null))
  if (!lost) throw new Error('Masking did not load in this page')
  if (lost.length) throw new Error(`Masking has no effect on ${lost.map((s) => `"${s}"`).join(', ')}; mask a parent element instead`)
}
