#!/usr/bin/env node
// Records features of a running app as GIFs: plays each shot's steps in Chromium and keeps the frames it paints.
// A drawn cursor follows the mouse and rings on each click, and a badge shows each key press, so clicks and
// shortcuts read in the recording. Steps wait for what they act on; masks and redaction blur private data in
// every frame; each shot can be recorded in several variants (light, dark, phone); a failed shot leaves a
// screenshot and a line in capture-report.md.
// Usage: node capture.mjs <shots.json> [--url URL] [--allow-origin URL,URL] [--only name] [--variant name] [--mp4] [--check]
// Environment variables are typed only into localhost and the origins named by --url and --allow-origin
// (secrets.mjs). steps.mjs plays the steps, mask.mjs blurs.
// shots.json and its format are in references/guidelines.md ("Shot lists"). Writes each shot's GIF next to
// shots.json unless the shot names `out`. Needs Playwright's Chromium and FFmpeg (not with --check).

import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname, relative } from 'node:path'
import { maskScript, badSelectors, assertMasked, hideBlind, maskError, lostError } from './mask.mjs'
import { repoOf, cantWrite } from './paths.mjs'
import { trackNetwork, diagnose, targetOf, run, reasonOf } from './steps.mjs'
import { within, needFfmpeg, loadPlaywright, encodeGif, encodeMp4, parseArgs } from './lib.mjs'
import { validateList, expandVariants, outName, redactSources, reportMarkdown, webUrl, mayTypeSecrets, reach } from './shots.mjs'

const USAGE = 'Usage: node capture.mjs <shots.json> [--url URL] [--allow-origin URL,URL] [--only name] [--variant name] [--mp4] [--check]'
const args = parseArgs(process.argv.slice(2), ['--url', '--allow-origin', '--only', '--variant'], ['--allow-origin'])
const listFile = args._[0]
if (!listFile || !existsSync(listFile)) {
  console.error(USAGE)
  process.exit(2)
}
let list
try {
  list = JSON.parse(readFileSync(listFile, 'utf8'))
} catch (e) {
  console.error(`${listFile} is not valid JSON: ${e.message}`)
  process.exit(2)
}
const problems = validateList(args.url ? { ...list, url: args.url } : list)
if (problems.length) {
  console.error(`${listFile} has ${problems.length} problem${problems.length > 1 ? 's' : ''}:\n${problems.map((p) => `  ${p}`).join('\n')}`)
  process.exit(2)
}
const base = args.url ?? list.url
if (!base) {
  console.error('No URL: set "url" in shots.json or pass --url')
  process.exit(2)
}
// What the person running this named, as opposed to what the shot list asks for.
const named = [webUrl(args.url)?.origin].filter(Boolean)
if ('allow-origin' in args) {
  for (const u of (args['allow-origin'] ?? '').split(',')) {
    if (!webUrl(u.trim())) {
      console.error(`--allow-origin "${u}": it takes full addresses, such as https://app.example.com`)
      process.exit(2)
    }
    named.push(webUrl(u.trim()).origin)
  }
}
const here = dirname(resolve(listFile))
const fromList = (p) => resolve(here, p)
for (const k of ['storageState', 'cookies']) {
  if (list[k] && !existsSync(fromList(list[k]))) {
    console.error(`"${k}": ${list[k]} not found next to ${listFile}`)
    process.exit(2)
  }
}
const reportFile = join(here, 'capture-report.md')
const loginShot = join(here, 'login.failed.png')
const failShotOf = (out) => out.replace(/\.gif$/i, '.failed.png')
{
  // Everything a run writes stays in the shot list's repo, links followed.
  const repo = repoOf(here)
  const outs = list.shots.filter((s) => !args.only || s.name === args.only).flatMap((s) => expandVariants(list, s).map((v) => resolve(here, outName(s, v))))
  const bad = [...outs.flatMap((o) => [o, o.replace(/\.gif$/i, '.mp4'), failShotOf(o)]), reportFile, loginShot].find((p) => cantWrite(p, repo))
  if (bad) {
    console.error(`${listFile} can't write ${bad}: ${cantWrite(bad, repo)}`)
    process.exit(2)
  }
}
if (args.check) {
  const n = list.shots.reduce((sum, s) => sum + expandVariants(list, s).length, 0)
  console.log(`${listFile}: ${list.shots.length} shot${list.shots.length > 1 ? 's' : ''}, ${n} recording${n > 1 ? 's' : ''}, no problems`)
  const { origins, env } = reach(list, base)
  console.log(`Opens ${origins.join(', ')}`)
  if (env.length) {
    console.log(`Types the environment variable${env.length > 1 ? 's' : ''} ${env.join(', ')}, only into ${['localhost', ...named].join(', ')}`)
    const refused = origins.filter((o) => !mayTypeSecrets(o, named))
    if (refused.length) console.log(`  not into ${refused.join(', ')}: pass --allow-origin with an address you trust`)
  }
  const sessions = ['storageState', 'cookies'].filter((k) => list[k]).map((k) => fromList(list[k]))
  if (sessions.length) console.log(`Signs in with ${sessions.join(', ')}`)
  process.exit(0)
}
const fps = list.fps ?? 25
const timeout = list.timeout ?? 10000
const settings = { base, named, timeout, showKeys: list.showKeys ?? true }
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

