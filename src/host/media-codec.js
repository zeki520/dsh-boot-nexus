/** Structural codec declarations only, never a promise of browser/hardware decode.
 * At most 64 KiB, 512 container elements and eight nested levels per file.
 * The caller supplies position reads on its already verified regular-file handle.
 */
export async function probeMediaCodec({ size, read } = {}) {
  const unknown = { codec: null, codecSource: 'unknown' }
  if (!Number.isSafeInteger(size) || size <= 0 || typeof read !== 'function') return unknown
  let bytes = 0, elements = 0
  const found = (codec, codecSource) => ({ codec, codecSource })
  async function take(offset, length) {
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || length < 0 || offset < 0 || offset + length > size || bytes + length > 65536) throw new Error('metadata read bound')
    bytes += length
    const data = await read(offset, length)
    if (!(data instanceof Uint8Array) || data.length !== length) throw new Error('short metadata read')
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  }
  function step(depth) { if (++elements > 512 || depth > 8) throw new Error('metadata traversal bound') }
  const mp4Names = { av01: 'AV1', avc1: 'H.264', avc3: 'H.264', hvc1: 'HEVC', hev1: 'HEVC', vp09: 'VP9', vp08: 'VP8', mp4v: 'MPEG-4 Visual' }
  async function mp4Box(offset, end, depth) {
    step(depth)
    if (end - offset < 8) throw new Error('short box')
    const h = await take(offset, 8), type = h.toString('latin1', 4, 8)
    let length = h.readUInt32BE(), header = 8
    if (length === 1) { const wide = (await take(offset + 8, 8)).readBigUInt64BE(); if (wide > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('large box'); length = Number(wide); header = 16 }
    if (length === 0) length = end - offset
    if (length < header || offset + length > end) throw new Error('invalid box span')
    return { type, start: offset + header, end: offset + length }
  }
  async function hasVideoHandler(start, end, depth) {
    for (let at = start; at < end;) {
      const box = await mp4Box(at, end, depth)
      if (box.type === 'hdlr') {
        if (box.end - box.start < 12) return false
        return (await take(box.start + 8, 4)).toString('latin1') === 'vide'
      }
      at = box.end
    }
    return false
  }
  async function mp4Range(start, end, depth, chain = []) {
    for (let offset = start; offset < end;) {
      const box = await mp4Box(offset, end, depth)
      const wanted = ['moov', 'trak', 'mdia', 'minf', 'stbl']
      if (box.type === wanted[chain.length]) {
        if (box.type === 'mdia' && !await hasVideoHandler(box.start, box.end, depth + 1)) { offset = box.end; continue }
        const result = await mp4Range(box.start, box.end, depth + 1, [...chain, box.type]); if (result) return result
      } else if (box.type === 'stsd' && chain.length === 5) {
        if (box.end - box.start < 8) throw new Error('short stsd')
        const count = (await take(box.start, 8)).readUInt32BE(4)
        if (count > 512) throw new Error('sample count bound')
        let at = box.start + 8
        for (let i = 0; i < count; i++) {
          const sample = await mp4Box(at, box.end, depth + 1)
          if (mp4Names[sample.type] && sample.end - sample.start >= 78) return found(mp4Names[sample.type], 'mp4-stsd')
          at = sample.end
        }
      }
      offset = box.end
    }
    return null
  }
  async function vint(offset, end, isId) {
    if (offset >= end) throw new Error('short EBML')
    const first = (await take(offset, 1))[0]
    let length = 1, mask = 128
    while (length <= 8 && !(first & mask)) { length++; mask >>= 1 }
    if (length > (isId ? 4 : 8) || offset + length > end) throw new Error('bad EBML integer')
    const tail = length > 1 ? await take(offset + 1, length - 1) : Buffer.alloc(0)
    let value = BigInt(isId ? first : first & (mask - 1))
    for (const byte of tail) value = value * 256n + BigInt(byte)
    const unspecified = !isId && value === (1n << BigInt(7 * length)) - 1n
    if (!unspecified && value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('large EBML integer')
    return { value: unspecified ? null : Number(value), length }
  }
  async function ebmlRange(start, end, depth, parent = 0) {
    let type = null, codec = null
    for (let offset = start; offset < end;) {
      step(depth)
      const id = await vint(offset, end, true), length = await vint(offset + id.length, end, false)
      const body = offset + id.length + length.length
      if (length.value === null && id.value !== 0x18538067) throw new Error('unknown element size')
      const stop = length.value === null ? end : body + length.value
      if (stop > end || stop < body) throw new Error('invalid EBML span')
      if ((parent === 0 && id.value === 0x18538067) || (parent === 0x18538067 && id.value === 0x1654ae6b) || (parent === 0x1654ae6b && id.value === 0xae)) {
        const result = await ebmlRange(body, stop, depth + 1, id.value); if (result) return result
      } else if (parent === 0xae && id.value === 0x83 && stop - body === 1) type = (await take(body, 1))[0]
      else if (parent === 0xae && id.value === 0x86 && stop - body <= 64) codec = (await take(body, stop - body)).toString('latin1')
      offset = stop
    }
    const names = { V_AV1: 'AV1', V_VP9: 'VP9', V_VP8: 'VP8', 'V_MPEG4/ISO/AVC': 'H.264', 'V_MPEGH/ISO/HEVC': 'HEVC' }
    const label = Object.hasOwn(names, codec) ? names[codec] : null
    return parent === 0xae && type === 1 && typeof label === 'string' ? found(label, 'webm-track') : null
  }
  try {
    const head = await take(0, Math.min(32, size))
    if (head.length >= 24 && head.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && head.toString('latin1',12,16) === 'IHDR' && head.readUInt32BE(16) > 0 && head.readUInt32BE(20) > 0) return found('PNG', 'image-header')
    if (head.length >= 10 && /^GIF8[79]a$/.test(head.toString('latin1',0,6)) && head.readUInt16LE(6) > 0 && head.readUInt16LE(8) > 0) return found('GIF', 'image-header')
    if (head.length >= 16 && head.toString('latin1',0,4) === 'RIFF' && head.toString('latin1',8,12) === 'WEBP') {
      const parentEnd = head.readUInt32LE(4) + 8
      if (parentEnd < 12 || parentEnd > size) return unknown
      let at = 12
      while (at + 8 <= parentEnd) {
        step(0); const part = await take(at, 8), length = part.readUInt32LE(4), end = at + 8 + length
        if (end + length % 2 > parentEnd) throw new Error('invalid WebP span')
        if (part.toString('latin1',0,4) === 'VP8 ' && length >= 10) return found('VP8', 'image-header')
        if (part.toString('latin1',0,4) === 'VP8L' && length >= 5) return found('WebP Lossless', 'image-header')
        at = end + length % 2
      }
      return unknown
    }
    if (head.length >= 3 && head[0] === 255 && head[1] === 216 && head[2] === 255) {
      let at = 2
      while (at + 4 <= size) {
        step(0); const h = await take(at, 4), marker = h[1], length = h.readUInt16BE(2)
        if (h[0] !== 255 || length < 2 || at + 2 + length > size || marker === 218 || marker === 217) return unknown
        if ([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker) && length >= 8) return found('JPEG', 'image-header')
        at += 2 + length
      }
      return unknown
    }
    if (head.length >= 4 && head.readUInt32BE() === 0x1a45dfa3) return await ebmlRange(0, size, 0) || unknown
    if (head.length >= 8 && ['ftyp','moov','mdat','wide','free'].includes(head.toString('latin1',4,8))) return await mp4Range(0, size, 0) || unknown
  } catch { /* Missing, malformed and bounded-out metadata stays explicitly unknown. */ }
  return unknown
}
