import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { buildSuiteShell } from '../src/host/suite-shell.js'
import { createFakeDom, loadRuntime, makePlan } from './helpers/fake-dom.mjs'
import { createIsolatedHost } from '../scripts/verify-host-550c.mjs'

// Reverting the shell to forced false/true silently defeats saved controls.
test('Suite frame receives saved interaction and skip preferences', () => {
  const html = buildSuiteShell({ base: '/suite/fixture', nonce: 'fixture', config: { requireInteraction: true, allowSkip: false } })
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  const window = { addEventListener() {} }
  runInNewContext(script, { window, document: { readyState: 'complete' }, parent: { postMessage() {} } })
  assert.equal(window.__DSH_STARTUP__.requireInteraction, true)
  assert.equal(window.__DSH_STARTUP__.allowSkip, false)
  assert.equal(window.__DSH_STARTUP__.enabled, true)
  assert.equal(window.__DSH_STARTUP__.mode, 'always')
})

// UTC midnight is eight hours late for the local date promised in the card.
test('daily playback changes at Asia/Shanghai midnight instead of 08:00', () => {
  const previousTz = process.env.TZ
  process.env.TZ = 'Asia/Shanghai'
  try {
    const env = createFakeDom()
    let wallTime = Date.parse('2026-12-06T23:59:00+08:00')
    env.Date = class extends Date { static now() { return wallTime + env.now() } }
    const internals = loadRuntime(env, { source: true })
    const plan = makePlan({ boot: { mode: 'daily' } })
    const first = internals.dbnBootMain(env.win, env.doc, { plan })
    env.advance(16); first.clientReady()
    env.doc.getElementById('dbn-stage').firstChild.dispatch('ended')
    assert.equal(first.state, 'revealed')
    assert.equal(env.win.localStorage.getItem('dbn:lastDay'), '2026-12-06')
    first.dispose()
    wallTime = Date.parse('2026-12-07T00:01:00+08:00')
    const next = internals.dbnBootMain(env.win, env.doc, { plan })
    assert.equal(next.state, 'arming', 'new local day plays again')
    next.dispose()
    wallTime = Date.parse('2026-12-07T08:01:00+08:00')
    env.win.localStorage.setItem('dbn:lastDay', '2026-12-07')
    const sameDay = internals.dbnBootMain(env.win, env.doc, { plan })
    assert.equal(sameDay.state, 'revealed', 'UTC midnight cannot trigger a second local-day play')
    sameDay.dispose()
  } finally { if (previousTz === undefined) delete process.env.TZ; else process.env.TZ = previousTz }
})

// Reapply must mint a fresh session and revoke old token route families.
test('Host reapply rotates playback session and all token route families', { timeout: 90000 }, async t => {
  const host = await createIsolatedHost()
  t.after(() => host.close())
  const before = await host.json('/dsh-boot-nexus/plan.json')
  const config = (await host.json('/dsh-boot-nexus/config')).config
  const previewSuite = async () => (await host.json('/dsh-boot-nexus/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config, engine: 'suite' }) })).plan.acts[0].suite
  const status = async (url, expected, label) => {
    const response = await host.request(url, { method: 'HEAD' })
    assert.equal(response.status, expected, label)
    await response.arrayBuffer()
  }
  const beforeSuite = await previewSuite()
  const beforeMedia = (await host.json('/dsh-boot-nexus/assets')).clips.find(item => item.status === 'available').url
  await status(beforeSuite.url, 200, 'current Suite frame is available')
  await status(beforeMedia, 200, 'current media token is available')
  await host.disposeNexus()
  await host.reapplyNexus()
  const after = await host.json('/dsh-boot-nexus/plan.json')
  assert.notEqual(after.sessionId, before.sessionId)
  assert.notEqual(after.mediaToken, before.mediaToken)
  assert.notEqual(after.engine550c.url, before.engine550c.url)
  assert.notEqual(after.engine550c.nonce, before.engine550c.nonce)
  const afterSuite = await previewSuite()
  const afterMedia = (await host.json('/dsh-boot-nexus/assets')).clips.find(item => item.status === 'available').url
  assert.notEqual(afterSuite.nonce, beforeSuite.nonce)
  assert.notEqual(afterSuite.url, beforeSuite.url)
  await status(beforeSuite.url, 404, 'old Suite route was revoked')
  await status(beforeMedia, 403, 'old media token was revoked')
  await status(afterSuite.url, 200, 'new Suite frame is available')
  await status(afterMedia, 200, 'new media token is available')
  await status(after.engine550c.url, 200, 'new 550C frame is available')
  const stale = await host.request(before.engine550c.url)
  assert.equal(stale.status, 404)
  await stale.arrayBuffer()
})

for (const mode of ['session', 'daily']) for (const failure of ['timeout', 'frame-error']) {
  test('Suite ' + failure + ' in ' + mode + ' mode releases resources without recording successful playback', () => {
    const env = createFakeDom()
    const internals = loadRuntime(env, { source: true })
    const suite = { url: '/suite/test/frame', nonce: 'failure-fixture', durationMs: 30000 }
    const plan = makePlan({ boot: { mode, maxMs: 180000 }, acts: [{ kind: 'suite', suite }] })
    const api = internals.dbnBootMain(env.win, env.doc, { plan })
    env.advance(16); api.clientReady()
    const frame = env.doc.getElementById('dbn-stage').firstChild
    assert.equal(frame.tagName, 'IFRAME')
    assert.equal(api.state, 'playing')
    if (failure === 'timeout') env.advance(120000)
    else frame.dispatch('error')
    assert.equal(api.state, 'revealed', 'a failed Suite hands off immediately')
    assert.equal(api.failed, true, 'failure remains visible to the frequency gate')
    assert.equal(api.error, failure === 'timeout' ? 'suite frame timeout' : 'suite frame failed to load')
    assert.equal(env.win.sessionStorage.getItem('dbn:played:test-session'), null)
    assert.equal(env.win.localStorage.getItem('dbn:lastDay'), null)
    assert.equal(frame.parentNode, null)
    assert.equal(frame.src, 'about:blank')
    assert.equal((env.win._listeners.get('message') || []).length, 0)
    api.dispose()
    assert.equal(env.pending(), 0, 'failed playback leaves no owned timers')
    const retry = internals.dbnBootMain(env.win, env.doc, { plan })
    assert.equal(retry.state, 'arming', 'the same session/day can retry')
    retry.dispose()
    assert.equal(env.pending(), 0)
  })
}

