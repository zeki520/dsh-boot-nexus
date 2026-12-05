import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize } from '../src/host/config.js'
import { createFakeDom, loadRuntime, makePlan } from './helpers/fake-dom.mjs'

function boot(overrides = {}, setup = () => {}) {
  const env = createFakeDom()
  setup(env)
  const internals = loadRuntime(env, { source: true })
  const saver = normalize({ saver: { enabled: true, idleMs: 30000 } }).saver
  const plan = makePlan({ saver, ...overrides })
  const api = internals.dbnBootMain(env.win, env.doc, { plan })
  return { ...env, internals, plan, api }
}

function reveal(env) {
  env.advance(16)
  env.doc.getElementById('dbn-stage').firstChild.dispatch('ended')
  env.api.clientReady()
  assert.equal(env.api.state, 'revealed')
}



test('hiding a playing boot releases media and resumes only saved resident services when visible', () => {
  const env = boot({ boot: { mode: 'session', fadeMs: 900 } })
  env.advance(16)
  const video = env.doc.getElementById('dbn-stage').firstChild
  assert.equal(video.paused, false)
  env.doc.hidden = true; env.doc.visibilityState = 'hidden'
  env.doc.dispatch('visibilitychange')
  assertReleased(env)
  assert.equal(video.paused, true)
  assert.equal(video.getAttribute('src'), null)
  assert.equal(env.win.sessionStorage.length, 0, 'unseen/aborted boot does not consume frequency')
  env.advance(180000)
  assertReleased(env)
  env.doc.hidden = false; env.doc.visibilityState = 'visible'
  env.doc.dispatch('visibilitychange')
  env.advance(29999)
  assertReleased(env)
  env.advance(1)
  assert.equal(env.api.state, 'saver')
  env.doc.hidden = true; env.doc.dispatch('visibilitychange')
  assertReleased(env)
  env.api.dispose(); assert.equal(env.pending(), 0)
})

test('an initially hidden page creates no boot surface and no background polling timer', () => {
  const env = boot({ saver: { enabled: false } }, ({ doc }) => { doc.hidden = true; doc.visibilityState = 'hidden' })
  assert.equal(env.api.state, 'revealed')
  assert.equal(env.doc.getElementById('dbn-root'), null)
  assert.equal(env.pending(), 0)
  env.doc.hidden = false; env.doc.visibilityState = 'visible'; env.doc.dispatch('visibilitychange')
  assert.equal(env.api.state, 'revealed')
  assert.equal(env.pending(), 0)
  env.api.dispose()
})

test('pagehide disposes all owner resources and repeated pagehide/dispose leaves no listeners', () => {
  const env = boot()
  env.advance(16)
  const video = env.doc.getElementById('dbn-stage').firstChild
  env.win.dispatch('pagehide', { persisted: false })
  assert.equal(env.api.state, 'disposed', 'pagehide itself must terminate before explicit dispose')
  env.win.dispatch('pagehide', { persisted: false })
  env.api.dispose()
  assert.equal(env.api.state, 'disposed')
  assert.equal(env.win.__BOOT_NEXUS__, undefined)
  assert.equal(env.doc.getElementById('dbn-root'), null)
  assert.equal(video.paused, true)
  assert.equal(video.getAttribute('src'), null)
  assert.equal(env.pending(), 0)
  assert.equal([...env.win._listeners.values()].reduce((n, x) => n + x.length, 0), 0)
  assert.equal([...env.doc.documentElement._listeners.values()].reduce((n, x) => n + x.length, 0), 0)
})

test('revealed boot without a saver stops all boot polling after handoff', () => {
  const env = boot({ saver: { enabled: false } })
  reveal(env)
  assert.equal(env.pending(), 0)
  env.api.dispose()
})

function assertReleased(env) {
  assert.equal(env.api.state, 'revealed')
  assert.equal(env.api.phase, 'off')
  assert.equal(env.doc.documentElement.classList.contains('dbn-lock'), false)
  const saver = env.doc.getElementById('dbn-saver')
  if (saver) {
    assert.equal(saver.children.length, 0)
    assert.equal(saver.style.display, 'none')
  }
}

test('Q-STATE-01: activity postpones saver until thirty seconds after the last input', () => {
  const env = boot()
  reveal(env)
  env.advance(29900)
  env.doc.dispatch('pointermove')
  env.advance(200)
  assert.equal(env.api.state, 'revealed')
  env.advance(29799)
  assert.equal(env.api.state, 'revealed')
  env.advance(1)
  assert.equal(env.api.state, 'saver')
  env.api.dispose()
  assert.equal(env.pending(), 0)
})

for (const disabled of [false, true]) {
  test(`Q-STATE-02: ${disabled ? 'all-disabled' : 'empty'} saver pool leaves no layer or lock`, () => {
    const env = boot({ media: disabled ? { disabledSavers: ['saver-1'] } : { savers: [] } })
    reveal(env)
    env.advance(30000)
    assertReleased(env)
    env.doc.dispatch('pointermove')
    assertReleased(env)
    env.api.dispose()
    assert.equal(env.pending(), 0)
  })
}

test('Q-STATE-02: saver decode error releases its video, mask and scroll lock', () => {
  const env = boot()
  reveal(env)
  env.advance(30000)
  const video = env.doc.getElementById('dbn-saver').firstChild
  assert.equal(video.tagName, 'VIDEO')
  video.dispatch('error')
  assertReleased(env)
  assert.equal(video.parentNode, null)
  assert.equal(video.getAttribute('src'), null)
  assert.equal(video._listeners.get('error').length, 0)
  env.api.dispose()
  assert.equal(env.pending(), 0)
})

for (const mode of ['session', 'daily']) {
  test(`Q-STATE-03: ${mode} gate suppresses only boot, retaining the saver owner`, () => {
    const env = boot({ boot: { mode } }, ({ win }) => {
      if (mode === 'session') win.sessionStorage.setItem('dbn:played:test-session', '1')
      else win.localStorage.setItem('dbn:lastDay', '1970-01-01')
    })
    assert.equal(env.api.state, 'revealed')
    assert.equal(env.win.__BOOT_NEXUS__, env.api)
    assert.equal(env.doc.getElementById('dbn-stage'), null, 'frequency skip creates no boot surface')
    env.advance(30000)
    assert.equal(env.api.state, 'saver')
    env.doc.dispatch('keydown', { key: 'a' })
    assertReleased(env)
    env.api.dispose()
    env.api.dispose()
    assert.equal(env.pending(), 0)
    assert.equal(env.win.__BOOT_NEXUS__, undefined)
  })
}
