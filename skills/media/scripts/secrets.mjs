// Typing environment variables into a page: only into this machine, or an origin named on the command line. What
// counts is the frame that gets the keys, asked for again before every character.
import { within } from './lib.mjs'
import { webUrl, mayTypeSecrets } from './shots.mjs'

// The address a frame's document runs under. about:blank and srcdoc frames belong to the frame around them.
async function addressOf(frame) {
  for (let f = frame; f; f = f.parentFrame()) {
    const href = await within(f.evaluate(() => location.href), 2000).catch(() => 'unknown')
    if (!href.startsWith('about:')) return href
  }
  return 'about:blank'
}

// The frame that has the keyboard, through nested frames and shadow roots.
async function focusedFrame(page) {
  let frame = page.mainFrame()
  for (;;) {
    const active = await within(frame.evaluateHandle(() => {
      let el = document.activeElement
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
      return el
    }), 2000)
    const inner = await active.asElement()?.contentFrame()
    if (!inner) return frame
    frame = inner
  }
}

export function readSecret(name) {
  const v = process.env[name]
  if (v === undefined) throw new Error(`Environment variable ${name} is not set`)
  return v
}

async function check(frame, name, named) {
  const at = await addressOf(frame)
  if (!mayTypeSecrets(at, named)) throw new Error(`Not typing ${name} into ${webUrl(at)?.origin ?? at}: pass --allow-origin with that address if you trust it`)
}

export async function typeSecret(page, name, named, delay) {
  for (const ch of readSecret(name)) {
    await check(await focusedFrame(page), name, named)
    await page.keyboard.type(ch)
    if (delay) await page.waitForTimeout(delay)
  }
}

// The handle stays with the document it was found in, so a page that navigates after the check gets nothing.
export async function fillSecret(locator, name, named, timeout) {
  const value = readSecret(name)
  const el = await locator.elementHandle({ timeout })
  await check(await el.ownerFrame(), name, named)
  await el.fill(value, { timeout })
}
