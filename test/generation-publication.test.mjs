import test from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createAssetRepository } from '../src/host/assets.js'
import { seedBundledMedia, SEED_MARKER } from '../src/host/seed.js'

let publishGeneration
try { ({ publishGeneration } = await import('../src/host/generation-publication.js')) }
catch (error) { if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
async function root(t) { const dir = await fs.mkdtemp(join(tmpdir(), 'nexus-generations-')); t.after(() => fs.rm(dir, { recursive: true, force: true })); return dir }
async function retained(dir, expected) { const files = await fs.readdir(dir); for (const name of files) { const p = join(dir, name); if ((await fs.lstat(p)).isFile() && (await fs.readFile(p, 'utf8')) === expected) return true } return false }
const source = async function* (bytes) { yield bytes }

test('shared generation publication owns no-clobber commit and recovery through one interface', async t => {
  assert.equal(typeof publishGeneration, 'function', 'generation publication seam must exist')
  await t.test('missing and existing generations publish exact candidate bytes', async t => {
    const dir = await root(t), path = join(dir, 'config.json')
    await publishGeneration({ path, content: 'first', expected: null })
    assert.equal(await fs.readFile(path, 'utf8'), 'first')
    await publishGeneration({ path, content: 'second', expected: 'first' })
    assert.equal(await fs.readFile(path, 'utf8'), 'second')
  })
  await t.test('external revision written at final capture survives with its exact bytes', async t => {
    const dir = await root(t), path = join(dir, 'config.json'); await fs.writeFile(path, 'old')
    let injected = false
    const io = { ...fs, rename: async (from, to) => { if (from === path && !injected) { injected = true; await fs.writeFile(path, 'external-capture') } return fs.rename(from, to) } }
    await assert.rejects(publishGeneration({ path, content: 'draft', expected: 'old', fs: io }), { code: 'GENERATION_CONFLICT' })
    assert.equal(injected, true); assert.equal(await fs.readFile(path, 'utf8'), 'external-capture')
  })
  await t.test('a new canonical file at final link is never overwritten and both displaced generations remain', async t => {
    const dir = await root(t), path = join(dir, 'config.json'); await fs.writeFile(path, 'old')
    let injected = false
    const io = { ...fs, link: async (from, to) => { if (to === path && !injected) { injected = true; await fs.writeFile(path, 'external-link') } return fs.link(from, to) } }
    await assert.rejects(publishGeneration({ path, content: 'draft', expected: 'old', fs: io }), { code: 'GENERATION_CONFLICT' })
    assert.equal(injected, true); assert.equal(await fs.readFile(path, 'utf8'), 'external-link')
    assert.equal(await retained(dir, 'old'), true); assert.equal(await retained(dir, 'draft'), true)
  })
  await t.test('unsupported link never falls back to overwrite and leaves existing bytes unchanged', async t => {
    const dir = await root(t), path = join(dir, 'config.json'); await fs.writeFile(path, 'old')
    await assert.rejects(publishGeneration({ path, content: 'draft', expected: 'old', fs: { ...fs, link: undefined } }), { code: 'GENERATION_FS_UNSUPPORTED' })
    assert.equal(await fs.readFile(path, 'utf8'), 'old')
  })
  await t.test('publication EIO restores an old generation through a no-clobber link', async t => {
    const dir = await root(t), path = join(dir, 'config.json'); await fs.writeFile(path, 'old')
    let once = true
    const io = { ...fs, link: async (from, to) => { if (to === path && once) { once = false; throw Object.assign(new Error('synthetic link EIO'), { code: 'EIO' }) } return fs.link(from, to) } }
    await assert.rejects(publishGeneration({ path, content: 'draft', expected: 'old', fs: io }), { code: 'EIO' })
    assert.equal(await fs.readFile(path, 'utf8'), 'old')
  })
})

test('asset registry final-publication competition preserves external bytes and rolls back only new media', async t => {
  const dir = await root(t), marker = join(dir, '.nexus-assets.json'); let armed = false, injected = false, external
  const io = { ...fs, rename: async (from, to) => {
    if (armed && !injected && (to === marker || from === marker)) { injected = true; const value = JSON.parse(await fs.readFile(marker, 'utf8')); value.entries[0].id = 'clip-external-owner'; external = JSON.stringify(value); await fs.writeFile(marker, external) }
    return fs.rename(from, to)
  } }
  const repo = await createAssetRepository({ root: dir, fs: io })
  await repo.import({ pool: 'clips', name: 'first.png', source: source(PNG) }); armed = true
  await assert.rejects(repo.import({ pool: 'clips', name: 'second.png', source: source(Buffer.concat([PNG, Buffer.from([1])])) }), { code: 'MEDIA_REGISTRY_FAILED' })
  assert.equal(injected, true); assert.equal(await retained(dir, external), true)
  assert.deepEqual(await fs.readdir(join(dir, 'clips')), ['first.png'])
  assert.deepEqual(await fs.readFile(join(dir, 'clips', 'first.png')), PNG)
})

test('seed final-publication competition preserves external deletion history into a later bundle', async t => {
  const bundleDir = await root(t), mediaRoot = await root(t); await fs.mkdir(join(bundleDir, 'clips')); await fs.mkdir(join(mediaRoot, 'clips'))
  await fs.writeFile(join(bundleDir, 'clips', 'new.png'), PNG)
  const marker = join(mediaRoot, SEED_MARKER); await fs.writeFile(marker, JSON.stringify({ files: ['clips/a.png'] }))
  let injected = false
  const external = JSON.stringify({ files: ['clips/a.png', 'clips/c.png'] })
  await seedBundledMedia({ bundleDir, mediaRoot, fs: { ...fs, rename: async (from, to) => {
    if (!injected && (to === marker || from === marker)) { injected = true; await fs.writeFile(marker, external) }
    return fs.rename(from, to)
  } } })
  assert.equal(injected, true); assert.equal(await retained(mediaRoot, external), true)
  await fs.writeFile(join(bundleDir, 'clips', 'c.png'), PNG)
  const next = await seedBundledMedia({ bundleDir, mediaRoot })
  assert.equal(next.copied.includes('clips/c.png'), false)
  await assert.rejects(fs.stat(join(mediaRoot, 'clips', 'c.png')), { code: 'ENOENT' })
})

test('a missing generation requires a readable scoped recovery scan before first publication', async t => {
  for (const mode of ['missing', 'EACCES']) await t.test(mode, async t => {
    const dir = await root(t), path = join(dir, 'config.json')
    const io = { ...fs, readdir: mode === 'missing' ? undefined : async () => { throw Object.assign(new Error('synthetic scan denied'), { code: 'EACCES' }) } }
    await assert.rejects(publishGeneration({ path, content: 'fresh', expected: null, fs: io }), { code: 'GENERATION_RECOVERY_REQUIRED' })
    await assert.rejects(fs.stat(path), { code: 'ENOENT' })
    assert.deepEqual(await fs.readdir(dir), [])
  })
  await t.test('unrelated sibling generations never block a clean target', async t => {
    const dir = await root(t), path = join(dir, 'config.json')
    await fs.writeFile(join(dir, 'other.json.' + 'a'.repeat(32) + '.captured'), 'unrelated')
    await publishGeneration({ path, content: 'fresh', expected: null })
    assert.equal(await fs.readFile(path, 'utf8'), 'fresh')
  })
})

// A failed restoration must not turn a missing canonical path into a fresh install.
async function loseCanonical(path, action) {
  let attempts = 0
  const io = { ...fs, link: async (from, to) => {
    if (to === path) { attempts++; throw Object.assign(new Error('synthetic publication/restore failure'), { code: attempts === 1 ? 'EIO' : 'EACCES' }) }
    return fs.link(from, to)
  } }
  await action(io)
  assert.equal(attempts, 2, 'publication and restoration faults must both execute')
  await assert.rejects(fs.stat(path), { code: 'ENOENT' })
}

test('lost canonical generation stays recovery-blocked after a real filesystem restart', async t => {
  const dir = await root(t), path = join(dir, 'config.json')
  await fs.writeFile(path, 'old')
  await loseCanonical(path, async io => {
    await assert.rejects(publishGeneration({ path, content: 'draft', expected: 'old', fs: io }), { code: 'EIO', recoveryError: 'EACCES' })
  })
  assert.equal(await retained(dir, 'old'), true); assert.equal(await retained(dir, 'draft'), true)
  await assert.rejects(publishGeneration({ path, content: 'fresh', expected: null }), { code: 'GENERATION_RECOVERY_REQUIRED' })
  await assert.rejects(fs.stat(path), { code: 'ENOENT' })
  assert.equal(await retained(dir, 'old'), true); assert.equal(await retained(dir, 'draft'), true)
})

test('asset restart with displaced identity history blocks import without inventing legacy IDs', async t => {
  const dir = await root(t), marker = join(dir, '.nexus-assets.json')
  const first = await createAssetRepository({ root: dir })
  const original = await first.import({ pool: 'clips', name: 'first.png', source: source(PNG) })
  let old
  await loseCanonical(marker, async io => {
    let armed = false
    const repo = await createAssetRepository({ root: dir, fs: { ...io, link: (from, to) => armed ? io.link(from, to) : fs.link(from, to) } })
    old = await fs.readFile(marker, 'utf8'); armed = true
    await assert.rejects(repo.import({ pool: 'clips', name: 'second.png', source: source(Buffer.concat([PNG, Buffer.from([2])])) }), { code: 'MEDIA_REGISTRY_FAILED' })
  })
  assert.equal(await retained(dir, old), true)
  const restarted = await createAssetRepository({ root: dir })
  assert.equal(restarted.list().importBlocked, true)
  assert.equal(restarted.plan.clips.length, 0, 'unresolved identities must stay out of playback')
  await assert.rejects(restarted.import({ pool: 'clips', name: 'third.png', source: source(Buffer.concat([PNG, Buffer.from([3])])) }), { code: 'MEDIA_REGISTRY_BLOCKED' })
  await assert.rejects(fs.stat(marker), { code: 'ENOENT' })
  assert.equal(await retained(dir, old), true)
  assert.deepEqual(await fs.readFile(join(dir, 'clips', original.asset.name)), PNG)
})

test('seed restart with displaced deletion history never resurrects deleted defaults', async t => {
  const bundleDir = await root(t), mediaRoot = await root(t)
  await fs.mkdir(join(bundleDir, 'clips')); await fs.mkdir(join(mediaRoot, 'clips'))
  const marker = join(mediaRoot, SEED_MARKER), old = JSON.stringify({ files: ['clips/deleted.png'] })
  await fs.writeFile(marker, old); await fs.writeFile(join(bundleDir, 'clips', 'new.png'), PNG)
  await loseCanonical(marker, io => seedBundledMedia({ bundleDir, mediaRoot, fs: io }))
  assert.equal(await retained(mediaRoot, old), true)
  await fs.writeFile(join(bundleDir, 'clips', 'deleted.png'), PNG)
  const next = await seedBundledMedia({ bundleDir, mediaRoot })
  assert.deepEqual(next.copied, [])
  await assert.rejects(fs.stat(join(mediaRoot, 'clips', 'deleted.png')), { code: 'ENOENT' })
  await assert.rejects(fs.stat(marker), { code: 'ENOENT' })
  assert.equal(await retained(mediaRoot, old), true)
})

