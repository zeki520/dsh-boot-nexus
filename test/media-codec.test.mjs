import test from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAssetRepository } from '../src/host/asset-repository.js'
let probeMediaCodec
try { ({ probeMediaCodec } = await import('../src/host/media-codec.js')) } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
function box(type, ...children) { const data = Buffer.concat(children), h = Buffer.alloc(8); h.writeUInt32BE(data.length + 8); h.write(type, 4); return Buffer.concat([h, data]) }
function movie(codec, handler = 'vide') { const visual = Buffer.alloc(78); const count = Buffer.alloc(8); count.writeUInt32BE(1, 4); const hdlr = handler ? [box('hdlr', Buffer.concat([Buffer.alloc(8), Buffer.from(handler), Buffer.alloc(12)]))] : []; return Buffer.concat([box('ftyp', Buffer.from('isom0000')), box('mdat', Buffer.from('not codec av01 hvc1')), box('moov', box('trak', box('mdia', ...hdlr, box('minf', box('stbl', box('stsd', count, box(codec, visual)))))))]) }
function ebml(id, data) { assert.ok(data.length < 127); return Buffer.concat([Buffer.from(id, 'hex'), Buffer.from([128 + data.length]), data]) }
function webm(codec, type = 1) { return Buffer.concat([ebml('1a45dfa3', ebml('4282', Buffer.from('webm'))), ebml('18538067', ebml('1654ae6b', ebml('ae', Buffer.concat([ebml('83', Buffer.from([type])), ebml('86', Buffer.from(codec))]))))]) }
async function probe(bytes, counters = {}) {
  assert.equal(typeof probeMediaCodec, 'function', 'bounded codec metadata seam must exist')
  return probeMediaCodec({ size: bytes.length, read: async (offset, length) => { counters.bytes = (counters.bytes || 0) + length; counters.calls = (counters.calls || 0) + 1; assert.ok(length <= 65536); return bytes.subarray(offset, offset + length) } })
}
test('codec metadata reads structural declarations rather than a filename or payload substring', async () => {
  assert.deepEqual(await probe(PNG), { codec: 'PNG', codecSource: 'image-header' })
  for (const [entry, label] of [['av01', 'AV1'], ['avc1', 'H.264'], ['hvc1', 'HEVC'], ['vp09', 'VP9']]) assert.deepEqual(await probe(movie(entry)), { codec: label, codecSource: 'mp4-stsd' })
  assert.deepEqual(await probe(box('mdat', Buffer.from('av01 hvc1 V_AV1'))), { codec: null, codecSource: 'unknown' })
})
test('WebM track metadata requires the real video TrackEntry and CodecID', async () => {
  for (const [id, label] of [['V_AV1', 'AV1'], ['V_VP9', 'VP9'], ['V_VP8', 'VP8']]) assert.deepEqual(await probe(webm(id)), { codec: label, codecSource: 'webm-track' })
  assert.deepEqual(await probe(webm('V_AV1', 2)), { codec: null, codecSource: 'unknown' })
})
test('malformed, truncated and hostile-sized metadata stays unknown under explicit read and iteration bounds', async () => {
  for (const bytes of [Buffer.alloc(0), Buffer.from('av01'), movie('av01').subarray(0, 40), Buffer.from('000000016d6f6f76ffffffffffffffff', 'hex'), webm('V_FUTURE')]) assert.deepEqual(await probe(bytes), { codec: null, codecSource: 'unknown' })
  const counters = {}, many = Buffer.concat(Array.from({ length: 2000 }, () => box('free')))
  assert.deepEqual(await probe(many, counters), { codec: null, codecSource: 'unknown' })
  assert.ok(counters.bytes <= 65536, 'total file bytes read must stay bounded')
  assert.ok(counters.calls <= 1025, 'empty boxes must never create an unbounded traversal')
  assert.deepEqual(await probeMediaCodec({ size: 100, read: async () => { throw Object.assign(new Error('read fault'), { code: 'EIO' }) } }), { codec: null, codecSource: 'unknown' })
})
test('MP4 metadata can seek over a large payload without reading it', async () => {
  assert.equal(typeof probeMediaCodec, 'function')
  const tail = movie('av01').subarray(16 + box('mdat', Buffer.from('not codec av01 hvc1')).length), start = 100000008, size = start + tail.length, head = Buffer.alloc(8)
  head.writeUInt32BE(start); head.write('mdat', 4)
  let requested = 0
  const result = await probeMediaCodec({ size, read: async (offset, length) => { requested += length; if (offset >= start) return tail.subarray(offset - start, offset - start + length); const out = Buffer.alloc(length); head.copy(out, 0, offset, Math.min(8, offset + length)); return out } })
  assert.deepEqual(result, { codec: 'AV1', codecSource: 'mp4-stsd' }); assert.ok(requested < 4096)
})
test('real repository publishes fresh local codec metadata without persisting it or changing stable IDs', async t => {
  const root = await fs.mkdtemp(join(tmpdir(), 'nexus-codec-')); t.after(() => fs.rm(root, { recursive: true, force: true }))
  await fs.mkdir(join(root, 'clips')); await fs.mkdir(join(root, 'savers')); await fs.writeFile(join(root, 'clips', 'sample.mp4'), movie('av01'))
  const repo = await createAssetRepository({ root }), first = repo.list().clips[0], saved = await fs.readFile(join(root, '.nexus-assets.json'), 'utf8')
  assert.equal(first.codec, 'AV1'); assert.equal(first.codecSource, 'mp4-stsd'); assert.equal(repo.plan.clips[0].codec, 'AV1')
  await fs.writeFile(join(root, 'clips', 'sample.mp4'), movie('avc1')); await repo.rescan()
  assert.equal(repo.list().clips[0].codec, 'H.264'); assert.equal(repo.list().clips[0].id, first.id)
  assert.equal(saved.includes('codec'), false); assert.equal((await fs.readFile(join(root, '.nexus-assets.json'), 'utf8')).includes('codec'), false)
  assert.equal(JSON.stringify(repo.list()).includes(root), false)
})

