// Typing environment variables into a page: only into this machine, or an origin named on the command line. What
// counts is the frame that gets the keys and every frame around it, asked for again before every character.
import { within } from './lib.mjs'
import { webUrl, mayTypeSecrets } from './shots.mjs'

// The address a frame's document runs under. about:blank and srcdoc frames belong to the frame around them.
const addressOf = (frame) => {
  while (frame.url().startsWith('about:') && frame.parentFrame()) frame = frame.parentFrame()
  return frame.url()
}

// The addresses of the frames that have the keyboard: the focused one and every frame around it. The browser is
// asked, in a script world of its own, since a page can change what its own functions say about it.
async function askFocused(page) {
  const found = [page.url()]
  for (const frame of page.frames()) {
    let cdp
    try {
      cdp = await page.context().newCDPSession(frame.parentFrame() ? frame : page)
    } catch (e) {
      // A frame without a session of its own is in the tree of the frame around it.
      if (frame.isDetached() || /separate CDP session/.test(e.message)) continue
      throw e
    }
    try {
      const visit = async ({ frame: f, childFrames = [] }, around) => {
        const at = f.url.startsWith('about:') ? around : f.url
        const { executionContextId: contextId } = await cdp.send('Page.createIsolatedWorld', { frameId: f.id, worldName: 'front-door' })
        const { result } = await cdp.send('Runtime.evaluate', { expression: 'document.hasFocus()', contextId, returnByValue: true })
        if (result.value !== false) found.push(at)
        for (const c of childFrames) await visit(c, at)
      }
      await visit((await cdp.send('Page.getFrameTree')).frameTree, addressOf(frame))
    } catch (e) {
      if (!frame.isDetached()) throw e
    } finally {
      await cdp.detach().catch(() => {})
    }
  }
  return found
}

// A frame that goes away or navigates while it's asked fails the whole round, so ask everything again: leaving it
// out could miss the frame that has the keyboard.
async function focusedAddresses(page) {
  let last = 'no answer in 5 s'
  for (const until = Date.now() + 5000; ;) {
    try {
      return await within(askFocused(page), Math.max(1, until - Date.now()))
    } catch (e) {
      if (Date.now() >= until) throw new Error(`Can't tell which frame has the keyboard, so nothing more was typed (${last})`)
      last = e.message.split('\n')[0]
      await page.waitForTimeout(10)
    }
  }
}

export function readSecret(name) {
  const v = process.env[name]
  if (v === undefined) throw new Error(`Environment variable ${name} is not set`)
  return v
}

function check(addresses, name, named) {
  const at = addresses.find((a) => !mayTypeSecrets(a, named))
  if (at !== undefined) throw new Error(`Not typing ${name} into ${webUrl(at)?.origin ?? at}: pass --allow-origin with that address if you trust it`)
}

export async function typeSecret(page, name, named, delay) {
  for (const ch of readSecret(name)) {
    check(await focusedAddresses(page), name, named)
    await page.keyboard.type(ch)
    if (delay) await page.waitForTimeout(delay)
  }
}

// The handle stays with the document it was found in, so a page that navigates after the check gets nothing.
export async function fillSecret(locator, name, named, timeout) {
  const value = readSecret(name)
  check([locator.page().url()], name, named)
  const el = await locator.elementHandle({ timeout })
  const around = []
  for (let f = await el.ownerFrame(); f; f = f.parentFrame()) around.push(addressOf(f))
  check(around, name, named)
  await el.fill(value, { timeout })
}
