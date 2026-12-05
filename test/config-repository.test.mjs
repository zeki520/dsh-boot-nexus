import test from 'node:test'
import assert from 'node:assert/strict'
import * as configModule from '../src/host/config.js'

function memoryFs(text, { failRead = false, failBackup = false, failWrite = false } = {}) {
  const files = new Map(text === undefined ? [] : [['settings.json', text]])
  const writes = []
  const fs = {
    readFile: async (path) => { if (failRead) throw Object.assign(new Error('read locked'), { code: 'EACCES' }); if (!files.has(path)) throw Object.assign(new Error('missing'), { code: 'ENOENT' }); return files.get(path) },
    copyFile: async (from, to) => { if (failBackup) throw Object.assign(new Error('backup full'), { code: 'ENOSPC' }); files.set(to, files.get(from)) },
    readdir: async () => [...files.keys()],
    mkdir: async () => {},
    writeFile: async (path, value, options) => { if (failWrite) throw Object.assign(new Error('write full'), { code: 'ENOSPC' }); if (options?.flag === 'wx' && files.has(path)) throw Object.assign(new Error('exists'), { code: 'EEXIST' }); writes.push(path); files.set(path, value) },
    rename: async (from, to) => { if (!files.has(from)) throw Object.assign(new Error('missing'), { code: 'ENOENT' }); files.set(to, files.get(from)); files.delete(from) },
    link: async (from, to) => { if (!files.has(from)) throw Object.assign(new Error('missing'), { code: 'ENOENT' }); if (files.has(to)) throw Object.assign(new Error('exists'), { code: 'EEXIST' }); files.set(to, files.get(from)) },
    rm: async (path) => { files.delete(path) },
  }
  return { fs, files, writes }
}



test('unknown group additions merge with existing extension siblings through normalization and save', async () => {
  const input = { schemaVersion: 2, extensions: { boot: { retainedBoot: 11 }, saver: { retainedSaver: 12 }, wallpaper: { retainedWallpaper: 13 } }, boot: { newBoot: 21 }, saver: { newSaver: 22 }, wallpaper: { newWallpaper: 23 } }
  const normalized = configModule.normalize(input)
  assert.deepEqual(normalized.extensions.boot, { retainedBoot: 11, newBoot: 21 })
  assert.deepEqual(normalized.extensions.saver, { retainedSaver: 12, newSaver: 22 })
  assert.deepEqual(normalized.extensions.wallpaper, { retainedWallpaper: 13, newWallpaper: 23 })
  assert.deepEqual(configModule.normalize(configModule.normalize(normalized)), normalized)
  const disk = memoryFs(JSON.stringify(input)), repo = await open(disk)
  for (const enabled of [false, true, false]) {
    const saved = await repo.save({ config: { ...repo.config, enabled }, expectedDigest: repo.digest })
    assert.deepEqual(saved.config.extensions, normalized.extensions)
    assert.deepEqual(JSON.parse(disk.files.get('settings.json')).extensions, normalized.extensions)
  }
})

async function open(memory, migrate = async () => ({ config: configModule.normalize({}) })) {
  assert.equal(typeof configModule.createConfigRepository, 'function', 'a repository must own load/save/CAS recovery semantics')
  return configModule.createConfigRepository({ file: 'settings.json', fs: memory.fs, migrate, now: () => 123 })
}

test('unreadable config never triggers legacy migration or an initial/default save', async () => {
  let migrations = 0
  const disk = memoryFs('operator bytes', { failRead: true })
  const repo = await open(disk, async () => { migrations++; return { config: {} } })
  assert.equal(migrations, 0)
  assert.deepEqual(disk.writes, [])
  await assert.rejects(repo.save({ config: { enabled: false } }), (e) => e.status === 423 && e.code === 'CONFIG_READ_BLOCKED')
  assert.equal(disk.files.get('settings.json'), 'operator bytes')
  assert.deepEqual(disk.writes, [])
})

test('a corrupt file with failed backup remains byte-identical through init and later save', async () => {
  const disk = memoryFs('{ unparseable original', { failBackup: true })
  const repo = await open(disk)
  await assert.rejects(repo.save({ config: { enabled: false } }), (e) => e.status === 423 && e.code === 'CONFIG_BACKUP_BLOCKED')
  assert.equal(disk.files.get('settings.json'), '{ unparseable original')
  assert.deepEqual(disk.writes, [])
})

test('an absent file migrates once, and normalized persistence is idempotent', async () => {
  const disk = memoryFs()
  let migrations = 0
  const repo = await open(disk, async () => { migrations++; return { config: { enabled: false, legacy: { keep: 7 } } } })
  assert.equal(migrations, 1)
  const count = disk.writes.length
  assert.equal(repo.config.enabled, false)
  const result = await repo.save({ config: repo.config, expectedDigest: repo.digest })
  assert.equal(result.unchanged, true)
  assert.equal(disk.writes.length, count)
  assert.equal(repo.config.legacy.keep, 7)
})

test('serialized saves enforce expectedDigest and retain changes after stale-window conflict', async () => {
  const disk = memoryFs(JSON.stringify(configModule.normalize({})))
  const repo = await open(disk)
  const old = repo.digest
  const a = repo.save({ config: { ...repo.config, enabled: false }, expectedDigest: old })
  const b = repo.save({ config: { ...repo.config, boot: { fadeMs: 1100 } }, expectedDigest: old })
  await a
  await assert.rejects(b, (e) => e.status === 409 && e.code === 'CONFIG_CONFLICT')
  assert.equal(repo.config.enabled, false)
  assert.equal(JSON.parse(disk.files.get('settings.json')).enabled, false)
  const c = await repo.save({ config: { ...repo.config, boot: { ...repo.config.boot, fadeMs: 1100 } }, expectedDigest: repo.digest })
  assert.equal(c.config.boot.fadeMs, 1100, 'a failed save does not poison the write queue')
})

test('external file edits produce a conflict instead of being overwritten', async () => {
  const disk = memoryFs(JSON.stringify(configModule.normalize({})))
  const repo = await open(disk)
  disk.files.set('settings.json', JSON.stringify(configModule.normalize({ enabled: false })))
  await assert.rejects(repo.save({ config: { boot: { fadeMs: 1100 } }, expectedDigest: repo.digest }), (e) => e.status === 409)
  assert.equal(JSON.parse(disk.files.get('settings.json')).enabled, false)
})

test('invalid known fields and future schemas fail validation without changing the baseline', async () => {
  const disk = memoryFs(JSON.stringify(configModule.normalize({})))
  const repo = await open(disk)
  const before = repo.digest
  await assert.rejects(repo.save({ config: { boot: { fadeMs: 999999 } } }), (e) => e.status === 422 && e.issues.some((i) => i.path === 'boot.fadeMs'))
  await assert.rejects(repo.save({ config: { schemaVersion: 900 } }), (e) => e.status === 422)
  assert.equal(repo.digest, before)
  assert.deepEqual(disk.writes, [])
})

test('failed atomic writes preserve the in-memory baseline as well as disk bytes', async () => {
  const raw = JSON.stringify(configModule.normalize({}))
  const disk = memoryFs(raw, { failWrite: true })
  const repo = await open(disk)
  const digest = repo.digest
  await assert.rejects(repo.save({ config: { enabled: false } }), /write full/)
  assert.equal(repo.digest, digest)
  assert.equal(repo.config.enabled, true)
  assert.equal(disk.files.get('settings.json'), raw)
})