test('unknown WebM CodecIDs never resolve inherited object properties', async () => {
  for (const id of ['constructor', 'toString', 'valueOf', '__proto__']) {
    assert.deepEqual(await probe(webm(id)), { codec: null, codecSource: 'unknown' }, id)
  }
})
test('bundled H.264 and 4K AV1 declarations are read from real containers with bounded bytes', async () => {
  for (const [path, codec] of [
    ['../assets/media/clips/1.mp4', 'H.264'],
    ['../assets/suite/templates/whale-girl-scan-4k/assets/whale-girl-scan-4k.mp4', 'AV1'],
  ]) {
    const handle = await fs.open(new URL(path, import.meta.url), 'r')
    try {
      const before = await handle.stat(); let bytes = 0
      const result = await probeMediaCodec({ size: before.size, read: async (offset, length) => {
        bytes += length; const data = Buffer.alloc(length)
        const { bytesRead } = await handle.read(data, 0, length, offset)
        return data.subarray(0, bytesRead)
      } })
      assert.deepEqual(result, { codec, codecSource: 'mp4-stsd' })
      assert.ok(bytes < 8192, 'metadata never reads the video payload')
      const after = await handle.stat()
      assert.equal(after.size, before.size); assert.equal(after.mtimeMs, before.mtimeMs)
    } finally { await handle.close() }
  }
})

test('a hostile codec declaration remains a JSON-safe inventory entry without rewriting its source', async t => {
  const root = await fs.mkdtemp(join(tmpdir(), 'nexus-codec-key-')); t.after(() => fs.rm(root, { recursive: true, force: true }))
  await fs.mkdir(join(root, 'clips')); await fs.mkdir(join(root, 'savers'))
  const path = join(root, 'clips', 'sample.webm'), bytes = webm('constructor')
  await fs.writeFile(path, bytes)
  const repo = await createAssetRepository({ root })
  assert.deepEqual({ codec: repo.list().clips[0].codec, codecSource: repo.list().clips[0].codecSource }, { codec: null, codecSource: 'unknown' })
  assert.deepEqual(await fs.readFile(path), bytes)
})
test('codec read failure closes its verified handle and leaves the inventory usable', async t => {
  const root = await fs.mkdtemp(join(tmpdir(), 'nexus-codec-eio-')); t.after(() => fs.rm(root, { recursive: true, force: true }))
  await fs.mkdir(join(root, 'clips')); await fs.mkdir(join(root, 'savers'))
  const path = join(root, 'clips', 'sample.mp4'), bytes = movie('av01'); await fs.writeFile(path, bytes)
  let reads = 0, closed = 0
  const io = { ...fs, open: async (target, ...args) => {
    const h = await fs.open(target, ...args)
    if (target !== path) return h
    return { stat: () => h.stat(), read: async () => { reads++; throw Object.assign(new Error('metadata EIO'), { code: 'EIO' }) }, close: async () => { closed++; await h.close() } }
  } }
  const repo = await createAssetRepository({ root, fs: io })
  assert.equal(reads, 1); assert.equal(closed, 1)
  assert.equal(repo.list().clips[0].codec, null); assert.equal(repo.list().clips[0].status, 'available')
  assert.deepEqual(await fs.readFile(path), bytes)
})
test('path replacement during codec reads never publishes metadata from the displaced handle', async t => {
  const root = await fs.mkdtemp(join(tmpdir(), 'nexus-codec-race-')); t.after(() => fs.rm(root, { recursive: true, force: true }))
  await fs.mkdir(join(root, 'clips')); await fs.mkdir(join(root, 'savers'))
  const path = join(root, 'clips', 'sample.mp4'); await fs.writeFile(path, movie('av01'))
  let fired = false, closed = 0
  const io = { ...fs, open: async (target, ...args) => {
    const h = await fs.open(target, ...args)
    if (target !== path) return h
    return { stat: () => h.stat(), read: async (...parts) => {
      if (!fired) { fired = true; await fs.rename(path, path + '.held'); await fs.writeFile(path, movie('avc1')) }
      return h.read(...parts)
    }, close: async () => { closed++; await h.close() } }
  } }
  const repo = await createAssetRepository({ root, fs: io })
  assert.equal(fired, true); assert.equal(closed, 1); assert.equal(repo.list().clips[0].codec, null)
  const id = repo.list().clips[0].id
  await repo.rescan(); assert.equal(repo.list().clips[0].codec, 'H.264'); assert.equal(repo.list().clips[0].id, id)
  assert.equal(closed, 2)
})

