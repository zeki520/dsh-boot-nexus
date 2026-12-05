import test from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import * as assets from '../src/host/assets.js'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
const MARKER = '.nexus-assets.json'
const chunks = async function* (bytes) { yield bytes.subarray(0, 9); yield bytes.subarray(9) }

async function prepare(t) {
  const root = await fs.mkdtemp(join(tmpdir(), 'nexus-assets-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  await fs.mkdir(join(root, 'clips'))
  await fs.mkdir(join(root, 'savers'))
  return {
    root,
    create: async (options = {}) => {
      assert.equal(typeof assets.createAssetRepository, 'function', 'production asset repository must own imports and stable identity')
      return assets.createAssetRepository({ root, ...options })
    },
  }
}

test('rescan preserves 0.8.2 IDs when an earlier name appears, a file disappears, and the repository restarts', async (t) => {
  const { root, create } = await prepare(t)
  await fs.writeFile(join(root, 'clips', 'b.png'), PNG)
  await fs.writeFile(join(root, 'clips', 'c.png'), PNG)
  const repo = await create()
  assert.deepEqual(repo.list().clips.map(({ id, name }) => ({ id, name })), [{ id: 'clip-1', name: 'b.png' }, { id: 'clip-2', name: 'c.png' }])
  await fs.writeFile(join(root, 'clips', 'aaa.png'), PNG)
  await fs.unlink(join(root, 'clips', 'b.png'))
  await repo.rescan()
  assert.equal(repo.list().clips.find((x) => x.name === 'c.png').id, 'clip-2')
  assert.equal(repo.list().clips.find((x) => x.name === 'b.png').status, 'missing')
  assert.equal(repo.plan.clips.some((x) => x.id === 'clip-1'), false)
  const restarted = await create()
  assert.equal(restarted.list().clips.find((x) => x.name === 'c.png').id, 'clip-2')
  assert.equal(restarted.list().clips.find((x) => x.name === 'aaa.png').id, repo.list().clips.find((x) => x.name === 'aaa.png').id)
  assert.equal(JSON.stringify(restarted.list()).includes(root), false, 'public inventory must not disclose absolute paths')
})

test('streamed import detects identical bytes and preserves an existing file on a name collision', async (t) => {
  const { root, create } = await prepare(t)
  const repo = await create()
  const first = await repo.import({ pool: 'clips', name: 'same.png', source: chunks(PNG) })
  assert.equal(first.duplicate, false)
  const duplicate = await repo.import({ pool: 'clips', name: 'copy.png', source: chunks(PNG) })
  assert.equal(duplicate.duplicate, true)
  assert.equal(duplicate.asset.id, first.asset.id)
  const different = Buffer.concat([PNG, Buffer.from([1])])
  const second = await repo.import({ pool: 'clips', name: 'same.png', source: chunks(different) })
  assert.equal(second.duplicate, false)
  assert.notEqual(second.asset.name, 'same.png')
  assert.notEqual(second.asset.id, first.asset.id)
  assert.deepEqual(await fs.readFile(join(root, 'clips', 'same.png')), PNG)
  assert.deepEqual(await fs.readFile(join(root, 'clips', second.asset.name)), different)
  assert.equal((await fs.readdir(join(root, 'clips'))).some((n) => n.startsWith('.incoming-')), false)
})

test('import rejects traversal, Windows device and alternate-stream names, SVG and mismatched file signatures without publishing files', async (t) => {
  const { root, create } = await prepare(t)
  const repo = await create()
  for (const name of ['../escape.png', 'nested/x.png', 'nested\\x.png', 'CON.png', 'a.png:payload', 'a.png.']) {
    await assert.rejects(repo.import({ pool: 'clips', name, source: chunks(PNG) }), { code: 'MEDIA_NAME_INVALID' }, name)
  }
  await assert.rejects(repo.import({ pool: 'clips', name: 'x.svg', source: chunks(Buffer.from('<svg onload="alert(1)"/>')) }), { code: 'MEDIA_TYPE_UNSUPPORTED' })
  await assert.rejects(repo.import({ pool: 'clips', name: 'x.png', source: chunks(Buffer.from('not a PNG')) }), { code: 'MEDIA_TYPE_MISMATCH' })
  assert.deepEqual(await fs.readdir(join(root, 'clips')), [])
  assert.equal(repo.list().totals.files, 0)
})

test('file and total byte quotas fail closed, including two simultaneous streamed imports', async (t) => {
  const { root, create } = await prepare(t)
  const small = await create({ limits: { fileBytes: PNG.length - 1 } })
  await assert.rejects(small.import({ pool: 'savers', name: 'large.png', source: chunks(PNG) }), { code: 'MEDIA_FILE_LIMIT' })
  assert.deepEqual(await fs.readdir(join(root, 'savers')), [])
  const bounded = await create({ limits: { fileBytes: 1000, totalBytes: PNG.length * 2 } })
  const results = await Promise.allSettled([
    bounded.import({ pool: 'clips', name: 'one.png', source: chunks(PNG) }),
    bounded.import({ pool: 'clips', name: 'two.png', source: chunks(Buffer.concat([PNG, Buffer.from([2])])) }),
  ])
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1)
  assert.equal(results.find((x) => x.status === 'rejected').reason.code, 'MEDIA_TOTAL_LIMIT')
  assert.equal(bounded.list().totals.files, 1)
  assert.ok(bounded.list().totals.bytes <= PNG.length * 2)
})

test('interrupted streams and denied writes leave no published or temporary import and keep the library usable', async (t) => {
  const { root, create } = await prepare(t)
  const repo = await create()
  const interrupted = async function* () { yield PNG.subarray(0, 12); throw new Error('source aborted') }
  await assert.rejects(repo.import({ pool: 'clips', name: 'aborted.png', source: interrupted() }), /source aborted/)
  assert.deepEqual(await fs.readdir(join(root, 'clips')), [])
  const denied = await create({ fs: { ...fs, open: async (path, ...args) => {
    if (String(path).includes('.incoming-')) throw Object.assign(new Error('permission denied'), { code: 'EACCES' })
    return fs.open(path, ...args)
  } } })
  await assert.rejects(denied.import({ pool: 'clips', name: 'denied.png', source: chunks(PNG) }), { code: 'EACCES' })
  assert.equal(denied.list().totals.files, 0)
  assert.equal((await repo.import({ pool: 'clips', name: 'ok.png', source: chunks(PNG) })).asset.status, 'available')
})

test('corrupt or unreadable identity registries block imports without replacing original registry bytes', async (t) => {
  const { root, create } = await prepare(t)
  await fs.writeFile(join(root, 'clips', 'existing.png'), PNG)
  const original = '{broken registry'
  await fs.writeFile(join(root, MARKER), original)
  const repo = await create()
  assert.ok(repo.list().warnings.length > 0)
  await assert.rejects(repo.import({ pool: 'clips', name: 'new.png', source: chunks(PNG) }), { code: 'MEDIA_REGISTRY_BLOCKED' })
  assert.equal(await fs.readFile(join(root, MARKER), 'utf8'), original)
  assert.deepEqual(await fs.readFile(join(root, 'clips', 'existing.png')), PNG)
})

test('a linked pool directory is never scanned or written outside the managed media root', async (t) => {
  const { root, create } = await prepare(t)
  const outside = await fs.mkdtemp(join(tmpdir(), 'nexus-outside-'))
  t.after(() => fs.rm(outside, { recursive: true, force: true }))
  await fs.writeFile(join(outside, 'private.png'), PNG)
  await fs.rmdir(join(root, 'clips'))
  try { await fs.symlink(outside, join(root, 'clips'), 'junction') }
  catch (error) { if (['EPERM', 'EACCES'].includes(error.code)) { t.skip('directory symlink/junction privilege not available'); return } throw error }
  const repo = await create()
  assert.equal(repo.plan.clips.length, 0)
  await assert.rejects(repo.import({ pool: 'clips', name: 'new.png', source: chunks(PNG) }), { code: 'MEDIA_PATH_BLOCKED' })
  assert.deepEqual(await fs.readdir(outside), ['private.png'])
})

test('a per-pool entry limit preserves accepted bytes and rejects additional distinct imports', async (t) => {
  const { create } = await prepare(t)
  const repo = await create({ limits: { poolFiles: 1 } })
  await repo.import({ pool: 'clips', name: 'one.png', source: chunks(PNG) })
  await assert.rejects(repo.import({ pool: 'clips', name: 'two.png', source: chunks(Buffer.concat([PNG, Buffer.from([3])])) }), { code: 'MEDIA_COUNT_LIMIT' })
  assert.equal(repo.list().clips.filter((x) => x.status === 'available').length, 1)
})

test('a stalled import times out, releases its queue and removes its temporary file', async (t) => {
  const { root, create } = await prepare(t)
  const repo = await create({ importIdleMs: 25 })
  let release
  const blocked = new Promise((resolve) => { release = resolve })
  const stalled = async function* () { yield PNG.subarray(0, 12); await blocked }
  const upload = repo.import({ pool: 'clips', name: 'stalled.png', source: stalled() })
  try {
    const outcome = await Promise.race([upload.then(() => 'accepted', (error) => error.code), new Promise((resolve) => setTimeout(() => resolve('still-pending'), 200))])
    assert.equal(outcome, 'MEDIA_IMPORT_TIMEOUT')
  } finally { release(); await upload.catch(() => {}) }
  assert.deepEqual(await fs.readdir(join(root, 'clips')), [])
  assert.equal((await repo.import({ pool: 'clips', name: 'after.png', source: chunks(PNG) })).asset.status, 'available')
})

test('a registry commit failure after publication rolls back only the new file and reports failure', async (t) => {
  const { root, create } = await prepare(t)
  await fs.writeFile(join(root, 'clips', 'existing.png'), PNG)
  let injected = false
  const repo = await create({ fs: { ...fs, link: async (from, to) => {
    if (!injected && to === join(root, MARKER) && (await fs.readdir(join(root, 'clips'))).includes('new.png')) {
      injected = true
      throw Object.assign(new Error('registry disk full'), { code: 'ENOSPC' })
    }
    return fs.link(from, to)
  } } })
  const original = await fs.readFile(join(root, MARKER))
  await assert.rejects(repo.import({ pool: 'clips', name: 'new.png', source: chunks(Buffer.concat([PNG, Buffer.from([7])])) }), { code: 'MEDIA_REGISTRY_FAILED' })
  assert.equal(injected, true, 'the real final publication fault must fire')
  assert.deepEqual(await fs.readFile(join(root, 'clips', 'existing.png')), PNG)
  assert.deepEqual(await fs.readFile(join(root, MARKER)), original)
  assert.deepEqual(await fs.readdir(join(root, 'clips')), ['existing.png'])
  assert.equal(repo.list().clips.some((x) => x.name === 'new.png' && x.status === 'available'), false)
})

test('a full historical identity registry stays readable and blocks a new publication without losing tombstones', async (t) => {
  const { root, create } = await prepare(t)
  const entries = Array.from({ length: 2000 }, (_, i) => ({ pool: 'clips', name: 'old-' + i + '.png', id: 'clip-' + i }))
  await fs.writeFile(join(root, MARKER), JSON.stringify({ version: 1, entries }))
  const repo = await create()
  await assert.rejects(repo.import({ pool: 'clips', name: 'new.png', source: chunks(PNG) }), { code: 'MEDIA_REGISTRY_LIMIT' })
  assert.equal(JSON.parse(await fs.readFile(join(root, MARKER), 'utf8')).entries.length, 2000)
  assert.deepEqual(await fs.readdir(join(root, 'clips')), [])
  const restarted = await create()
  assert.equal(restarted.list().importBlocked, false)
  assert.equal(restarted.list().clips.length, 2000)
})

test('legacy numbering skips formerly oversized entries while retaining zero-byte legacy slots', async (t) => {
  const { root, create } = await prepare(t)
  await fs.writeFile(join(root, 'clips', 'a.png'), Buffer.alloc(PNG.length + 1))
  await fs.writeFile(join(root, 'clips', 'b.png'), Buffer.alloc(0))
  await fs.writeFile(join(root, 'clips', 'c.png'), PNG)
  const repo = await create({ limits: { fileBytes: PNG.length } })
  assert.equal(repo.list().clips.find((x) => x.name === 'c.png').id, 'clip-2')
  assert.notEqual(repo.list().clips.find((x) => x.name === 'a.png').id, 'clip-1')
})

test('a hash stored in the identity registry never substitutes for hashing the current bytes', async (t) => {
  const { root, create } = await prepare(t)
  await fs.writeFile(join(root, 'clips', 'existing.png'), Buffer.alloc(PNG.length, 9))
  const st = await fs.stat(join(root, 'clips', 'existing.png'))
  const { createHash } = await import('node:crypto')
  await fs.writeFile(join(root, MARKER), JSON.stringify({ version: 1, entries: [{ pool: 'clips', name: 'existing.png', id: 'clip-1', size: st.size, modifiedAt: st.mtimeMs, sha256: createHash('sha256').update(PNG).digest('hex') }] }))
  const repo = await create()
  const result = await repo.import({ pool: 'clips', name: 'real.png', source: chunks(PNG) })
  assert.equal(result.duplicate, false)
  assert.deepEqual(await fs.readFile(join(root, 'clips', 'real.png')), PNG)
})

test('an already-hashed leaf swapped for a link never becomes a duplicate or an outside read', async (t) => {
  const { root, create } = await prepare(t)
  const file = join(root, 'clips', 'existing.png')
  await fs.writeFile(file, PNG)
  let armed = false, returned = false
  const repo = await create({ fs: { ...fs, lstat: async (path, ...options) => {
    if (armed && !returned && path === file) {
      returned = true
      await fs.unlink(file)
      try { await fs.symlink(join(root, 'outside.png'), file, 'file') }
      catch (error) { if (error.code === 'EPERM') { await fs.writeFile(file, Buffer.alloc(PNG.length, 7)); return fs.lstat(file, ...options) }; throw error }
    }
    return fs.lstat(path, ...options)
  } } })
  assert.equal((await repo.import({ pool: 'clips', name: 'first.png', source: chunks(PNG) })).duplicate, true)
  await fs.writeFile(join(root, 'outside.png'), PNG)
  armed = true
  const result = await repo.import({ pool: 'clips', name: 'second.png', source: chunks(PNG) }).catch((error) => ({ code: error.code }))
  assert.notEqual(result.duplicate, true)
  assert.equal((await fs.readFile(join(root, 'outside.png'))).equals(PNG), true)
})



test('distinct on-disk Unicode normalization variants preserve distinct legacy IDs across rescan and restart', async t => {
  const { root, create } = await prepare(t)
  const first = 'café.png', second = 'café.png'
  await fs.writeFile(join(root, 'clips', first), PNG)
  await fs.writeFile(join(root, 'clips', second), Buffer.concat([PNG, Buffer.from([8])]))
  if ((await fs.readdir(join(root, 'clips'))).length !== 2) { t.skip('filesystem aliases Unicode normalization variants'); return }
  const repo = await create()
  assert.equal(new Set(repo.list().clips.map(x => x.id)).size, 2)
  const identity = Object.fromEntries(repo.list().clips.map(x => [x.name, x.id]))
  assert.deepEqual(new Set(Object.values(identity)), new Set(['clip-1', 'clip-2']))
  await repo.rescan(); const restart = await create()
  assert.deepEqual(Object.fromEntries(restart.list().clips.map(x => [x.name, x.id])), identity)
})

test('Unicode-equivalent imported filenames report the exact new file with a unique ID', async t => {
  const { root, create } = await prepare(t)
  const first = 'café.png', second = 'café.png'
  await fs.writeFile(join(root, 'clips', first), PNG)
  const repo = await create(); const old = repo.list().clips[0]
  const different = Buffer.concat([PNG, Buffer.from([9])])
  const result = await repo.import({ pool: 'clips', name: second, source: chunks(different) })
  assert.equal(result.duplicate, false); assert.notEqual(result.asset.id, old.id)
  assert.equal(result.asset.name, second)
  assert.deepEqual(await fs.readFile(join(root, 'clips', result.asset.name)), different)
  assert.deepEqual(await fs.readFile(join(root, 'clips', first)), PNG)
})
