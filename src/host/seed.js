import fsp from 'node:fs/promises'
import { constants } from 'node:fs'
import { join } from 'node:path'
import { publishGeneration, assertNoPendingGeneration } from './generation-publication.js'
import { ensureMediaDirectory } from './asset-repository.js'

/**
 * Marker written inside the media root once the bundled defaults have been
 * looked at. Names that appear in it are never seeded again, so a user who
 * deletes a clip keeps it deleted across upgrades.
 */
export const SEED_MARKER = '.bundled-media.json'

/**
 * Copy the media that ships inside the package into the user's media root.
 *
 * The pools are ordinary directories (`clips/`, `savers/`) that the settings
 * card edits, so seeding them — instead of serving straight out of the
 * package — keeps one code path for scanning, range requests and the card.
 *
 * @param {{bundleDir: string, mediaRoot: string, pools?: string[],
 *          fs?: typeof fsp, log?: (line: string) => void}} input
 * @returns {Promise<{copied: string[], present: number, skipped: number}>}
 */
export async function seedBundledMedia({
  bundleDir,
  mediaRoot,
  pools = ['clips', 'savers'],
  fs = fsp,
  log = () => {},
} = {}) {
  if (!bundleDir || !mediaRoot) return { copied: [], present: 0, skipped: 0 }

  const marker = join(mediaRoot, SEED_MARKER)
  async function readMarker() {
    await ensureMediaDirectory(mediaRoot, { fs })
    let st
    try { st = await fs.lstat(marker) } catch (error) {
      if (error.code !== 'ENOENT') throw error
      await assertNoPendingGeneration({ path: marker, fs })
      return null
    }
    if (!st.isFile() || st.isSymbolicLink() || st.size > 65536) throw new Error('seed history is unavailable')
    const handle = await fs.open(marker, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
    try {
      const opened = await handle.stat()
      if (!opened.isFile() || opened.ino !== st.ino || opened.dev !== st.dev) throw new Error('seed history changed during open')
      const raw = await handle.readFile('utf8')
      await ensureMediaDirectory(mediaRoot, { fs })
      const after = await fs.lstat(marker)
      if (after.isSymbolicLink() || after.ino !== opened.ino || after.dev !== opened.dev) throw new Error('seed history changed during read')
      return raw
    } finally { await handle.close() }
  }
  let recorded = new Set(), originalMarker
  try {
    await ensureMediaDirectory(mediaRoot, { fs, create: true })
    originalMarker = await readMarker()
    if (originalMarker !== null) {
      const parsed = JSON.parse(originalMarker)
      if (!Array.isArray(parsed?.files) || parsed.files.length > 2000 || parsed.files.some((name) => typeof name !== 'string' || !/^(clips|savers)\/[^/\\]+$/.test(name))) throw new Error('seed history is invalid')
      recorded = new Set(parsed.files)
    }
  } catch {
    log('media seed: history or directory unavailable; originals preserved and default seeding paused')
    return { copied: [], present: 0, skipped: 0 }
  }

  const copied = []
  let present = 0
  let skipped = 0

  for (const pool of pools) {
    if (!['clips', 'savers'].includes(pool)) continue
    let names
    try {
      await ensureMediaDirectory(join(bundleDir, pool), { fs })
      await ensureMediaDirectory(join(mediaRoot, pool), { fs, create: true })
      names = await fs.readdir(join(bundleDir, pool))
    } catch {
      continue
    }
    for (const name of names.sort()) {
      if (!name || name.startsWith('.')) continue
      const key = `${pool}/${name}`
      const source = join(bundleDir, pool, name)
      try { const st = await fs.lstat(source); if (!st.isFile() || st.isSymbolicLink()) { skipped++; continue } } catch { skipped++; continue }
      if (recorded.has(key)) {
        try {
          const st = await fs.lstat(join(mediaRoot, pool, name))
          if (st.isFile() && !st.isSymbolicLink()) present += 1
          else skipped += 1
        } catch {
          /* the user deleted it on purpose; the marker keeps it deleted */
        }
        continue
      }
      const dest = join(mediaRoot, pool, name)
      try {
        const st = await fs.lstat(dest)
        if (st.isFile() && !st.isSymbolicLink()) { recorded.add(key); present += 1 }
        else skipped += 1
        continue
      } catch (error) {
        if (error.code !== 'ENOENT') { skipped += 1; continue }
      }
      try {
        await ensureMediaDirectory(join(mediaRoot, pool), { fs })
        await fs.copyFile(source, dest, constants.COPYFILE_EXCL)
        recorded.add(key)
        copied.push(key)
      } catch (error) {
        if (error.code === 'EEXIST') { recorded.add(key); present += 1 }
        else { skipped += 1; log(`media seed: ${key} skipped (${error.code || 'IO_ERROR'})`) }
      }
    }
  }

  try {
    const next = JSON.stringify({ files: [...recorded].sort() }, null, 2) + '\n'
    if (Buffer.byteLength(next) > 65536) throw new Error('seed history limit reached')
    if (next !== originalMarker) {
      await publishGeneration({ path: marker, content: next, expected: originalMarker, fs, verifyDirectory: () => ensureMediaDirectory(mediaRoot, { fs }) })
    }
  } catch {
    log('media seed: history update failed; existing history and media originals preserved')
  }

  if (copied.length) log(`media seed: copied ${copied.length} bundled files into ${mediaRoot}`)
  return { copied, present, skipped }
}
