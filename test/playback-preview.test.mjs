import test from 'node:test'
import assert from 'node:assert/strict'
import { createFakeDom, loadRuntime, makePlan } from './helpers/fake-dom.mjs'

function boot(overrides = {}) {
  const env = createFakeDom()
  env.win.AbortController = AbortController
  env.win.__DBN_PLAN__ = makePlan(overrides)
  loadRuntime(env, { source: true })
  return { ...env, api: env.win.__BOOT_NEXUS__, saved: env.win.__DBN_PLAN__ }
}
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }



test('pagehide cancels a pending global preview with no owner and late results stay inert', async () => {
  const env = boot({ enabled: false }); const events = trackEnds(env)
  let resolveResponse
  env.win.fetch = () => new Promise(resolve => { resolveResponse = resolve })
  const pending = env.win.__DBN_PREVIEW__()
  env.win.dispatch('pagehide', { persisted: true })
  resolveResponse({ ok: true, json: async () => makePlan() })
  const result = await pending
  assert.equal(result.started, false)
  assert.match(result.reason, /pagehide|disposed/)
  await flush()
  assert.equal(env.win.__BOOT_NEXUS__, undefined)
  assert.equal(events.length, 1)
  assert.equal(env.pending(), 0)
  assert.equal([...env.win._listeners.values()].reduce((n, x) => n + x.length, 0), 0)
})

test('hiding an active preview ends once and restores the saved owner without replay on restore', async () => {
  const env = boot(); const events = trackEnds(env)
  await env.api.preview({ plan: makePlan() }); env.advance(16)
  const active = env.win.__BOOT_NEXUS__
  env.doc.hidden = true; env.doc.visibilityState = 'hidden'; env.doc.dispatch('visibilitychange')
  assert.equal(events.length, 1)
  assert.equal(active.state, 'disposed')
  assert.equal(env.win.__BOOT_NEXUS__.plan, env.saved)
  assert.equal(env.win.__BOOT_NEXUS__.state, 'revealed')
  env.doc.hidden = false; env.doc.visibilityState = 'visible'; env.doc.dispatch('visibilitychange')
  assert.equal(env.win.__BOOT_NEXUS__.state, 'revealed')
  env.win.__BOOT_NEXUS__.dispose()
  assert.equal(env.pending(), 0)
})

test('a preview response arriving while hidden preserves the saved owner and reports no start', async () => {
  const env = boot(); const savedOwner = env.api; const events = trackEnds(env)
  let resolveResponse
  env.win.fetch = () => new Promise(resolve => { resolveResponse = resolve })
  const pending = env.win.__DBN_PREVIEW__()
  env.doc.hidden = true; env.doc.visibilityState = 'hidden'
  resolveResponse({ ok: true, json: async () => makePlan() })
  const result = await pending
  assert.equal(result.started, false)
  assert.equal(result.reason, 'page-hidden')
  assert.equal(env.win.__BOOT_NEXUS__, savedOwner)
  assert.equal(events.length, 1)
  assert.equal([...env.doc.documentElement._listeners.get('visibilitychange')].length, 1)
  savedOwner.dispose(); assert.equal(env.pending(), 0)
})

function trackEnds(env) {
  const events = []
  env.win.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init.detail } }
  env.win.dispatchEvent = event => { if (event.type === 'dbn:preview-end') events.push(event) }
  return events
}

test('preview end is emitted exactly once after saved services return and superseded owners stay silent', async () => {
  const env = boot(); const events = trackEnds(env)
  await env.api.preview({ plan: makePlan() }); env.advance(16)
  const first = env.win.__BOOT_NEXUS__
  await first.preview({ plan: makePlan({ selected: 'next' }) }); env.advance(16)
  assert.equal(events.length, 0, 'switching previews must not steal focus from the latest owner')
  const active = env.win.__BOOT_NEXUS__
  active.skip(); active.skip(); active.dispose()
  assert.equal(events.length, 1)
  assert.equal(typeof events[0].detail.reason, 'string')
  assert.equal(env.win.__BOOT_NEXUS__.plan, env.saved)
  env.win.__BOOT_NEXUS__.dispose()
  assert.equal(events.length, 1); assert.equal(env.pending(), 0)
})

test('preview HTTP failure and pending cancellation have observable single end events', async () => {
  const env = boot(); const events = trackEnds(env)
  env.win.fetch = async () => ({ ok: false, status: 400 })
  assert.equal((await env.api.preview({ config: {} })).started, false)
  assert.equal(events.length, 1); assert.match(events[0].detail.reason, /400/)
  env.win.fetch = () => new Promise(() => {})
  const pending = env.api.preview()
  env.api.dispose()
  assert.equal((await pending).started, false)
  assert.equal(events.length, 2); assert.match(events[1].detail.reason, /disposed/)
})