// A badge at the bottom of the window naming the keys of each press, since a shortcut is invisible otherwise.
const KEYS = `window.__fdKeys = (label) => {
  const b = document.createElement('div')
  b.textContent = label
  b.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);padding:8px 16px;border-radius:10px;background:rgba(20,20,20,.82);color:#fff;font:600 20px/1.2 ui-sans-serif,system-ui,sans-serif;letter-spacing:.04em;box-shadow:0 4px 16px rgba(0,0,0,.3);z-index:2147483647;pointer-events:none'
  document.documentElement.appendChild(b)
  b.animate([{ opacity: 0, transform: 'translateX(-50%) translateY(6px)' }, { opacity: 1, transform: 'translateX(-50%)' }], { duration: 120, fill: 'forwards' })
  setTimeout(() => b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = () => b.remove(), 900)
}`

function loadCookies(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'))
  const cookies = Array.isArray(data) ? data : data.cookies
  if (!Array.isArray(cookies)) throw new Error(`${file}: expected a list of cookies or { "cookies": [...] }`)
  // A cookie with no domain belongs to the shot list's URL.
  return cookies.map((c) => (c.domain || c.url ? c : { ...c, url: new URL(base).origin }))
}

const browser = await chromium.launch()
const work = mkdtempSync(join(tmpdir(), 'front-door-capture-'))
const results = []
const rel = (p) => relative(process.cwd(), p) || p
// Login shows whatever any shot would hide, so its window gets every mask in the list.
const all = (k) => [...new Set([...(list[k] ?? []), ...list.shots.flatMap((s) => s[k] ?? [])])]
try {
  if (all('mask').length) {
    const page = await browser.newPage()
    const bad = await badSelectors(page, all('mask'))
    await page.close()
    if (bad.length) throw new Error(`"mask" takes plain CSS selectors for elements, so not ${bad.map((s) => `"${s}"`).join(', ')}. For ::before or ::after, mask the element`)
  }
  // Signing in: a saved storage state, a cookie file, then the login steps, run once and shared by every shot.
  let storageState = list.storageState ? fromList(list.storageState) : undefined
  const cookies = list.cookies ? loadCookies(fromList(list.cookies)) : []
  if (list.login) {
    const viewport = list.viewport ?? { width: 1280, height: 800 }
    const context = await browser.newContext({ viewport, storageState })
    if (cookies.length) await context.addCookies(cookies)
    const sources = redactSources({ redact: all('redact') }, {})
    const masking = all('mask').length > 0 || sources.length > 0
    if (masking) await context.addInitScript(maskScript(all('mask'), sources))
    const page = await context.newPage()
    const state = {}
    try {
      const steps = list.login[0]?.goto ? list.login : [{ goto: '/' }, ...list.login]
      await run(page, steps, 'login step', state, { ...settings, viewport, idle: trackNetwork(page) })
      storageState = await context.storageState()
    } catch (e) {
      const noShot = await failureShot(page, loginShot, masking)
      const r = { label: 'login', ok: false, where: state.where, reason: reasonOf(e) + (noShot ?? ''), screenshot: noShot ? null : relative(here, loginShot), url: page.url() }
      results.push(r)
      console.error(`login: ${r.where}: ${r.reason}${noShot ? '' : ` (screenshot: ${rel(loginShot)})`}`)
    } finally {
      await context.close()
    }
  }
  const loginFailed = results.some((r) => !r.ok)

  for (const shot of loginFailed ? [] : list.shots) {
    if (args.only && shot.name !== args.only) continue
    for (const variant of expandVariants(list, shot)) {
      if (args.variant && variant.name !== args.variant) continue
      results.push(await record(shot, variant, storageState, cookies))
    }
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 2
} finally {
  await browser.close()
  rmSync(work, { recursive: true, force: true })
}

if (process.exitCode) process.exit()
const failed = results.filter((r) => !r.ok)
if (failed.length) {
  writeFileSync(reportFile, reportMarkdown(results, { listFile: relative(here, resolve(listFile)) }))
  console.error(`\n${failed.length} of ${results.length} failed:`)
  for (const r of failed) console.error(`  ${r.label}: ${r.where ? r.where + ': ' : ''}${r.reason}`)
  console.error(`Report: ${rel(reportFile)}`)
} else if (!args.only && !args.variant) rmSync(reportFile, { force: true })
process.exit(failed.length ? 1 : 0)

// Saves the page as it gave up, masked like the recording. With masks that don't hold there's no picture: returns
// why, or null once it's saved.
async function failureShot(page, path, masking) {
  try {
    if (masking) await assertMasked(page)
    await page.screenshot({ path, timeout: 5000 })
    return null
  } catch (e) {
    rmSync(path, { force: true })
    return ` (no screenshot: ${reasonOf(e)})`
  }
}

// One frame: { t, data }. Masks are brought up to date in the call before it, so it never shows what moved out from
// under them; the mask selectors that matched are added to `matched` (false when nothing is masked).
async function frameOf(cdp, viewport, scale, matched) {
  const t = Date.now() / 1000
  // The clip is in page coordinates, so follow the scroll position, or a scrolled page records its top.
  const { result, exceptionDetails: broke } = await within(cdp.send('Runtime.evaluate', { expression: `[scrollX, scrollY, ${matched ? '__fdMask()' : 'null'}]`, returnByValue: true }), 2000)
  if (broke && matched) throw maskError(`Masking stopped working: ${broke.exception?.description?.split('\n')[0] ?? broke.text}`)
  const [x, y, mask] = result.value ?? [0, 0]
  if (mask?.lost.length) throw lostError(mask.lost)
  for (const s of mask?.seen ?? []) matched.add(s)
  const { data } = await within(cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, clip: { x, y, width: viewport.width, height: viewport.height, scale } }), 5000)
  return { t, data }
}

