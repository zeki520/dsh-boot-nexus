import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as realFs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { normalize, createConfigRepository } from '../src/host/config.js'

const file = 'settings.json'
const encoded = value => JSON.stringify(normalize(value))
const fault = code => Object.assign(new Error('synthetic ' + code), { code })
function disk(raw = encoded({})) {
  const files = new Map(raw === null ? [] : [[file, raw]]), trace = [], faults = {}, hooks = {}
  async function step(name, args, run) {
    trace.push([name, ...args])
    const hook = hooks[name]; if (hook) { delete hooks[name]; if (await hook(...args) === false) hooks[name] = hook }
    if (faults[name]) throw fault(faults[name])
    return run()
  }
  const fs = {
    readFile: async path => step('read', [path], () => { if (!files.has(path)) throw fault('ENOENT'); return files.get(path) }),
    readdir: async path => step('scan', [path], () => [...files.keys()]),
    mkdir: async path => step('mkdir', [path], () => {}),
    writeFile: async (path, text, options) => step('write', [path], () => {
      if (options?.flag === 'wx' && files.has(path)) throw fault('EEXIST')
      files.set(path, text)
    }),
    rename: async (from, to) => step('rename', [from, to], () => {
      if (!files.has(from)) throw fault('ENOENT')
      files.set(to, files.get(from)); files.delete(from)
    }),
    link: async (from, to) => step('link', [from, to], () => {
      if (!files.has(from)) throw fault('ENOENT')
      if (files.has(to)) throw fault('EEXIST')
      files.set(to, files.get(from))
    }),
    copyFile: async (from, to) => step('backup', [from, to], () => { if (!files.has(from)) throw fault('ENOENT'); files.set(to, files.get(from)) }),
    rm: async path => step('rm', [path], () => { files.delete(path) }),
  }
  return { fs, files, trace, faults, hooks }
}
async function open(d) { return createConfigRepository({ file, fs: d.fs, now: () => 800 }) }
test('real filesystem restart blocks unresolved retained generations after publication and restore faults', async t => {
  const dir = await realFs.mkdtemp(join(tmpdir(), 'nexus-config-recovery-')); t.after(() => realFs.rm(dir, { recursive: true, force: true }))
  const target = join(dir, 'settings.json'), original = encoded({ enabled: false, extensions: { retained: 'operator' } })
  await realFs.writeFile(target, original)
  const fs = { ...realFs, async link(from, to) {
    if (to === target) throw fault(from.includes('.tmp-') ? 'EIO' : 'EACCES')
    return realFs.link(from, to)
  } }
  const initial = await createConfigRepository({ file: target, fs })
  const failed = await save(initial).then(() => null, error => error)
  assert.equal(failed.code, 'CONFIG_RESTORE_FAILED')
  assert.equal(await realFs.readFile(failed.previousPath, 'utf8'), original)
  const draft = await realFs.readFile(failed.draftPath, 'utf8')
  let migrations = 0
  const restarted = await createConfigRepository({ file: target, migrate: async () => { migrations++; return { config: { enabled: true } } } })
  assert.equal(migrations, 0, 'missing canonical plus retained generations is recovery, never fresh migration')
  assert.equal(restarted.recovery.blocked, true)
  assert.equal(restarted.recovery.pending, true)
  await assert.rejects(realFs.readFile(target), error => error.code === 'ENOENT')
  await assert.rejects(restarted.save({ config: { enabled: true } }), error => error.status === 423 && error.code === 'CONFIG_RECOVERY_BLOCKED')
  assert.equal(await realFs.readFile(failed.previousPath, 'utf8'), original)
  assert.equal(await realFs.readFile(failed.draftPath, 'utf8'), draft)
})

test('a lone retained candidate blocks migration without selecting or deleting its bytes', async () => {
  const d = disk(null), retained = file + '.tmp-41-800-0123456789abcdef0123456789abcdef'
  d.files.set(retained, 'partial candidate retained')
  let migrations = 0
  const repo = await createConfigRepository({ file, fs: d.fs, migrate: async () => { migrations++; return { config: {} } } })
  assert.equal(migrations, 0)
  assert.equal(repo.recovery.blocked, true)
  assert.ok(repo.recovery.paths.includes(retained))
  assert.equal(d.files.get(retained), 'partial candidate retained')
  assert.equal(d.files.has(file), false)
  await assert.rejects(save(repo), error => error.code === 'CONFIG_RECOVERY_BLOCKED')
})