test('codec identifiers preserve their exact bytes instead of masking the high bit', async () => {
  const mp4 = movie('av01'); mp4[mp4.lastIndexOf(Buffer.from('av01'))] |= 128
  const mkv = webm('V_AV1'); mkv[mkv.lastIndexOf(Buffer.from('V_AV1'))] |= 128
  assert.deepEqual(await probe(mp4), { codec: null, codecSource: 'unknown' })
  assert.deepEqual(await probe(mkv), { codec: null, codecSource: 'unknown' })
})
test('an MP4 codec declaration belongs to a verified video media handler', async () => {
  for (const handler of ['soun', 'meta', null]) assert.deepEqual(await probe(movie('av01', handler)), { codec: null, codecSource: 'unknown' })
  assert.deepEqual(await probe(movie('av01', 'vide')), { codec: 'AV1', codecSource: 'mp4-stsd' })
})

test('MP4 ignores audio declarations while accepting a video handler placed after stsd', async () => {
  const audio = movie('av01', 'soun')
  const video = movie('avc1', 'vide')
  const media = (bytes) => { const start = bytes.indexOf(Buffer.from('moov')) - 4; return bytes.subarray(start) }
  const track = (handler, codec, handlerLast) => {
    const count = Buffer.alloc(8); count.writeUInt32BE(1, 4)
    const stsd = box('stsd', count, box(codec, Buffer.alloc(78)))
    const hdlr = box('hdlr', Buffer.concat([Buffer.alloc(8), Buffer.from(handler), Buffer.alloc(12)]))
    const minf = box('minf', box('stbl', stsd))
    return box('trak', box('mdia', ...(handlerLast ? [minf, hdlr] : [hdlr, minf])))
  }
  const combined = Buffer.concat([box('ftyp', Buffer.from('isom0000')), box('mdat', Buffer.from('not codec av01')), box('moov', track('soun', 'av01', false), track('vide', 'avc1', true))])
  assert.ok(audio.length && video.length)
  assert.deepEqual(await probe(combined), { codec: 'H.264', codecSource: 'mp4-stsd' })
  assert.deepEqual(await probe(media(audio)), { codec: null, codecSource: 'unknown' })
})
test('WebP RIFF declarations validate all chunks and odd-byte padding', async () => {
  const make = (size, declared = 12) => { const bytes = Buffer.alloc(size); bytes.write('RIFF'); bytes.writeUInt32LE(declared,4); bytes.write('WEBP',8); bytes.write('JUNK',12); bytes.writeUInt32LE(1,16); bytes[20]=7; bytes[21]=0; bytes.write('VP8 ',22); bytes.writeUInt32LE(10,26); return bytes }
  assert.deepEqual(await probe(make(40,32)), { codec:'VP8',codecSource:'image-header' })
  assert.deepEqual(await probe(make(40,31)), { codec:null,codecSource:'unknown' })
  assert.deepEqual(await probe(make(35,40)), { codec:null,codecSource:'unknown' })
})

test('WebP chunk declarations remain inside the declared RIFF parent span', async () => {
  const make = end => { const bytes = Buffer.alloc(30); bytes.write('RIFF'); bytes.writeUInt32LE(end - 8, 4); bytes.write('WEBP', 8); bytes.write('VP8 ', 12); bytes.writeUInt32LE(10, 16); return bytes }
  assert.deepEqual(await probe(make(30)), { codec: 'VP8', codecSource: 'image-header' })
  for (const end of [20, 100]) assert.deepEqual(await probe(make(end)), { codec: null, codecSource: 'unknown' })
})



