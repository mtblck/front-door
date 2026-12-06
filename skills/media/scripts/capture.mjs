#!/usr/bin/env node
// Records features of a running app as GIFs: plays each shot's steps in Chromium and keeps the frames it paints.
// A drawn cursor follows the mouse and rings on each click, so clicks read in the recording.
// Usage: node capture.mjs <shots.json> [--url http://localhost:5173] [--only name] [--mp4]
// shots.json and its format are in references/guidelines.md ("Shot lists"). Writes each shot's GIF next to
// shots.json unless the shot names `out`. Needs Playwright's Chromium and FFmpeg.

import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { needFfmpeg, loadPlaywright, encodeGif, encodeMp4, parseArgs } from './lib.mjs'

const args = parseArgs(process.argv.slice(2), ['--url', '--only'])
const listFile = args._[0]
if (!listFile || !existsSync(listFile)) {
  console.error('Usage: node capture.mjs <shots.json> [--url http://localhost:5173] [--only name] [--mp4]')
  process.exit(2)
}
const list = JSON.parse(readFileSync(listFile, 'utf8'))
const base = args.url ?? list.url
if (!base) {
  console.error('No URL: set "url" in shots.json or pass --url')
  process.exit(2)
}
const viewport = list.viewport ?? { width: 1280, height: 800 }
const scale = list.scale ?? 2
const fps = list.fps ?? 25
const theme = list.theme ?? 'light'
needFfmpeg()
const { chromium } = await loadPlaywright()

// Drawn in the page so it is in every frame and looks the same on every machine. Pointer events, not mouse
// events: an app that calls preventDefault on pointerdown (drag handles, canvases) suppresses the mouse ones.
const CURSOR = `(() => {
  const add = () => {
    const c = document.createElement('div')
    c.id = '__fd_cursor'
    c.style.cssText = 'position:fixed;left:-40px;top:-40px;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgba(20,20,20,.55);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;transition:transform .12s'
    document.documentElement.appendChild(c)
    addEventListener('pointermove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px' }, true)
    addEventListener('pointerdown', (e) => {
      c.style.transform = 'scale(.75)'
      const r = document.createElement('div')
      r.style.cssText = 'position:fixed;left:' + e.clientX + 'px;top:' + e.clientY + 'px;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid rgba(20,20,20,.45);z-index:2147483646;pointer-events:none'
      document.documentElement.appendChild(r)
      r.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: 450, easing: 'ease-out' }).onfinish = () => r.remove()
    }, true)
    addEventListener('pointerup', () => { c.style.transform = '' }, true)
  }
  if (document.documentElement) add(); else addEventListener('DOMContentLoaded', add)
})()`

const center = async (page, selector) => {
  const box = await page.locator(selector).first().boundingBox()
  if (!box) throw new Error(`Not on screen: ${selector}`)
  return [box.x + box.width / 2, box.y + box.height / 2]
}

async function step(page, s) {
  if (s.goto) await page.goto(new URL(s.goto, base).href, { waitUntil: 'networkidle' })
  else if (s.click || s.hover) {
    const [x, y] = await center(page, s.click ?? s.hover)
    await page.mouse.move(x, y, { steps: 18 })
    await page.waitForTimeout(150)
    if (s.click) await page.mouse.click(x, y)
  } else if (s.type) {
    const [x, y] = await center(page, s.type)
    await page.mouse.move(x, y, { steps: 18 })
    await page.mouse.click(x, y)
    await page.keyboard.type(s.text ?? '', { delay: s.delay ?? 55 })
  } else if (s.drag) {
    // Press on the element, move by dx/dy in visible steps, release: sliders, split handles, canvases.
    const [x, y] = await center(page, s.drag)
    await page.mouse.move(x, y, { steps: 18 })
    await page.waitForTimeout(150)
    await page.mouse.down()
    await page.mouse.move(x + (s.dx ?? 0), y + (s.dy ?? 0), { steps: s.steps ?? 30 })
    await page.mouse.up()
  } else if (s.fill) {
    // Sets a value without typing, for inputs that have no keyboard path, such as a color picker.
    // It may sit in a scrolled panel outside the crop, so bring it into view first.
    const el = page.locator(s.fill).first()
    await el.scrollIntoViewIfNeeded()
    await el.fill(String(s.value ?? ''))
  } else if (s.press) await page.keyboard.press(s.press)
  else if (s.scroll !== undefined) await page.mouse.wheel(0, s.scroll)
  else if (s.waitFor) await page.locator(s.waitFor).first().waitFor()
  if (s.wait) await page.waitForTimeout(s.wait)
}