test('ephemeral 550C init carries the private draft in a same-origin message after frame load', async () => {
  const env = boot()
  env.win.location.origin = 'http://fixture.test'
  const engine = { base: '/nexus/550c/token', url: '/nexus/550c/token/frame', nonce: 'nonce', timeoutMs: 180000 }
  const plan = makePlan({ engine550c: engine, choice: '550c', acts: [{ kind: '550c', engine }] })
  await env.api.preview({ plan, engine: '550c', preview: 'ueg', engineSettings: { mode: 'off', login: 'ueg', user: 'PRIVATE' } })
  env.advance(16)
  const frame = env.doc.getElementById('dbn-stage').firstChild
  assert.match(frame.src, /ephemeral=1/)
  assert.ok(!frame.src.includes('PRIVATE'))
  const messages = []
  frame.contentWindow = { postMessage: (data, target) => messages.push({ data, target }) }
  frame.dispatch('load')
  assert.equal(messages.length, 1)
  assert.equal(messages[0].target, env.win.location.origin)
  assert.equal(messages[0].data.type, 'init'); assert.equal(messages[0].data.nonce, 'nonce')
  assert.equal(messages[0].data.detail.ephemeral, true); assert.equal(messages[0].data.detail.engineSettings.user, 'PRIVATE')
  env.win.__BOOT_NEXUS__.dispose()
  frame.dispatch('load'); assert.equal(messages.length, 1)
  assert.equal(env.pending(), 0)
})


test('Q-PREVIEW-01: preview returns a Promise and latest request wins even when old fetch ignores abort', async () => {
  const env = boot()
  const pending = []
  env.win.fetch = (url, options) => new Promise(resolve => pending.push({ url, options, resolve }))
  const first = env.api.preview()
  const second = env.api.preview()
  assert.equal(typeof first?.then, 'function')
  assert.equal(typeof second?.then, 'function')
  assert.equal(pending[0].options.signal.aborted, true)
  pending[0].resolve({ ok: true, json: async () => makePlan({ selected: 'older' }) })
  await flush()
  pending[1].resolve({ ok: true, json: async () => makePlan({ selected: 'latest' }) })
  assert.equal((await first).started, false)
  assert.equal((await second).started, true)
  assert.equal(env.win.__BOOT_NEXUS__.plan.selected, 'latest')
  assert.equal(env.doc.documentElement.children.filter(node => node.id === 'dbn-root').length, 1)
  env.win.__BOOT_NEXUS__.dispose()
  assert.equal(env.pending(), 0)
})

test('preview draft POST omits engineSettings and restores saved resident services without marker writes', async () => {
  const env = boot({ boot: { mode: 'session' }, saver: { enabled: true, idleMs: 30000 } })
  const writes = []
  for (const storage of [env.win.localStorage, env.win.sessionStorage]) {
    const original = storage.setItem
    storage.setItem = (key, value) => { writes.push([key, value]); original.call(storage, key, value) }
  }
  const draft = { enabled: false, boot: { choice: 'clip' }, saver: { enabled: false } }
  const draftPlan = makePlan({ ...env.saved, saver: { enabled: false }, selected: 'draft' })
  let request
  env.win.fetch = async (url, options) => { request = { url, options }; return { ok: true, json: async () => ({ ok: true, plan: draftPlan }) } }
  const result = await env.api.preview({ config: draft, engine: 'clip', engineSettings: { userName: 'PRIVATE' }, ephemeral: true })
  assert.equal(result?.started, true)
  assert.equal(request.url, '/dsh-boot-nexus/preview')
  assert.equal(request.options.method, 'POST')
  assert.deepEqual(JSON.parse(request.options.body), { config: draft, engine: 'clip' })
  env.advance(16)
  env.doc.getElementById('dbn-stage').firstChild.dispatch('ended')
  const restored = env.win.__BOOT_NEXUS__
  assert.equal(restored.plan, env.saved)
  assert.equal(restored.state, 'revealed')
  assert.equal(restored.plan.saver.enabled, true)
  assert.deepEqual(writes, [])
  env.advance(30000)
  assert.equal(restored.state, 'saver')
  restored.dispose()
  assert.equal(env.pending(), 0)
})

test('dispose cancels a pending preview Promise and ignores a response arriving after teardown', async () => {
  const env = boot()
  let finish, request
  env.win.fetch = (url, options) => new Promise(resolve => { finish = resolve; request = options })
  const result = env.api.preview()
  env.api.dispose()
  assert.equal(request.signal?.aborted, true)
  finish({ ok: true, json: async () => env.saved })
  await flush()
  assert.equal((await result)?.started, false)
  assert.equal(env.win.__BOOT_NEXUS__, undefined)
  assert.equal(env.doc.getElementById('dbn-root'), null)
  assert.equal(env.pending(), 0)
})

test('global preview works while saved enabled is false and returns to the disabled state', async () => {
  const env = boot({ enabled: false })
  assert.equal(env.api, undefined)
  assert.equal(typeof env.win.__DBN_PREVIEW__, 'function')
  const result = await env.win.__DBN_PREVIEW__({ plan: makePlan({ enabled: false }), ephemeral: true })
  assert.equal(result.started, true)
  env.advance(16)
  env.doc.getElementById('dbn-stage').firstChild.dispatch('ended')
  assert.equal(env.win.__BOOT_NEXUS__, undefined)
  assert.equal(env.saved.enabled, false)
  assert.equal(env.pending(), 0)
})

test('preview plan errors preserve the existing owner and report failure', async () => {
  const env = boot()
  env.win.fetch = async () => ({ ok: false, status: 400 })
  const result = await env.api.preview({ config: { boot: { mode: 'bad' } } })
  assert.equal(result?.started, false)
  assert.match(result.reason, /400/)
  assert.equal(env.win.__BOOT_NEXUS__, env.api)
  env.api.dispose()
})