for (const mode of ['missing', 'EACCES']) test('a missing config with ' + mode + ' recovery scan never becomes migration permission', async () => {
  const d = disk(null)
  if (mode === 'missing') delete d.fs.readdir
  else d.faults.scan = mode
  let migrations = 0
  const repo = await createConfigRepository({ file, fs: d.fs, migrate: async () => { migrations++; return { config: {} } } })
  assert.equal(migrations, 0)
  assert.equal(repo.recovery.blocked, true)
  assert.equal(d.files.has(file), false)
  assert.equal(d.trace.some(row => row[0] === 'write'), false)
  await assert.rejects(save(repo), error => error.status === 423 && error.code === 'CONFIG_RECOVERY_BLOCKED')
})

const conflict = error => error?.status === 409 && error?.code === 'CONFIG_CONFLICT'
const save = repo => repo.save({ config: { ...repo.config, boot: { ...repo.config.boot, fadeMs: 1234 } }, expectedDigest: repo.digest })

for (const boundary of ['write', 'rename']) test('external bytes changed at ' + boundary + ' survive and the draft is reported as a conflict', async () => {
  const d = disk(), repo = await open(d), external = encoded({ enabled: false, extensions: { external: boundary } })
  d.hooks[boundary] = () => { d.files.set(file, external) }
  const result = await save(repo).then(() => null, error => error)
  assert.ok(conflict(result), 'external edits require an observable conflict')
  assert.equal(d.files.get(file), external)
  assert.equal(repo.config.extensions.external, boundary)
  assert.ok(result.draftPath && d.files.has(result.draftPath), 'the rejected draft remains reviewable')
  assert.equal(JSON.parse(d.files.get(result.draftPath)).boot.fadeMs, 1234)
  assert.equal((await repo.save({ config: { ...repo.config, enabled: true }, expectedDigest: repo.digest })).config.enabled, true)
})

test('an external file appearing after capture is never overwritten and both captured and draft bytes remain', async () => {
  const original = encoded({}), d = disk(original), repo = await open(d), external = encoded({ enabled: false, extensions: { external: 'new-path' } })
  d.hooks.link = (from, to) => { if (to !== file) return false; d.files.set(file, external) }
  const result = await save(repo).then(() => null, error => error)
  assert.ok(conflict(result))
  assert.equal(d.files.get(file), external)
  assert.equal(d.files.get(result.previousPath), original)
  assert.ok(d.files.has(result.draftPath))
  assert.equal(repo.config.extensions.external, 'new-path')
})

test('an external file created during first migration wins without being replaced by defaults', async () => {
  const d = disk(null), external = encoded({ enabled: false, extensions: { external: 'first-start' } })
  d.hooks.write = () => { d.files.set(file, external) }
  const repo = await open(d)
  assert.equal(d.files.get(file), external)
  assert.equal(repo.config.extensions.external, 'first-start')
  assert.ok(repo.warnings.some(text => /changed|conflict/i.test(text)))
})

test('a deleted config at capture is a conflict and is not silently recreated', async () => {
  const d = disk(), repo = await open(d)
  d.hooks.rename = () => { d.files.delete(file) }
  await assert.rejects(save(repo), conflict)
  assert.equal(d.files.has(file), false)
})

for (const stage of ['read', 'write', 'rename', 'link']) test(stage + ' EIO preserves original bytes and the failed queue accepts a later save', async () => {
  const original = encoded({}), d = disk(original), repo = await open(d), digest = repo.digest
  if (stage === 'link') d.hooks.link = (from, to) => { if (to !== file) return false; throw fault('EIO') }
  else d.faults[stage] = 'EIO'
  await assert.rejects(save(repo))
  assert.equal(d.files.get(file), original, stage + ' must not erase the original')
  assert.equal(repo.digest, digest)
  delete d.faults[stage]
  assert.equal((await save(repo)).config.boot.fadeMs, 1234)
})

test('a read failure on the captured generation restores exact bytes and leaves the baseline intact', async () => {
  const original = encoded({}), d = disk(original), repo = await open(d), digest = repo.digest
  d.hooks.rename = () => { d.faults.read = 'EIO' }
  await assert.rejects(save(repo))
  assert.equal(d.files.get(file), original)
  assert.equal(repo.digest, digest)
  delete d.faults.read
  assert.equal((await save(repo)).ok, true)
})