const browser = await chromium.launch()
const work = mkdtempSync(join(tmpdir(), 'front-door-capture-'))
let failed = 0
try {
  for (const shot of list.shots) {
    if (args.only && shot.name !== args.only) continue
    const out = resolve(dirname(listFile), shot.out ?? `${shot.name}.gif`)
    const context = await browser.newContext({ viewport, deviceScaleFactor: scale, colorScheme: theme, reducedMotion: 'no-preference' })
    await context.addInitScript(CURSOR)
    const page = await context.newPage()
    let recording = false
    let recorder = null
    try {
      for (const s of shot.setup ?? []) await step(page, s)
      if (shot.start) await step(page, { goto: shot.start })
      await page.waitForTimeout(300)
      // Screenshots in a loop while the steps run: Chromium's screencast paints at 1x whatever the
      // deviceScaleFactor, but a screenshot's clip can scale it, at about 20 frames a second for an 800x500 page at 2x.
      const cdp = await context.newCDPSession(page)
      const frames = []
      recording = true
      recorder = (async () => {
        while (recording) {
          const t = Date.now() / 1000
          // The clip is in page coordinates, so follow the scroll position, or a scrolled page records its top.
          const { result } = await cdp.send('Runtime.evaluate', { expression: '[scrollX, scrollY]', returnByValue: true })
          const [x, y] = result.value ?? [0, 0]
          const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, clip: { x, y, width: viewport.width, height: viewport.height, scale } })
          frames.push({ t, data })
        }
      })()
      await page.mouse.move(viewport.width / 2, viewport.height + 5)
      await page.waitForTimeout(shot.lead ?? 600)
      for (const s of shot.steps ?? []) await step(page, s)
      await page.waitForTimeout(shot.hold ?? 1500)
      const end = Date.now() / 1000
      recording = false
      await recorder
      // Where to crop: a selector's box (padded), measured at the end, when the shot shows the most.
      let crop
      if (shot.crop) {
        const box = typeof shot.crop === 'string' ? await page.locator(shot.crop).first().boundingBox() : shot.crop
        if (!box) throw new Error(`Crop target not on screen: ${shot.crop}`)
        const pad = shot.pad ?? 16
        const x = Math.max(0, box.x - pad), y = Math.max(0, box.y - pad)
        crop = { x, y, w: Math.min(viewport.width - x, box.width + 2 * pad), h: Math.min(viewport.height - y, box.height + 2 * pad) }
      }
      if (frames.length < 2) throw new Error('Nothing moved on screen while the steps ran')
      // Each frame lasts until the next one was taken.
      const lines = ['ffconcat version 1.0']
      frames.forEach((f, i) => {
        const p = join(work, `${shot.name}-${i}.png`)
        writeFileSync(p, Buffer.from(f.data, 'base64'))
        const next = i + 1 < frames.length ? frames[i + 1].t : end
        lines.push(`file '${p}'`, `duration ${Math.max(0.001, next - f.t).toFixed(3)}`)
      })
      lines.push(`file '${join(work, `${shot.name}-${frames.length - 1}.png`)}'`)
      const concat = join(work, `${shot.name}.txt`)
      writeFileSync(concat, lines.join('\n') + '\n')
      const k = Buffer.from(frames[0].data, 'base64').readUInt32BE(16) / viewport.width
      const width = shot.width ?? 1600
      const filters = [crop && `crop=${Math.round(crop.w * k)}:${Math.round(crop.h * k)}:${Math.round(crop.x * k)}:${Math.round(crop.y * k)}`, `scale='min(${width},iw)':-2:flags=lanczos`].filter(Boolean).join(',')
      encodeGif(concat, fps, out, filters)
      if (args.mp4) encodeMp4(concat, fps, out.replace(/\.gif$/i, '.mp4'), filters)
      const seconds = (end - frames[0].t).toFixed(1)
      console.log(`${out}  ${(statSync(out).size / 1024).toFixed(0)} KB  ${seconds} s`)
    } catch (e) {
      recording = false
      await recorder?.catch(() => {})
      failed++
      await page.screenshot({ path: out.replace(/\.gif$/i, '') + '.failed.png' }).catch(() => {})
      console.error(`${shot.name}: ${e.message} (screenshot of where it stopped: ${out.replace(/\.gif$/i, '')}.failed.png)`)
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
  rmSync(work, { recursive: true, force: true })
}
process.exit(failed ? 1 : 0)