// Takes frames for as long as `going()` says.
async function recordFrames(page, { viewport, scale, frames, loaded, matched }, going) {
  const connect = () => page.context().newCDPSession(page)
  let cdp = await connect()
  for (let misses = 0; going();) {
    try {
      const frame = await frameOf(cdp, viewport, scale, matched)
      // A frame that just loaded and can't blur itself may be readable in this one, so drop it.
      const fresh = [...loaded]
      loaded.clear()
      const { seen, hid } = await hideBlind(page, fresh)
      for (const s of seen) matched.add(s)
      if (!hid) frames.push(frame)
      misses = 0
    } catch (e) {
      // A page that is navigating drops a call or never answers it. Ask again, on a new connection.
      if (e.masking || ++misses > 5) throw e
      await page.waitForTimeout(100)
      cdp = await within(connect(), 2000).catch(() => cdp)
    }
  }
}

// Where to crop, in page pixels: a selector's box or the one given, padded and kept in the window.
async function cropBox(page, shot, viewport) {
  const box = typeof shot.crop === 'string' ? await page.locator(shot.crop).first().boundingBox() : shot.crop
  if (!box) throw new Error(`Crop target not on screen: ${shot.crop}`)
  const pad = shot.pad ?? 16
  const x = Math.max(0, box.x - pad), y = Math.max(0, box.y - pad)
  const crop = { x, y, w: Math.min(viewport.width - x, box.width + 2 * pad), h: Math.min(viewport.height - y, box.height + 2 * pad) }
  if (crop.w <= 0 || crop.h <= 0) throw new Error(`Crop target is outside the window: ${shot.crop}`)
  return crop
}

// Writes the frames and the list FFmpeg reads them from, each lasting until the next one was taken.
function writeFrames(frames, end, name) {
  const lines = ['ffconcat version 1.0']
  frames.forEach((f, i) => {
    const p = join(work, `${name}-${i}.png`)
    writeFileSync(p, Buffer.from(f.data, 'base64'))
    const next = i + 1 < frames.length ? frames[i + 1].t : end
    lines.push(`file '${p}'`, `duration ${Math.max(0.001, next - f.t).toFixed(3)}`)
  })
  lines.push(`file '${join(work, `${name}-${frames.length - 1}.png`)}'`)
  const concat = join(work, `${name}.txt`)
  writeFileSync(concat, lines.join('\n') + '\n')
  return concat
}

