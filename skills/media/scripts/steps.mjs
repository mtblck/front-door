// Plays a shot list's steps in a page: moves, clicks, typing and the waits between them. capture.mjs records
// while they run. `ctx` holds the window's viewport, the network watcher, and the run's settings.
import { keyCombo, keyLabel, describeStep } from './shots.mjs'
import { typeSecret, fillSecret } from './secrets.mjs'

// Counts requests in flight, so a step can wait until the network has been quiet for half a second. Playwright's
// own networkidle only covers a page load, not the requests a click starts afterwards.
export function trackNetwork(page) {
  let inFlight = 0
  let last = Date.now()
  const done = () => { inFlight = Math.max(0, inFlight - 1); last = Date.now() }
  page.on('request', () => { inFlight++; last = Date.now() })
  page.on('requestfinished', done)
  page.on('requestfailed', done)
  return async (limit) => {
    const until = Date.now() + limit
    while (Date.now() < until) {
      if (inFlight === 0 && Date.now() - last >= 500) return
      await new Promise((r) => setTimeout(r, 50))
    }
    throw new Error(`The network didn't go quiet in ${limit / 1000} s (${inFlight} request${inFlight === 1 ? '' : 's'} still open)`)
  }
}

// Why a selector didn't work, in words: nothing matches, or it matches but is hidden.
export async function diagnose(page, selector) {
  try {
    const loc = page.locator(selector)
    const n = await loc.count()
    if (!n) return `no element matches "${selector}"`
    return (await loc.first().isVisible()) ? `"${selector}" is on the page` : `"${selector}" matches ${n} element${n > 1 ? 's' : ''}, none visible`
  } catch (e) {
    return `"${selector}" is not a valid selector (${e.message.split('\n')[0]})`
  }
}

export const targetOf = (s) => s.click ?? s.hover ?? s.type ?? s.drag ?? s.fill ?? s.select ?? s.scrollTo ?? s.waitFor ?? s.gone

// Waits for the element to be visible, then returns its center. Off-window elements fail with a hint, since
// moving the mouse there would show nothing.
async function center(page, selector, ms, viewport) {
  const loc = page.locator(selector).first()
  await loc.waitFor({ state: 'visible', timeout: ms })
  const box = await loc.boundingBox()
  if (!box) throw new Error(`"${selector}" has no size on screen`)
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  if (x < 0 || y < 0 || x > viewport.width || y > viewport.height) throw new Error(`"${selector}" is outside the window; add { "scrollTo": "${selector}" } before this step`)
  return [x, y]
}

async function step(page, s, ctx) {
  const { viewport, idle, base, named, showKeys } = ctx
  const ms = s.timeout ?? ctx.timeout
  if (s.goto) await page.goto(new URL(s.goto, base).href, { waitUntil: 'networkidle', timeout: Math.max(ms, 30000) })
  else if (s.click || s.hover) {
    const [x, y] = await center(page, s.click ?? s.hover, ms, viewport)
    await page.mouse.move(x, y, { steps: 18 })
    await page.waitForTimeout(150)
    if (s.click) await page.mouse.click(x, y)
  } else if (s.type) {
    const [x, y] = await center(page, s.type, ms, viewport)
    await page.mouse.move(x, y, { steps: 18 })
    await page.mouse.click(x, y)
    if (s.env) await typeSecret(page, s.env, named, s.delay ?? 55)
    else await page.keyboard.type(s.text ?? '', { delay: s.delay ?? 55 })
  } else if (s.drag) {
    // Press on the element, move by dx/dy in visible steps, release: sliders, split handles, canvases.
    const [x, y] = await center(page, s.drag, ms, viewport)
    await page.mouse.move(x, y, { steps: 18 })
    await page.waitForTimeout(150)
    await page.mouse.down()
    await page.mouse.move(x + (s.dx ?? 0), y + (s.dy ?? 0), { steps: s.steps ?? 30 })
    await page.mouse.up()
  } else if (s.fill) {
    // Sets a value without typing, for inputs that have no keyboard path, such as a color picker.
    // It may sit in a scrolled panel outside the crop, so bring it into view first.
    const el = page.locator(s.fill).first()
    await el.waitFor({ state: 'attached', timeout: ms })
    await el.scrollIntoViewIfNeeded({ timeout: ms })
    if (s.env) await fillSecret(el, s.env, named, ms)
    else await el.fill(String(s.value ?? ''), { timeout: ms })
  } else if (s.select) {
    const el = page.locator(s.select).first()
    await el.waitFor({ state: 'visible', timeout: ms })
    await el.selectOption(s.label !== undefined ? { label: String(s.label) } : String(s.value ?? ''), { timeout: ms })
  } else if (s.press) {
    if (showKeys) await page.evaluate((l) => window.__fdKeys?.(l), keyLabel(s.press, process.platform)).catch(() => {})
    await page.keyboard.press(keyCombo(s.press))
  } else if (s.scroll !== undefined) await page.mouse.wheel(0, s.scroll)
  else if (s.scrollTo) {
    // Smooth, so the scroll shows in the recording; done when the element has stopped moving.
    const el = page.locator(s.scrollTo).first()
    await el.waitFor({ state: 'attached', timeout: ms })
    await el.evaluate((e, block) => e.scrollIntoView({ behavior: 'smooth', block }), s.block ?? 'center')
    let prev = null
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(50)
      const b = await el.boundingBox()
      const now = b && `${Math.round(b.x)},${Math.round(b.y)}`
      if (now === prev) break
      prev = now
    }
  } else if (s.waitFor) await page.locator(s.waitFor).first().waitFor({ state: 'visible', timeout: ms })
  else if (s.gone) await page.locator(s.gone).first().waitFor({ state: 'hidden', timeout: ms })
  else if (s.waitForText) await page.getByText(s.waitForText).first().waitFor({ state: 'visible', timeout: ms })
  else if (s.waitForUrl) await page.waitForURL((u) => u.href.includes(s.waitForUrl), { timeout: ms })
  else if (s.idle) await idle(ms)
  if (s.until === 'idle') await idle(ms)
  else if (s.until) {
    await page.locator(s.until).first().waitFor({ state: 'visible', timeout: ms }).catch(async (e) => {
      if (!/Timeout/.test(e.message)) throw e
      throw new Error(`Waited ${ms / 1000} s after the step for "${s.until}" to appear (${await diagnose(page, s.until)})`)
    })
  }
  if (s.wait) await page.waitForTimeout(s.wait)
}

// Runs steps, remembering which one is running for the report.
export async function run(page, steps, phase, state, ctx) {
  for (let i = 0; i < (steps ?? []).length && !state.stopped; i++) {
    state.where = `${phase} ${i + 1}: ${describeStep(steps[i])}`
    state.step = steps[i]
    await step(page, steps[i], ctx)
  }
}

// One error line, without Playwright's call log.
export const reasonOf = (e) => e.message.split('\n')[0].replace(/^(locator|page|mouse|keyboard)\.\w+: /, '').replace(/^Timeout (\d+)ms exceeded\.?/, (_, n) => `Waited ${n / 1000} s and gave up.`)