test('publication failure plus restore failure reports retained paths without overwriting a competing file', async () => {
  const original = encoded({}), d = disk(original), repo = await open(d)
  d.hooks.rename = () => { d.faults.link = 'EIO' }
  const result = await save(repo).then(() => null, error => error)
  assert.equal(result.code, 'CONFIG_RESTORE_FAILED')
  assert.equal(d.files.get(result.previousPath), original)
  assert.ok(d.files.has(result.draftPath))
  assert.ok(result.cause)
})

test('missing no-clobber fs capability fails explicitly before changing any file', async () => {
  const original = encoded({}), d = disk(original), repo = await open(d)
  delete d.fs.link
  await assert.rejects(save(repo), error => error.code === 'CONFIG_FS_UNSUPPORTED')
  assert.equal(d.files.get(file), original)
  assert.equal(d.trace.filter(row => ['write', 'rename'].includes(row[0])).length, 0)
})

test('real filesystem capture and no-clobber publication preserve a rename-time external edit', async t => {
  const dir = await realFs.mkdtemp(join(tmpdir(), 'nexus-config-cas-')); t.after(() => realFs.rm(dir, { recursive: true, force: true }))
  const target = join(dir, 'settings.json'), original = encoded({}), external = encoded({ enabled: false, extensions: { external: 'real-fs' } })
  await realFs.writeFile(target, original)
  let inject = false
  const fs = { ...realFs, async rename(from, to) {
    if (inject && from === target) { inject = false; await realFs.writeFile(target, external) }
    return realFs.rename(from, to)
  } }
  const repo = await createConfigRepository({ file: target, fs })
  inject = true
  const result = await save(repo).then(() => null, error => error)
  assert.ok(conflict(result))
  assert.equal(await realFs.readFile(target, 'utf8'), external)
  assert.equal(JSON.parse(await realFs.readFile(result.draftPath, 'utf8')).boot.fadeMs, 1234)
})

test('an exclusive staging collision never deletes the other candidate', async () => {
  const original = encoded({}), d = disk(original), repo = await open(d), foreign = 'another writer candidate'
  let occupied
  d.hooks.write = path => { occupied = path; d.files.set(path, foreign) }
  await assert.rejects(save(repo), error => error.code === 'EEXIST')
  assert.equal(d.files.get(file), original)
  assert.equal(d.files.get(occupied), foreign)
})

test('a raw formatting-only external edit requires reload and preserves those bytes', async () => {
  const original = encoded({}), d = disk(original), repo = await open(d), external = original + '\n'
  d.files.set(file, external)
  await assert.rejects(save(repo), conflict)
  assert.equal(d.files.get(file), external)
  assert.equal((await save(repo)).config.boot.fadeMs, 1234)
})

test('independent repositories interleaving at capture preserve the winning generation', async () => {
  const d = disk(), first = await open(d), second = await open(d)
  d.hooks.rename = async () => { await second.save({ config: { ...second.config, enabled: false }, expectedDigest: second.digest }) }
  const result = await save(first).then(() => null, error => error)
  assert.ok(conflict(result))
  assert.equal(JSON.parse(d.files.get(file)).enabled, false)
  assert.equal(first.config.enabled, false)
  assert.equal(JSON.parse(d.files.get(result.draftPath)).boot.fadeMs, 1234)
})

test('a successful publication removes only its owned candidate and captured paths', async () => {
  const d = disk(), repo = await open(d)
  d.files.set('unrelated.tmp', 'keep')
  await save(repo)
  assert.deepEqual([...d.files.keys()].sort(), [file, 'unrelated.tmp'].sort())
})

test('real filesystem no-clobber publication preserves a new canonical file after capture', async t => {
  const dir = await realFs.mkdtemp(join(tmpdir(), 'nexus-config-link-')); t.after(() => realFs.rm(dir, { recursive: true, force: true }))
  const target = join(dir, 'settings.json'), original = encoded({}), external = encoded({ enabled: false, extensions: { external: 'real-link' } })
  await realFs.writeFile(target, original)
  let inject = false
  const fs = { ...realFs, async link(from, to) {
    if (inject && to === target) { inject = false; await realFs.writeFile(target, external) }
    return realFs.link(from, to)
  } }
  const repo = await createConfigRepository({ file: target, fs })
  inject = true
  const result = await save(repo).then(() => null, error => error)
  assert.ok(conflict(result))
  assert.equal(await realFs.readFile(target, 'utf8'), external)
  assert.equal(await realFs.readFile(result.previousPath, 'utf8'), original)
})