async function record(shot, variant, storageState, cookies) {
  const label = variant.name ? `${shot.name} (${variant.name})` : shot.name
  const out = resolve(here, outName(shot, variant))
  const failShot = failShotOf(out)
  const { viewport, scale } = variant
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, colorScheme: variant.theme, isMobile: variant.isMobile, reducedMotion: 'no-preference', storageState })
  if (cookies.length) await context.addCookies(cookies)
  await context.addInitScript(CURSOR)
  await context.addInitScript(KEYS)
  const masks = [...(list.mask ?? []), ...(shot.mask ?? [])]
  const sources = redactSources(list, shot)
  const masking = masks.length > 0 || sources.length > 0
  if (masking) await context.addInitScript(maskScript(masks, sources))
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', (e) => pageErrors.push(e.message.split('\n')[0]))
  const ctx = { ...settings, viewport, idle: trackNetwork(page) }
  const state = {}
  const matched = new Set()
  let recording = false
  let recorder = null
  try {
    await run(page, shot.setup, 'setup step', state, ctx)
    if (shot.start) await run(page, [{ goto: shot.start }], 'start', state, ctx)
    // Settle before the first frame: web fonts loaded and the network quiet (or 3 s, for apps that poll).
    state.where = 'before recording'
    await page.evaluate(() => document.fonts?.ready).catch(() => {})
    await ctx.idle(3000).catch(() => {})
    const loaded = new Set() // frames that loaded a page since the last screenshot
    if (masking) page.on('framenavigated', (f) => { if (f.parentFrame()) loaded.add(f) })
    if (masking) for (const s of await assertMasked(page)) matched.add(s)
    // Screenshots in a loop while the steps run: Chromium's screencast paints at 1x whatever the
    // deviceScaleFactor, but a screenshot's clip can scale it, at about 20 frames a second for an 800x500 page at 2x.
    const frames = []
    recording = true
    recorder = recordFrames(page, { viewport, scale, frames, loaded, matched: masking && matched }, () => recording)
    const played = (async () => {
      await page.mouse.move(viewport.width / 2, viewport.height + 5)
      await page.waitForTimeout(shot.lead ?? 600)
      await run(page, shot.steps, 'step', state, ctx)
      await page.waitForTimeout(shot.hold ?? 1500)
    })()
    // The recorder ends early only by failing, such as when a mask stops holding. Then the shot fails there.
    played.catch(() => {})
    await Promise.race([played, recorder])
    const end = Date.now() / 1000
    recording = false
    await recorder
    // The crop is measured at the end, when the shot shows the most.
    state.where = 'crop'
    const crop = shot.crop && (await cropBox(page, shot, viewport))
    if (frames.length < 2) throw new Error('Nothing moved on screen while the steps ran')
    state.where = 'encoding'
    const name = `${shot.name}${variant.name ? '-' + variant.name : ''}`
    const concat = writeFrames(frames, end, name)
    const k = Buffer.from(frames[0].data, 'base64').readUInt32BE(16) / viewport.width
    const width = shot.width ?? list.width ?? 1600
    const filters = [crop && `crop=${Math.round(crop.w * k)}:${Math.round(crop.h * k)}:${Math.round(crop.x * k)}:${Math.round(crop.y * k)}`, `scale='min(${width},iw)':-2:flags=lanczos`].filter(Boolean).join(',')
    encodeGif(concat, fps, out, filters)
    if (args.mp4) encodeMp4(concat, fps, out.replace(/\.gif$/i, '.mp4'), filters)
    const seconds = (end - frames[0].t).toFixed(1)
    const size = `${(statSync(out).size / 1024).toFixed(0)} KB`
    rmSync(failShot, { force: true })
    console.log(`${rel(out)}  ${size}  ${seconds} s`)
    if (masks.length) for (const s of (await hideBlind(page).catch(() => null))?.seen ?? []) matched.add(s)
    const unused = masks.filter((s) => !matched.has(s))
    if (unused.length) console.error(`${label}: nothing on the page matched the mask ${unused.map((s) => `"${s}"`).join(', ')}; check the frames`)
    return { label, ok: true, out: relative(here, out), size, seconds }
  } catch (e) {
    recording = false
    state.stopped = true
    await recorder?.catch(() => {})
    if (e.masking) { state.where = 'masking'; state.step = null }
    // The failing frame: what the page showed when the step gave up, masked like the recording, with the
    // step's target outlined in red if it is on the page.
    const target = state.step && targetOf(state.step)
    let why = ''
    if (target) {
      why = await diagnose(page, target)
      await page.locator(target).first().evaluate((el) => { el.style.outline = '3px solid #e5342b'; el.style.outlineOffset = '2px' }, null, { timeout: 500 }).catch(() => {})
    }
    const noShot = await failureShot(page, failShot, masking)
    let reason = reasonOf(e)
    if (why && !reason.includes(target)) reason += ` (${why})`
    else if (why && /Waited/.test(reason)) reason += ` (${why})`
    if (noShot && !e.masking) reason += noShot
    const r = { label, ok: false, where: state.where, reason, screenshot: noShot ? null : relative(here, failShot), url: page.url(), pageErrors: pageErrors.slice(-3) }
    console.error(`${label}: ${r.where ? r.where + ': ' : ''}${reason}${noShot ? '' : ` (screenshot: ${rel(failShot)})`}`)
    return r
  } finally {
    await context.close()
  }
}
