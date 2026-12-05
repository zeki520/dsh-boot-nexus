import fsp from 'node:fs/promises'
import { constants } from 'node:fs'
import { basename, dirname } from 'node:path'
import { randomBytes } from 'node:crypto'

const failure = (code, message, cause) => Object.assign(new Error(message, { cause }), { code })

/** Call only after observing a missing canonical path; do not select an orphan. */
export async function assertNoPendingGeneration({ path, fs = fsp }) {
  let names
  try { names = await fs.readdir(dirname(path)) }
  catch (error) { throw failure('GENERATION_RECOVERY_REQUIRED', 'pending generations could not be inspected before first publication', error) }
  const prefix = basename(path) + '.'
  if (names.some((name) => typeof name === 'string' && name.startsWith(prefix) && /^[a-f0-9]{32}\.(tmp|captured)$/.test(name.slice(prefix.length)))) throw failure('GENERATION_RECOVERY_REQUIRED', 'unresolved prior generation requires explicit recovery')
}

/**
 * Publish one small UTF-8 generation without overwriting an intervening file.
 * Callers serialize their own writes and validate the containing directory.
 * A displaced generation is compared after capture; publication and recovery
 * use hard links that fail when the canonical name already exists. Conflicts
 * retain candidate/captured files for explicit recovery. This is not a portable
 * transaction against an uncooperative process holding an old writable handle,
 * nor a power-loss durability guarantee. No rename-overwrite fallback is used.
 */
export async function publishGeneration({ path, content, expected, fs = fsp, verifyDirectory = async () => {} }) {
  if (typeof fs.link !== 'function') throw failure('GENERATION_FS_UNSUPPORTED', 'no-clobber generation publication requires hard-link support')
  if (typeof path !== 'string' || typeof content !== 'string' || !(expected === null || typeof expected === 'string')) throw new TypeError('generation publication expects path, UTF-8 content and exact prior bytes or null')
  const maxBytes = Math.max(2 * 1024 * 1024, Buffer.byteLength(content), expected === null ? 0 : Buffer.byteLength(expected))
  async function read(file) {
    let before
    try { before = await fs.lstat(file) } catch (error) { if (error.code === 'ENOENT') return null; throw error }
    if (!before.isFile() || before.isSymbolicLink() || before.size > maxBytes) throw failure('GENERATION_BLOCKED', 'generation is not a bounded regular file')
    const handle = await fs.open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
    try {
      const opened = await handle.stat()
      if (!opened.isFile() || opened.ino !== before.ino || opened.dev !== before.dev || opened.size > maxBytes) throw failure('GENERATION_CONFLICT', 'generation changed during open')
      const raw = await handle.readFile('utf8'), after = await handle.stat(), name = await fs.lstat(file)
      if (name.isSymbolicLink() || name.ino !== opened.ino || name.dev !== opened.dev || after.size !== opened.size || after.mtimeMs !== opened.mtimeMs || after.ctimeMs !== opened.ctimeMs) throw failure('GENERATION_CONFLICT', 'generation changed during read')
      return raw
    } finally { await handle.close() }
  }
  const suffix = randomBytes(16).toString('hex')
  const candidate = path + '.' + suffix + '.tmp', captured = path + '.' + suffix + '.captured'
  let staged = false, displaced = false, attempted = false, published = false
  try {
    await verifyDirectory()
    if (expected === null) await assertNoPendingGeneration({ path, fs })
    if (await read(path) !== expected) throw failure('GENERATION_CONFLICT', 'generation changed before publication')
    await fs.writeFile(candidate, content, { encoding: 'utf8', flag: 'wx', mode: 0o600 }); staged = true
    await verifyDirectory()
    if (expected !== null) {
      await fs.rename(path, captured); displaced = true
      if (await read(captured) !== expected) throw failure('GENERATION_CONFLICT', 'captured generation differs from expected bytes')
    }
    await verifyDirectory(); attempted = true
    try { await fs.link(candidate, path) }
    catch (error) { if (error.code === 'EEXIST') throw failure('GENERATION_CONFLICT', 'another generation already owns the canonical name', error); throw error }
    published = true
    if (displaced) await fs.unlink(captured).catch(() => {})
    return { published: true }
  } catch (error) {
    if (displaced && !published) {
      try { await verifyDirectory(); await fs.link(captured, path) }
      catch (restoreError) { if (restoreError.code !== 'EEXIST') error.recoveryError = restoreError.code || 'IO_ERROR' }
    }
    if (staged && (displaced || attempted)) error.recovery = { candidate, ...(displaced ? { captured } : {}) }
    throw error
  } finally {
    if (staged && (published || (!displaced && !attempted))) await fs.unlink(candidate).catch(() => {})
  }
}
