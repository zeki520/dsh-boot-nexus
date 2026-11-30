import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const css = readFileSync(new URL('../assets/suite/lib/splash.css', import.meta.url), 'utf8')
const js = readFileSync(new URL('../assets/suite/lib/splash.js', import.meta.url), 'utf8')

test('suite blackout is decorative even when it overlays the confirmation button', () => {
  const rule = css.match(/\.dsu-black\s*\{([^}]*)\}/)
  assert.ok(rule, 'blackout rule exists')
  assert.match(rule[1], /pointer-events:\s*none\s*;/)
})

function target() {
  const listeners = new Map()
  const key = (type, capture) => type + ':' + Boolean(capture)
  return {
    addEventListener(type, listener, capture) { listeners.set(key(type, capture), listener) },
    removeEventListener(type, listener, capture) {
      if (listeners.get(key(type, capture)) === listener) listeners.delete(key(type, capture))
    },
    fire(type, event, capture) { listeners.get(key(type, capture))?.(event) },
    count() { return listeners.size },
  }
}

for (const key of ['Enter', ' ', 'Spacebar']) {
  test('suite capture-phase confirmation handles ' + JSON.stringify(key) + ' and cleans up', async () => {
    const boundary = js.match(/(function waitAction\(\) \{[\s\S]*?)\n\s*function releaseAll\(/)
    assert.ok(boundary, 'vendored waitAction is present')
    const document = target()
    const ui = { btn: target(), action: target() }
    const waiters = []
    const waitAction = runInNewContext(boundary[1] + '\nwaitAction', {
      document, ui, waiters, skipped: false, C: { requireInteraction: true },
    })
    const waiting = waitAction()
    let prevented = false
    document.fire('keydown', { key, preventDefault() { prevented = true } }, true)
    assert.equal(prevented, true, 'capture-registered handler receives the confirmation key')
    await waiting
    assert.deepEqual([document.count(), ui.btn.count(), ui.action.count(), waiters.length], [0, 0, 0, 0])
  })
}
