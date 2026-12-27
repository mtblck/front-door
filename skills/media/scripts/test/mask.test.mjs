import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matchSpans, maskScript } from '../mask.mjs'

test('private text is found across the pieces it is split into', () => {
  const at = [/\w+@\w+\.com/g]
  assert.deepEqual(matchSpans(['mail demo@x.com now'], at), [{ i: 0, start: 5, end: 15 }])
  assert.deepEqual(matchSpans(['to ', 'demo', '@', 'x.com', ' now'], at), [{ i: 1, start: 0, end: 4 }, { i: 2, start: 0, end: 1 }, { i: 3, start: 0, end: 5 }])
  assert.deepEqual(matchSpans(['a@b.com c@d.com'], at).length, 2)
  assert.deepEqual(matchSpans(['nothing'], [...at, /x*/g]), [])
})

test('the page script is whole: it parses, and carries its selectors and patterns as data', () => {
  const src = maskScript(['a[title="</script>"]'], ['\\d+'])
  assert.doesNotThrow(() => new Function(src))
  assert.ok(src.includes('install(["a[title=\\"</script>\\"]"], ["\\\\d+"])'), src.slice(-120))
})
