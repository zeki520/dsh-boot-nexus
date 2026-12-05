import test from 'node:test'
import assert from 'node:assert/strict'
import fsp from 'node:fs/promises'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { seedBundledMedia, SEED_MARKER } from '../src/host/seed.js'

function tempRoot() {
  return mkdtempSync(join(tmpdir(), 'dbn-seed-'))
}

async function makeBundle() {
  const bundleDir = tempRoot()
  await fsp.mkdir(join(bundleDir, 'clips'), { recursive: true })
  await fsp.mkdir(join(bundleDir, 'savers'), { recursive: true })
  await fsp.writeFile(join(bundleDir, 'clips', 'a.mp4'), 'clip-a')
  await fsp.writeFile(join(bundleDir, 'clips', 'b.mp4'), 'clip-b')
  await fsp.writeFile(join(bundleDir, 'savers', 's.mp4'), 'saver-s')
  await fsp.writeFile(join(bundleDir, 'clips', '.DS_Store'), 'junk')
  return bundleDir
}

test('a first run copies every bundled file and records it', async () => {
  const bundleDir = await makeBundle()
  const mediaRoot = tempRoot()
  const result = await seedBundledMedia({ bundleDir, mediaRoot })

  assert.deepEqual(result.copied.sort(), ['clips/a.mp4', 'clips/b.mp4', 'savers/s.mp4'])
  assert.equal(await fsp.readFile(join(mediaRoot, 'clips', 'a.mp4'), 'utf8'), 'clip-a')
  assert.equal(await fsp.readFile(join(mediaRoot, 'savers', 's.mp4'), 'utf8'), 'saver-s')

  const marker = JSON.parse(await fsp.readFile(join(mediaRoot, SEED_MARKER), 'utf8'))
  assert.deepEqual(marker.files.sort(), ['clips/a.mp4', 'clips/b.mp4', 'savers/s.mp4'])
})

test('dotfiles are never seeded', async () => {
  const bundleDir = await makeBundle()
  const mediaRoot = tempRoot()
  await seedBundledMedia({ bundleDir, mediaRoot })
  await assert.rejects(fsp.stat(join(mediaRoot, 'clips', '.DS_Store')))
})

test('a second run copies nothing', async () => {
  const bundleDir = await makeBundle()
  const mediaRoot = tempRoot()
  await seedBundledMedia({ bundleDir, mediaRoot })
  const again = await seedBundledMedia({ bundleDir, mediaRoot })
  assert.deepEqual(again.copied, [])
  assert.equal(again.present, 3)
})

test('a file the user deleted is not resurrected', async () => {
  const bundleDir = await makeBundle()
  const mediaRoot = tempRoot()
  await seedBundledMedia({ bundleDir, mediaRoot })
  await fsp.rm(join(mediaRoot, 'clips', 'a.mp4'))
  const again = await seedBundledMedia({ bundleDir, mediaRoot })
  assert.deepEqual(again.copied, [])
  await assert.rejects(fsp.stat(join(mediaRoot, 'clips', 'a.mp4')))
})

test('a user file with the same name is left alone', async () => {
  const bundleDir = await makeBundle()
  const mediaRoot = tempRoot()
  await fsp.mkdir(join(mediaRoot, 'clips'), { recursive: true })
  await fsp.writeFile(join(mediaRoot, 'clips', 'a.mp4'), 'mine')
  const result = await seedBundledMedia({ bundleDir, mediaRoot })
  assert.equal(await fsp.readFile(join(mediaRoot, 'clips', 'a.mp4'), 'utf8'), 'mine')
  assert.deepEqual(result.copied.sort(), ['clips/b.mp4', 'savers/s.mp4'])
})

test('a missing bundle directory is not an error', async () => {
  const mediaRoot = tempRoot()
  const result = await seedBundledMedia({ bundleDir: join(mediaRoot, 'nope'), mediaRoot })
  assert.deepEqual(result.copied, [])
})

test('a seed racing with a newly created user file never overwrites it', async (t) => {
  const bundleDir = await makeBundle(), mediaRoot = tempRoot()
  t.after(() => fsp.rm(bundleDir, { recursive: true, force: true }))
  t.after(() => fsp.rm(mediaRoot, { recursive: true, force: true }))
  const dest = join(mediaRoot, 'clips', 'a.mp4')
  await seedBundledMedia({ bundleDir, mediaRoot, fs: { ...fsp, copyFile: async (from, to, flags) => {
    if (to === dest) await fsp.writeFile(dest, 'racing-user-original')
    return fsp.copyFile(from, to, flags)
  } } })
  assert.equal(await fsp.readFile(dest, 'utf8'), 'racing-user-original')
})

test('a seed refuses a junction pool and leaves outside files and directories untouched', async (t) => {
  const bundleDir = await makeBundle(), mediaRoot = tempRoot(), outside = tempRoot()
  for (const path of [bundleDir, mediaRoot, outside]) t.after(() => fsp.rm(path, { recursive: true, force: true }))
  await fsp.symlink(outside, join(mediaRoot, 'clips'), process.platform === 'win32' ? 'junction' : 'dir')
  const result = await seedBundledMedia({ bundleDir, mediaRoot })
  assert.deepEqual(await fsp.readdir(outside), [])
  assert.equal(result.copied.some((key) => key.startsWith('clips/')), false)
})

test('a corrupt seeding marker preserves its exact bytes and never resurrects defaults', async (t) => {
  const bundleDir = await makeBundle(), mediaRoot = tempRoot()
  for (const path of [bundleDir, mediaRoot]) t.after(() => fsp.rm(path, { recursive: true, force: true }))
  const original = '{ corrupt deletion history'
  await fsp.writeFile(join(mediaRoot, SEED_MARKER), original)
  const result = await seedBundledMedia({ bundleDir, mediaRoot })
  assert.deepEqual(result.copied, [])
  assert.equal(await fsp.readFile(join(mediaRoot, SEED_MARKER), 'utf8'), original)
  assert.deepEqual((await fsp.readdir(mediaRoot)).sort(), [SEED_MARKER])
})
