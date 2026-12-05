import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createIsolatedHost } from '../scripts/verify-host-550c.mjs'

test('actual Host preview uses an unsaved draft and never changes saved JSON, digest or live plan', { timeout: 90000 }, async (t) => {
  const host = await createIsolatedHost()
  t.after(() => host.close())
  const before = await host.json('/dsh-boot-nexus/config')
  const bytes = await readFile(before.paths.config)
  const draft = { ...before.config, enabled: false, boot: { ...before.config.boot, choice: 'clip', holdMs: 4321 } }
  const res = await host.request('/dsh-boot-nexus/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config: draft, engine: 'clip' }) })
  assert.equal(res.status, 200)
  const preview = await res.json()
  assert.equal(preview.ok, true)
  assert.equal(preview.plan.choice, 'clip')
  assert.equal(preview.plan.boot.holdMs, 4321)
  assert.equal(preview.plan.ephemeral, true)
  const after = await host.json('/dsh-boot-nexus/config')
  assert.equal(after.digest, before.digest)
  assert.deepEqual(after.config, before.config)
  assert.deepEqual(await readFile(before.paths.config), bytes)
  assert.equal(after.schema.version, 2)
  assert.equal(after.schema.fields['boot.fadeMs'].default, 900)
  assert.equal(after.defaults.boot.fadeMs, 900)
  assert.equal(after.capabilities.draftPreview, true)
})

test('actual Host rejects stale saves with 409 and exposes validation paths with 422', { timeout: 90000 }, async (t) => {
  const host = await createIsolatedHost()
  t.after(() => host.close())
  const before = await host.json('/dsh-boot-nexus/config')
  const post = (body) => host.request('/dsh-boot-nexus/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  assert.equal((await post({ config: { ...before.config, enabled: false }, expectedDigest: before.digest })).status, 200)
  const stale = await post({ config: { ...before.config, boot: { ...before.config.boot, holdMs: 7777 } }, expectedDigest: before.digest })
  assert.equal(stale.status, 409)
  assert.equal((await stale.json()).code, 'CONFIG_CONFLICT')
  const invalid = await post({ config: { ...before.config, boot: { fadeMs: -1 } } })
  assert.equal(invalid.status, 422)
  const error = await invalid.json()
  assert.equal(error.code, 'CONFIG_INVALID')
  assert.ok(error.issues.some((i) => i.path === 'boot.fadeMs'))
  assert.equal((await host.json('/dsh-boot-nexus/config')).config.enabled, false)
})

test('Suite preview frame receives the draft while the saved Suite plan stays unchanged', { timeout: 90000 }, async (t) => {
  const host = await createIsolatedHost()
  t.after(() => host.close())
  const before = await host.json('/dsh-boot-nexus/config')
  const config = { ...before.config, boot: { ...before.config.boot, choice: 'suite' }, extensions: { ...before.config.extensions, suite: { ...before.config.extensions.suite, identity: 'STUDIO_DRAFT_ONLY' } } }
  const res = await host.request('/dsh-boot-nexus/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config, engine: 'suite' }) })
  assert.equal(res.status, 200)
  const result = await res.json()
  assert.equal(result.plan.choice, 'suite')
  const frame = await host.request(result.plan.acts[0].suite.url)
  assert.equal(frame.status, 200)
  assert.ok((await frame.text()).includes('STUDIO_DRAFT_ONLY'))
  const after = await host.json('/dsh-boot-nexus/config')
  assert.equal(after.digest, before.digest)
  assert.notEqual(after.suiteConfig.identity, 'STUDIO_DRAFT_ONLY')
})

test('actual Host validates every explicit falsy config envelope instead of previewing defaults', { timeout: 90000 }, async (t) => {
  const host = await createIsolatedHost()
  t.after(() => host.close())
  const before = await host.json('/dsh-boot-nexus/config')
  for (const config of [null, false, 0, '']) await t.test('config=' + JSON.stringify(config), async () => {
    const response = await host.request('/dsh-boot-nexus/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config }) })
    assert.equal(response.status, 422)
    assert.equal((await response.json()).code, 'CONFIG_INVALID')
  })
  const after = await host.json('/dsh-boot-nexus/config')
  assert.deepEqual(after.config, before.config)
  assert.equal(after.digest, before.digest)
})

test('ephemeral Suite fallback does not append persistent diagnostics', { timeout: 90000 }, async (t) => {
  const host = await createIsolatedHost()
  t.after(() => host.close())
  const before = await host.json('/dsh-boot-nexus/config')
  const diagPath = join(host.home, 'dsh-boot-nexus-diag.log')
  const diagnostics = await readFile(diagPath)
  const config = {
    ...before.config,
    boot: { ...before.config.boot, choice: 'suite', suiteAct1: 'missing-preview-template' },
  }
  const response = await host.request('/dsh-boot-nexus/preview', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config, engine: 'suite' }),
  })
  assert.equal(response.status, 200)
  const preview = await response.json()
  assert.equal(preview.plan.ephemeral, true)
  assert.equal(preview.plan.choice, 'clip')
  assert.match(preview.plan.choiceFallback, /act1-not-found/)
  assert.deepEqual(await readFile(diagPath), diagnostics)
  const after = await host.json('/dsh-boot-nexus/config')
  assert.equal(after.digest, before.digest)
})

