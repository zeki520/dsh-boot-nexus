import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'

const root = resolve(import.meta.dirname, '..')
const vendorPath = 'assets/550c-upstream'
const archivePath = 'assets/550c-source.json.gz'
const npmCli = process.env.npm_execpath || resolve(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')

function run(command, args, cwd) {
  // A nested --test process must not inherit its parent's internal IPC mode.
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', windowsHide: true, timeout: 120000, maxBuffer: 4 * 1024 * 1024 })
  assert.ifError(result.error)
  assert.equal(result.status, 0, command + ' ' + args.join(' ') + '\n' + result.stdout + '\n' + result.stderr)
  return result.stdout
}

const npm = (args, cwd) => run(process.execPath, [npmCli, ...args], cwd)

async function verifyOriginals(directory, provenance) {
  assert.equal(provenance.files.length, 86)
  for (const file of provenance.files) {
    const bytes = await readFile(join(directory, vendorPath, file.path))
    assert.equal(bytes.length, file.bytes, file.path + ' byte count')
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256, file.path + ' SHA256')
  }
}

test('real npm tarball supports unpacked builds and lossless recovery of all 86 upstream sources', { timeout: 180000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'nexus-550c-package-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const output = JSON.parse(npm(['pack', '--ignore-scripts', '--json', '--pack-destination', directory], root))[0]
  assert.ok(output.filename.endsWith('.tgz'))
  run('tar', ['-xf', join(directory, output.filename), '-C', directory], root)
  const unpacked = join(directory, 'package')
  // npm may filter original .gitignore files; a shipped source archive must make
  // the actual extracted build succeed without changing the 86-file SHA gate.
  const built = npm(['run', 'build'], unpacked)
  assert.match(built, /"verifiedFiles":86/)
  const provenance = JSON.parse(await readFile(join(unpacked, vendorPath, 'nexus-provenance.json'), 'utf8'))
  await verifyOriginals(unpacked, provenance)

  const archiveBytes = await readFile(join(unpacked, archivePath))
  const archive = JSON.parse(gunzipSync(archiveBytes).toString('utf8'))
  assert.equal(archive.schemaVersion, 1)
  assert.equal(archive.upstreamCommit, provenance.upstream.commit)
  assert.deepEqual(archive.files.map(file => file.path).sort(), provenance.files.map(file => file.path).sort())
  for (const file of archive.files) {
    const expected = provenance.files.find(item => item.path === file.path)
    const bytes = Buffer.from(file.data, 'base64')
    assert.equal(bytes.length, expected.bytes)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256)
  }
  const { build550c } = await import(pathToFileURL(join(unpacked, 'scripts/build-550c.mjs')).href)
  const { create550cSourceArchive } = await import(pathToFileURL(join(unpacked, 'scripts/package-550c-source.mjs')).href)

  await t.test('source archive is deterministic and contains the exact pristine checkout', async () => {
    assert.deepEqual(await create550cSourceArchive(unpacked), archiveBytes)
    assert.deepEqual(await create550cSourceArchive(unpacked), archiveBytes)
  })

  await t.test('the complete source archive recovers every original, not only npm-filtered files', async () => {
    for (const file of provenance.files) await rm(join(unpacked, vendorPath, file.path))
    const result = await build550c(unpacked)
    assert.equal(result.verifiedFiles, 86)
    await verifyOriginals(unpacked, provenance)
  })

  await t.test('corrupt archive data is rejected before any missing source is written', async () => {
    const missing = join(unpacked, vendorPath, '.gitignore')
    await rm(missing)
    const changed = structuredClone(archive)
    changed.files[0].data = Buffer.from('not original bytes').toString('base64')
    await writeFile(join(unpacked, archivePath), gzipSync(Buffer.from(JSON.stringify(changed))))
    await assert.rejects(build550c(unpacked), /550C source archive integrity/)
    await assert.rejects(readFile(missing), { code: 'ENOENT' })
    await writeFile(join(unpacked, archivePath), archiveBytes)
    await build550c(unpacked)
  })

  await t.test('existing corrupt originals still fail the unchanged SHA gate', async () => {
    const target = join(unpacked, vendorPath, '.gitignore')
    await writeFile(target, 'tampered existing original')
    await assert.rejects(build550c(unpacked), /550C vendored bytes changed: \.gitignore/)
    assert.equal(await readFile(target, 'utf8'), 'tampered existing original')
    await rm(target)
    await build550c(unpacked)
  })

  await t.test('unpacked sources remain test-ready and normal prepack builds the real artifact', async () => {
    const engine = run(process.execPath, ['--test', 'test/550c-engine.test.mjs'], unpacked)
    assert.match(engine, /(?:#|ℹ) fail 0/)
    const repack = join(directory, 'repack')
    await mkdir(repack)
    // Lifecycle scripts may write before npm's final JSON; validate the actual
    // tarball using the package identity from the clean ignore-scripts pack.
    npm(['pack', '--json', '--pack-destination', repack], unpacked)
    const extracted = join(directory, 'repacked')
    await mkdir(extracted)
    run('tar', ['-xf', join(repack, output.filename), '-C', extracted], unpacked)
    const fresh = join(extracted, 'package')
    assert.deepEqual(await readFile(join(fresh, archivePath)), archiveBytes)
    assert.match(npm(['run', 'build'], fresh), /"verifiedFiles":86/)
    await verifyOriginals(fresh, provenance)
  })
})
