import fsp from 'node:fs/promises'
import { publishGeneration, assertNoPendingGeneration } from './generation-publication.js'
import { probeMediaCodec } from './media-codec.js'
import { constants } from 'node:fs'
import { resolve, parse, sep, join, dirname, extname, basename } from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { mimeOf, kindOf, safeId } from './assets.js'

const POOLS = ['clips', 'savers']
const MARKER = '.nexus-assets.json'
export const MEDIA_LIMITS = Object.freeze({ fileBytes: 512 * 1024 * 1024, poolFiles: 500, totalBytes: 4 * 1024 * 1024 * 1024 })
const fail = (code, status, message) => Object.assign(new Error(message), { code, status })
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
// Identity follows the exact enumerated disk name; normalization variants may coexist.
const keyOf = (pool, name) => pool + '/' + name

function validName(value) {
  if (typeof value !== 'string' || !value || value.length > 180 || value.startsWith('.') || /[\/\\:\x00-\x1f<>"|?*]/.test(value) || /[. ]$/.test(value)) return false
  return !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value)
}

/** Inspect every ancestor instead of following a linked pool, junction or leaf. */
export async function ensureMediaDirectory(path, { fs = fsp, create = false } = {}) {
  const absolute = resolve(path)
  const root = parse(absolute).root
  let cursor = root
  for (const part of ['', ...absolute.slice(root.length).split(sep).filter(Boolean)]) {
    if (part) cursor = join(cursor, part)
    let st
    try { st = await fs.lstat(cursor) }
    catch (error) {
      if (error.code !== 'ENOENT' || !create) throw fail('MEDIA_PATH_BLOCKED', 423, 'media directory is missing or unreadable')
      try { await fs.mkdir(cursor, { mode: 0o700 }) } catch (e) { if (e.code !== 'EEXIST') throw e }
      st = await fs.lstat(cursor)
    }
    if (st.isSymbolicLink() || !st.isDirectory()) throw fail('MEDIA_PATH_BLOCKED', 423, 'media directory contains a linked or non-directory component')
  }
  return absolute
}

async function regularFile(path, fs) {
  await ensureMediaDirectory(dirname(path), { fs })
  const st = await fs.lstat(path)
  if (st.isSymbolicLink() || !st.isFile()) throw fail('MEDIA_PATH_BLOCKED', 423, 'media file is linked or not regular')
  return st
}

function matchesType(name, bytes) {
  const ext = extname(name).toLowerCase()
  if (ext === '.png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  if (ext === '.jpg' || ext === '.jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (ext === '.gif') return /^GIF8[79]a$/.test(bytes.subarray(0, 6).toString('ascii'))
  if (ext === '.webp') return bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  if (ext === '.webm') return bytes.subarray(0, 4).equals(Buffer.from([26, 69, 223, 163]))
  if (['.mp4', '.m4v', '.mov', '.avif'].includes(ext)) {
    const type = bytes.subarray(4, 8).toString('ascii')
    if (ext === '.avif') return type === 'ftyp' && /avif|avis/.test(bytes.subarray(8).toString('ascii'))
    return type === 'ftyp' || (ext === '.mov' && ['wide', 'mdat', 'moov'].includes(type))
  }
  return false
}

/** A shared plan is updated in place; public inventory never contains absolute paths. */
export async function createAssetRepository({ root, fs = fsp, limits: requested = {}, urlFor = () => '', now = Date.now, importIdleMs = 30000 } = {}) {
  const idleMs = Number.isFinite(importIdleMs) ? Math.max(1, Math.min(30000, importIdleMs)) : 30000
  const limits = Object.fromEntries(Object.entries(MEDIA_LIMITS).map(([key, cap]) => [key, Number.isSafeInteger(requested[key]) && requested[key] > 0 ? Math.min(cap, requested[key]) : cap]))
  root = resolve(root)
  const marker = join(root, MARKER)
  const records = new Map()
  const plan = { clips: [], savers: [] }
  let view = { ok: true, clips: [], savers: [], limits, warnings: [], totals: { files: 0, bytes: 0 }, generation: 0 }
  let blocked = false, recoveryPending = false, initial = true, markerRevision = null, queue = Promise.resolve()
  const warnings = new Set()
  const pendingHashes = new Map()
  const warn = (message) => warnings.add(message)

  const codecCache = new Map()
  const unknownCodec = () => ({ codec: null, codecSource: 'unknown' })
  async function codecFor(path, before) {
    let handle
    try {
      const stamp = [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs].join(':')
      const cached = codecCache.get(path)
      if (cached?.stamp === stamp) return cached.value
      handle = await fs.open(path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
      const opened = await handle.stat(), current = await regularFile(path, fs)
      const same = st => st.isFile() && !st.isSymbolicLink?.() && [st.dev, st.ino, st.size, st.mtimeMs, st.ctimeMs].join(':') === stamp
      if (!same(opened) || !same(current)) return unknownCodec()
      const value = await probeMediaCodec({ size: opened.size, read: async (offset, length) => {
        const buffer = Buffer.alloc(length), result = await handle.read(buffer, 0, length, offset)
        return buffer.subarray(0, result.bytesRead)
      } })
      if (!same(await handle.stat()) || !same(await regularFile(path, fs))) return unknownCodec()
      if (codecCache.size >= 1000) codecCache.delete(codecCache.keys().next().value)
      codecCache.set(path, { stamp, value })
      return value
    } catch { return unknownCodec() }
    finally { if (handle) await handle.close().catch(() => {}) }
  }

  async function readMarker() {
    try {
      const st = await regularFile(marker, fs)
      if (st.size > 1024 * 1024) throw fail('MEDIA_REGISTRY_BLOCKED', 423, 'media registry is too large')
      return await fs.readFile(marker, 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      try { await assertNoPendingGeneration({ path: marker, fs }) }
      catch (pending) { recoveryPending = true; throw pending }
      return null
    }
  }
  try {
    await ensureMediaDirectory(root, { fs, create: true })
    const raw = await readMarker()
    if (raw !== null) {
      markerRevision = digest(raw)
      const parsed = JSON.parse(raw)
      if (parsed?.version !== 1 || !Array.isArray(parsed.entries) || parsed.entries.length > 2000) throw new Error('unsupported media registry')
      const ids = new Set()
      for (const entry of parsed.entries) {
        if (!entry || !POOLS.includes(entry.pool) || !validName(entry.name) || !safeId(entry.id) || ids.has(entry.id) || records.has(keyOf(entry.pool, entry.name))) throw new Error('invalid media registry entry')
        ids.add(entry.id)
        records.set(keyOf(entry.pool, entry.name), { pool: entry.pool, name: entry.name, id: entry.id, size: entry.size, modifiedAt: entry.modifiedAt, sha256: undefined })
      }
      initial = false
    }
  } catch { blocked = true; warn('素材身份记录不可用，保留原文件并暂停导入。') }

  async function persist() {
    if (blocked) return
    const raw = await readMarker()
    if ((raw === null ? null : digest(raw)) !== markerRevision) {
      blocked = true
      throw fail('MEDIA_REGISTRY_BLOCKED', 423, 'media registry changed outside this session')
    }
    const content = JSON.stringify({ version: 1, entries: [...records.values()] }, null, 2) + '\n'
    if (records.size > 2000 || Buffer.byteLength(content) > 1024 * 1024) throw fail('MEDIA_REGISTRY_LIMIT', 413, 'media identity history reached its limit')
    if (raw === content) return
    await publishGeneration({ path: marker, content, expected: raw, fs, verifyDirectory: () => ensureMediaDirectory(root, { fs }) })
    markerRevision = digest(content)
  }

  async function scan({ strict = false } = {}) {
    if (recoveryPending) {
      plan.clips = []; plan.savers = []
      view = { ...view, clips: [], savers: [], warnings: [...warnings], importBlocked: true }
      return structuredClone(view)
    }
    const snapshot = { clips: [], savers: [] }
    const active = { clips: [], savers: [] }
    const totals = { files: 0, bytes: 0 }
    const used = new Set([...records.values()].map((r) => r.id))
    for (const pool of POOLS) {
      let names = [], pathBlocked = false
      try {
        await ensureMediaDirectory(join(root, pool), { fs, create: true })
        names = (await fs.readdir(join(root, pool))).filter((n) => !n.startsWith('.')).sort((a, b) => a.localeCompare(b))
      } catch { pathBlocked = true; warn(pool + ' 目录不可读或包含链接，未扫描目录外文件。') }
      if (names.length > limits.poolFiles) warn(pool + ' 超出单池扫描上限，额外原文件保留在原位。')
      const seen = new Set()
      let legacyOrdinal = 0
      for (const name of names.slice(0, limits.poolFiles)) {
        if (!validName(name)) { warn('存在不支持的素材文件名，原文件保留。'); continue }
        const path = join(root, pool, name)
        let st, status = 'available'
        try { st = await regularFile(path, fs) } catch { status = 'blocked' }
        if (st) { totals.files++; totals.bytes += st.size }
        const mime = mimeOf(name), kind = kindOf(mime)
        const supported = kind !== 'binary' && extname(name).toLowerCase() !== '.svg'
        if (!supported || (st && (st.size === 0 || st.size > limits.fileBytes))) status = 'unsupported'
        const key = keyOf(pool, name)
        let record = records.get(key)
        if (!record) {
          let id = initial && supported && st && st.size <= limits.fileBytes ? pool.slice(0, -1) + '-' + (++legacyOrdinal) : pool.slice(0, -1) + '-' + digest(key).slice(0, 16)
          while (used.has(id)) id += '-2'
          used.add(id)
          record = { id, name, pool }
          records.set(key, record)
        } else if (initial && supported && st && st.size <= limits.fileBytes) legacyOrdinal++
        if (st && (record.size !== st.size || record.modifiedAt !== st.mtimeMs)) record.sha256 = undefined
        if (st) { record.size = st.size; record.modifiedAt = st.mtimeMs }
        if (pendingHashes.has(key)) record.sha256 = pendingHashes.get(key)
        const codec = status === 'available' ? await codecFor(path, st) : unknownCodec()
        const entry = { id: record.id, name, pool, mime, kind, size: st?.size || 0, modifiedAt: st?.mtimeMs || null, status, ...codec, url: status === 'available' ? urlFor(record.id) : '' }
        const duplicate = record.sha256 && snapshot[pool].find((item) => records.get(keyOf(pool, item.name))?.sha256 === record.sha256)
        if (duplicate) entry.duplicateOf = duplicate.id
        snapshot[pool].push(entry)
        seen.add(key)
        if (status === 'available') active[pool].push({ ...entry, path })
      }
      for (const [key, record] of records) {
        if (record.pool === pool && !seen.has(key)) snapshot[pool].push({ id: record.id, name: record.name, pool, mime: mimeOf(record.name), kind: kindOf(mimeOf(record.name)), size: record.size || 0, modifiedAt: record.modifiedAt || null, status: pathBlocked ? 'blocked' : 'missing', url: '' })
      }
    }
    initial = false
    let persistError
    try { await persist() } catch (error) { persistError = error; blocked = true; warn('素材身份记录保存失败，暂停导入；现有素材与身份记录原件保留。') }
    plan.clips = active.clips
    plan.savers = active.savers
    view = { ok: true, ...snapshot, limits, warnings: [...warnings], totals, generation: view.generation + 1, importBlocked: blocked }
    if (strict && persistError) throw fail('MEDIA_REGISTRY_FAILED', 503, 'media identity commit failed; import was rolled back')
    return structuredClone(view)
  }

  const serialize = (fn) => { const next = queue.then(fn); queue = next.catch(() => {}); return next }
  await scan()

  async function hashEntry(entry) {
    const record = records.get(keyOf(entry.pool, entry.name))
    const st = await regularFile(entry.path, fs)
    const handle = await fs.open(entry.path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
    try {
      const opened = await handle.stat()
      const current = await regularFile(entry.path, fs)
      if (!opened.isFile() || opened.ino !== st.ino || opened.dev !== st.dev || opened.ino !== current.ino || opened.dev !== current.dev) throw fail('MEDIA_PATH_BLOCKED', 423, 'media changed during open')
      const hash = createHash('sha256')
      for await (const chunk of handle.createReadStream({ autoClose: false })) hash.update(chunk)
      const after = await handle.stat()
      const currentAfter = await regularFile(entry.path, fs)
      if (after.size !== opened.size || after.mtimeMs !== opened.mtimeMs || after.ctimeMs !== opened.ctimeMs || currentAfter.ino !== after.ino || currentAfter.dev !== after.dev) throw fail('MEDIA_PATH_BLOCKED', 423, 'media changed during hashing')
      const value = hash.digest('hex')
      if (record) record.sha256 = value
      return value
    } finally { await handle.close() }
  }

  async function importOne({ pool, name, source }) {
    if (!POOLS.includes(pool)) throw fail('MEDIA_POOL_INVALID', 422, 'unknown media pool')
    if (!validName(name)) throw fail('MEDIA_NAME_INVALID', 422, 'invalid media filename')
    const mime = mimeOf(name)
    if (mime === 'application/octet-stream' || extname(name).toLowerCase() === '.svg') throw fail('MEDIA_TYPE_UNSUPPORTED', 415, 'unsupported media type')
    await ensureMediaDirectory(join(root, pool), { fs })
    if (blocked) throw fail('MEDIA_REGISTRY_BLOCKED', 423, 'media registry requires recovery before import')
    await scan()
    if (blocked) throw fail('MEDIA_REGISTRY_BLOCKED', 423, 'media registry requires recovery before import')
    const dir = join(root, pool)
    const temp = join(dir, '.incoming-' + randomBytes(16).toString('hex'))
    let handle, size = 0, header = Buffer.alloc(0), publishedPath = null, publishedStat, priorRecords
    const iterator = source[Symbol.asyncIterator]()
    let sourceDone = false
    const started = now()
    const nextPart = async () => {
      let timer
      try {
        const remaining = 300000 - (now() - started)
        if (remaining <= 0) throw fail('MEDIA_IMPORT_TIMEOUT', 408, 'media import timed out')
        return await Promise.race([iterator.next(), new Promise((resolve, reject) => { timer = setTimeout(() => reject(fail('MEDIA_IMPORT_TIMEOUT', 408, 'media import timed out')), Math.min(idleMs, remaining)) })])
      } finally { clearTimeout(timer) }
    }
    const hash = createHash('sha256')
    try {
      handle = await fs.open(temp, 'wx', 0o600)
      for (;;) {
        const part = await nextPart()
        if (part.done) { sourceDone = true; break }
        const chunk = Buffer.isBuffer(part.value) ? part.value : Buffer.from(part.value)
        size += chunk.length
        if (size > limits.fileBytes) throw fail('MEDIA_FILE_LIMIT', 413, 'media file exceeds its byte limit')
        if (view.totals.bytes + size > limits.totalBytes) throw fail('MEDIA_TOTAL_LIMIT', 413, 'media library exceeds its byte limit')
        if (header.length < 64) header = Buffer.concat([header, chunk.subarray(0, 64 - header.length)])
        hash.update(chunk)
        await handle.writeFile(chunk)
      }
      if (!size || !matchesType(name, header)) throw fail('MEDIA_TYPE_MISMATCH', 415, 'media bytes do not match the selected file type')
      await handle.sync()
      await handle.close(); handle = null
      const sha256 = hash.digest('hex')
      for (const entry of plan[pool]) {
        if (entry.size === size && await hashEntry(entry) === sha256) return { ok: true, duplicate: true, asset: view[pool].find((x) => x.id === entry.id), library: structuredClone(view) }
      }
      if (view[pool].filter((x) => x.status !== 'missing').length >= limits.poolFiles) throw fail('MEDIA_COUNT_LIMIT', 413, 'media pool contains too many files')
      if (records.size >= 2000) throw fail('MEDIA_REGISTRY_LIMIT', 413, 'media identity history reached its limit')
      priorRecords = new Map([...records].map(([key, value]) => [key, { ...value }]))
      publishedStat = await fs.lstat(temp)
      let targetName = name
      const ext = extname(name), stem = basename(name, ext)
      for (let suffix = 1; suffix <= 1000; suffix++) {
        await ensureMediaDirectory(dir, { fs })
        try { await fs.link(temp, join(dir, targetName)); publishedPath = join(dir, targetName); break }
        catch (error) {
          if (error.code !== 'EEXIST') throw error
          if (suffix === 1000) throw fail('MEDIA_NAME_CONFLICT', 409, 'media filename collision limit reached')
          targetName = stem.slice(0, 160) + ' (' + (suffix + 1) + ')' + ext
        }
      }
      pendingHashes.set(keyOf(pool, targetName), sha256)
      const library = await scan({ strict: true })
      pendingHashes.delete(keyOf(pool, targetName))
      publishedPath = null
      return { ok: true, duplicate: false, asset: library[pool].find((x) => keyOf(pool, x.name) === keyOf(pool, targetName)), library }
    } catch (error) {
      if (publishedPath) {
        try {
          await ensureMediaDirectory(dir, { fs })
          const current = await fs.lstat(publishedPath)
          if (!current.isSymbolicLink() && current.ino === publishedStat.ino && current.dev === publishedStat.dev) await fs.unlink(publishedPath)
          else warn('导入后路径已被外部修改，保留该文件供人工核对。')
        } catch { warn('导入回收未完成，原文件保留供人工核对。') }
        records.clear()
        for (const [key, record] of priorRecords) records.set(key, record)
        pendingHashes.clear()
        await scan()
      }
      throw error
    } finally {
      if (!sourceDone && iterator.return) Promise.resolve(iterator.return()).catch(() => {})
      if (handle) await handle.close().catch(() => {})
      await fs.unlink(temp).catch(() => {})
    }
  }

  return { plan, list: () => structuredClone(view), rescan: () => serialize(scan), import: (input) => serialize(() => importOne(input)) }
}
