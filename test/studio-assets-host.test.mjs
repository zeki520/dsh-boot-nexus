import test from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createIsolatedHost } from '../scripts/verify-host-550c.mjs'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
const base = '/dsh-boot-nexus'
const post = (host, name, bytes = PNG) => host.request(base + '/assets/import?pool=clips&name=' + encodeURIComponent(name), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes })

test('actual Host imports media without saving config and rescan never reassigns a disabled legacy ID', { timeout: 90000 }, async (t) => {
  const host = await createIsolatedHost(); t.after(() => host.close())
  const config = await host.json(base + '/config')
  const inventoryResponse = await host.request(base + '/assets')
  assert.equal(inventoryResponse.status, 200, 'Studio inventory route must be real')
  const before = await inventoryResponse.json()
  const existing = before.clips.find((item) => item.status === 'available')
  assert.ok(existing)
  const savedResponse = await host.request(base + '/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config: { ...config.config, media: { ...config.config.media, disabledClips: [existing.id] } }, expectedDigest: config.digest }) })
  assert.equal(savedResponse.status, 200)
  const saved = await host.json(base + '/config')
  const originalBytes = await fs.readFile(saved.paths.config)
  const importedResponse = await post(host, '000-new-image.png')
  assert.equal(importedResponse.status, 201)
  const imported = await importedResponse.json()
  assert.equal(imported.asset.status, 'available')
  assert.ok(imported.asset.url.startsWith(base + '/media/'))
  const content = await host.request(imported.asset.url)
  assert.equal(content.status, 200)
  assert.deepEqual(Buffer.from(await content.arrayBuffer()), PNG)
  const rescan = await host.request(base + '/assets/rescan', { method: 'POST' })
  assert.equal(rescan.status, 200)
  const after = await rescan.json()
  assert.equal(after.clips.find((item) => item.name === existing.name).id, existing.id)
  assert.equal(JSON.stringify(after).includes(saved.paths.media), false)
  const unchanged = await host.json(base + '/config')
  assert.equal(unchanged.digest, saved.digest)
  assert.deepEqual(unchanged.config.media.disabledClips, [existing.id])
  assert.deepEqual(await fs.readFile(saved.paths.config), originalBytes)
  assert.equal(unchanged.capabilities.mediaImport, true)
  const duplicateResponse = await post(host, 'copy.png')
  assert.equal(duplicateResponse.status, 200)
  assert.equal((await duplicateResponse.json()).asset.id, imported.asset.id)
})

test('actual Host applies its trust fence and structured filename/type validation to media operations', { timeout: 90000 }, async (t) => {
  const host = await createIsolatedHost(); t.after(() => host.close())
  const denied = await host.request(base + '/assets', { authenticated: false })
  assert.ok([401, 403].includes(denied.status), 'inventory must not be public')
  const traversal = await post(host, '../escape.png')
  assert.equal(traversal.status, 422)
  assert.equal((await traversal.json()).code, 'MEDIA_NAME_INVALID')
  const mismatch = await post(host, 'bad.png', Buffer.from('not an image'))
  assert.equal(mismatch.status, 415)
  assert.equal((await mismatch.json()).code, 'MEDIA_TYPE_MISMATCH')
  const forbidden = await host.request(base + '/assets/import?pool=clips&name=no.png', { authenticated: false, method: 'POST', body: PNG })
  assert.ok([401, 403].includes(forbidden.status))
})

test('actual Host will not follow a pool directory replaced by a junction after the inventory was built', { timeout: 90000 }, async (t) => {
  const host = await createIsolatedHost(); t.after(() => host.close())
  const config = await host.json(base + '/config')
  const upload = await post(host, 'same-name.png')
  assert.equal(upload.status, 201)
  const { asset } = await upload.json()
  const outside = await fs.mkdtemp(join(tmpdir(), 'nexus-route-outside-'))
  const renamed = config.paths.clips + '.original'
  await fs.writeFile(join(outside, 'same-name.png'), Buffer.from('OUTSIDE_CONTENT'))
  await fs.rename(config.paths.clips, renamed)
  let linked = false
  try {
    try { await fs.symlink(outside, config.paths.clips, 'junction'); linked = true }
    catch (error) { if (['EPERM', 'EACCES'].includes(error.code)) { t.skip('directory symlink/junction privilege not available'); return } throw error }
    const response = await host.request(asset.url)
    assert.ok([403, 404, 423].includes(response.status), 'an old media URL must not cross the moved directory')
    assert.equal((await response.text()).includes('OUTSIDE_CONTENT'), false)
  } finally {
    if (linked) await fs.unlink(config.paths.clips)
    await fs.rename(renamed, config.paths.clips)
    await fs.rm(outside, { recursive: true, force: true })
  }
})
