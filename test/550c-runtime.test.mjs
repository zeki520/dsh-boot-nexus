import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize } from '../src/host/config.js'
import { buildBootActs } from '../src/host/suite.js'
import { createFakeDom, loadRuntime, makePlan } from './helpers/fake-dom.mjs'

const engine = { base: '/dsh-boot-nexus/550c/token', url: '/dsh-boot-nexus/550c/token/frame', nonce: 'random-nonce', timeoutMs: 180000 }
function frameBoot() {
  const env = createFakeDom()
  env.win.location.origin = 'http://127.0.0.1:12345'
  const internals = loadRuntime(env)
  const plan = makePlan({ choice: '550c', engine550c: engine, acts: [{ kind: '550c', engine }], boot: { maxMs: 181000, mode: 'session' } })
  const api = internals.dbnBootMain(env.win, env.doc, { plan })
  env.advance(16)
  const frame = env.doc.getElementById('dbn-stage').firstChild
  frame.contentWindow = {}
  return { ...env, internals, plan, api, frame }
}
function signal(env, type, changes = {}) {
  env.win.dispatch('message', { source: env.frame.contentWindow, origin: env.win.location.origin, data: { ns: 'dbn-550c', v: 1, nonce: engine.nonce, type }, ...changes })
}

test('550c choices survive normalization without changing existing random default', () => {
  assert.equal(normalize({ boot: { choice: '550c' } }).boot.choice, '550c')
  assert.equal(normalize({ boot: { choice: 'random-all' } }).boot.choice, 'random-all')
  assert.equal(normalize({}).boot.choice, 'random')
})
test('550c owns one act and never appends or substitutes a video pool', () => {
  assert.deepEqual(buildBootActs('550c', null, engine), [{ kind: '550c', engine }])
  assert.deepEqual(buildBootActs('550c', null, null), [])
})
test('550c frame completes once, waits for clientReady, destroys listeners and frame', () => {
  const env = frameBoot()
  assert.equal(env.frame.tagName, 'IFRAME')
  assert.equal(env.frame.src, engine.url)
  signal(env, 'ready')
  signal(env, 'done')
  assert.equal(env.api.state, 'playing')
  env.api.clientReady()
  assert.equal(env.api.state, 'revealed')
  assert.equal(env.frame.parentNode, null)
  assert.equal(env.frame.src, 'about:blank')
  assert.equal(env.win._listeners.get('message').length, 0)
  signal(env, 'done')
  assert.equal(env.api.state, 'revealed')
  env.api.dispose()
  assert.equal(env.pending(), 0)
})
test('550c ignores foreign source, origin, nonce and protocol version', () => {
  const env = frameBoot()
  env.api.clientReady()
  signal(env, 'done', { source: {} })
  signal(env, 'done', { origin: 'https://other.invalid' })
  signal(env, 'done', { data: { ns: 'dbn-550c', v: 1, nonce: 'wrong', type: 'done' } })
  signal(env, 'done', { data: { ns: 'dbn-550c', v: 2, nonce: engine.nonce, type: 'done' } })
  assert.equal(env.api.state, 'playing')
  signal(env, 'ready')
  signal(env, 'done')
  assert.equal(env.api.state, 'revealed')
  env.api.dispose()
})
test('550c error fails open, retains a diagnostic and does not burn session', () => {
  const env = frameBoot()
  signal(env, 'error', { data: { ns: 'dbn-550c', v: 1, nonce: engine.nonce, type: 'error', detail: 'asset missing' } })
  assert.equal(env.api.failed, true)
  assert.equal(env.api.state, 'revealed')
  assert.match(env.api.error, /asset missing/)
  assert.equal(env.win.sessionStorage.getItem('dbn:played:test-session'), null)
  assert.equal(env.frame.parentNode, null)
  env.api.dispose()
})
test('550c missing ready and whole-show timeouts are failures with full cleanup', () => {
  for (const ready of [false, true]) {
    const env = frameBoot()
    if (ready) signal(env, 'ready')
    env.advance(ready ? 180000 : 10000)
    assert.equal(env.api.failed, true)
    assert.equal(env.api.state, 'revealed')
    assert.match(env.api.error, /timeout/)
    env.api.dispose()
    assert.equal(env.pending(), 0)
  }
})
test('550c structured route error preserves the actual message', () => {
  const env = frameBoot()
  signal(env, 'error', { data: { ns: 'dbn-550c', v: 1, nonce: engine.nonce, type: 'error', detail: { message: '550C engine load failed' } } })
  assert.match(env.api.error, /550C engine load failed/)
  assert.equal(env.api.failed, true)
  env.api.dispose()
})

test('an unavailable explicitly selected 550c engine fails open instead of playing an unrelated pool', () => {
  const env = createFakeDom()
  const internals = loadRuntime(env)
  const plan = makePlan({ choice: '550c', acts: [] })
  const api = internals.dbnBootMain(env.win, env.doc, { plan })
  env.advance(16)
  assert.equal(api.failed, true)
  assert.equal(api.state, 'revealed')
  assert.match(api.error, /550c.*missing/i)
  api.dispose()
})

test('the parent native-caption override is removed on dispose', () => {
  const env = frameBoot()
  env.doc.head = env.doc.createElement('head')
  env.doc.documentElement.appendChild(env.doc.head)
  env.doc.documentElement.dataset = { platform: 'win32' }
  signal(env, 'ready', { data: { ns: 'dbn-550c', v: 1, nonce: engine.nonce, type: 'ready', detail: { captionSymbol: '#fff' } } })
  const style = env.doc.head.children.find(el => el.getAttribute('data-dbn-550c-caption') === '')
  assert.ok(style)
  env.api.dispose()
  assert.equal(style.parentNode, null)
})

test('dispose during 550c destroys frame before any callback and leaves no timers', () => {
  const env = frameBoot()
  env.api.dispose()
  assert.equal(env.frame.src, 'about:blank')
  assert.equal(env.win._listeners.get('message').length, 0)
  assert.equal(env.pending(), 0)
  signal(env, 'done')
  assert.equal(env.doc.getElementById('dbn-root'), null)
})
