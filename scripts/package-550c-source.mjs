import { createHash } from 'node:crypto'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'

const ARCHIVE = 'assets/550c-source.json.gz'
const VENDOR = 'assets/550c-upstream'
const MAX_SOURCE_JSON = 16 * 1024 * 1024
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

function checkedFiles(provenance) {
  const files = provenance?.files
  if (typeof provenance?.upstream?.commit !== 'string' || !Array.isArray(files) || files.length !== 86) throw new Error('550C source provenance drift')
  const paths = new Set()
  for (const file of files) {
    if (typeof file.path !== 'string' || !file.path || /[\\:\x00]/.test(file.path) || file.path.split('/').some(part => !part || part === '.' || part === '..') || paths.has(file.path)) throw new Error('550C source provenance path invalid')
    if (!Number.isSafeInteger(file.bytes) || file.bytes < 0 || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('550C source provenance integrity invalid')
    paths.add(file.path)
  }
  return files.slice().sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
}

/** Archive all original files, including names npm always filters. No clock,
 * filesystem metadata, generated artifacts or platform path separators enter it. */
export async function create550cSourceArchive(root = resolve(import.meta.dirname, '..')) {
  const provenance = JSON.parse(await readFile(resolve(root, VENDOR, 'nexus-provenance.json'), 'utf8'))
  const files = []
  for (const file of checkedFiles(provenance)) {
    const bytes = await readFile(resolve(root, VENDOR, file.path))
    if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256) throw new Error('550C vendored bytes changed: ' + file.path)
    files.push({ path: file.path, data: bytes.toString('base64') })
  }
  const json = JSON.stringify({ schemaVersion: 1, upstreamCommit: provenance.upstream.commit, files }) + '\n'
  if (Buffer.byteLength(json) > MAX_SOURCE_JSON) throw new Error('550C source archive exceeds size bound')
  const archive = gzipSync(Buffer.from(json), { level: 9 })
  archive[9] = 255 // A fixed unknown-OS byte avoids platform-specific gzip headers.
  return archive
}

/** Recover absent originals only. Validate the complete archive before writing;
 * existing files stay under build550c's original 86-file byte/SHA256 gate. */
export async function restore550cSource(root, provenance) {
  const expected = checkedFiles(provenance)
  const missing = new Set()
  for (const file of expected) {
    try { await access(resolve(root, VENDOR, file.path)) }
    catch (error) { if (error.code === 'ENOENT') missing.add(file.path); else throw error }
  }
  if (!missing.size) return { restored: 0 }
  const bytes = await readFile(resolve(root, ARCHIVE))
  let archive
  try { archive = JSON.parse(gunzipSync(bytes, { maxOutputLength: MAX_SOURCE_JSON }).toString('utf8')) }
  catch (cause) { throw new Error('550C source archive integrity: unreadable payload', { cause }) }
  if (archive?.schemaVersion !== 1 || archive.upstreamCommit !== provenance.upstream.commit || !Array.isArray(archive.files) || archive.files.length !== expected.length) throw new Error('550C source archive integrity: provenance mismatch')
  const records = new Map()
  const allowed = new Map(expected.map(file => [file.path, file]))
  for (const record of archive.files) {
    const file = allowed.get(record?.path)
    if (!file || records.has(record.path) || typeof record.data !== 'string') throw new Error('550C source archive integrity: path list mismatch')
    const contents = Buffer.from(record.data, 'base64')
    if (contents.toString('base64') !== record.data || contents.length !== file.bytes || sha256(contents) !== file.sha256) throw new Error('550C source archive integrity: ' + file.path)
    records.set(record.path, contents)
  }
  let restored = 0
  for (const path of missing) {
    const target = resolve(root, VENDOR, path)
    await mkdir(dirname(target), { recursive: true })
    try { await writeFile(target, records.get(path), { flag: 'wx' }); restored++ }
    catch (error) { if (error.code !== 'EEXIST') throw error }
  }
  return { restored }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const archive = await create550cSourceArchive()
  await writeFile(resolve(import.meta.dirname, '..', ARCHIVE), archive)
  console.log(JSON.stringify({ path: ARCHIVE, bytes: archive.length, verifiedFiles: 86 }))
}
