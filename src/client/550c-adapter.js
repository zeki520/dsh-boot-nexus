/**
 * Boot Nexus owns activation; this adapter never mounts while constructed.
 * React, storage and ctx are the real objects supplied by the host. Playback
 * stays inside the outer engine iframe, which the owner destroys at teardown.
 */
/** Owned v2 storage: legacy values are read-only inputs; every new mutation uses
 * the same origin Web Lock. Capacity is relative to the final admission snapshot,
 * not a global atomic guarantee against non-cooperating legacy writers.
 */
function createNexus550cMusicStorage(raw, native) {
  const root = native.keys.index.slice(0, -'index'.length), prefix = root + 'nexus:v2:', stateKey = prefix + 'state', dataPrefix = prefix + 'data:'
  const format = 'nexus-550c-music-owned/v2', audioFormat = 'nexus-550c-audio/v2', preferences = ['current', 'enabled', 'volume', 'fade']
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key)
  const parse = value => { try { return JSON.parse(value) } catch (_) { return null } }
  const empty = () => ({ format, revision: 0, tracks: [], renames: {}, removed: {}, prefs: {} })
  const keys = () => {
    if (typeof raw.key !== 'function' || typeof raw.length !== 'number') throw new Error('550C music mutation requires enumerable Storage')
    const result = [], seen = new Set(), count = raw.length; for (let index = 0; index < count; index++) { const key = raw.key(index); if (typeof key !== 'string' || seen.has(key)) throw new Error('550C Storage enumeration is incomplete'); result.push(key); seen.add(key) }
    if (raw.length !== count) throw new Error('550C Storage enumeration changed during the snapshot')
    return result
  }
  const validTrack = track => object(track) && typeof track.id === 'string' && track.id.startsWith('nxs-') && typeof track.name === 'string' && typeof track.mime === 'string' && Number.isSafeInteger(track.bytes) && track.bytes > 0 && track.bytes <= native.bgmCapBytes && Number.isFinite(track.duration) && track.duration > 0 && Number.isFinite(track.createdAt) && /^[a-f0-9]{64}$/.test(track.fingerprint)
  function state(strict = false) {
    const value = raw.getItem(stateKey)
    if (value === null) return empty()
    const result = parse(value)
    const valid = object(result) && result.format === format && Number.isSafeInteger(result.revision) && result.revision >= 0 && Array.isArray(result.tracks) && result.tracks.every(validTrack) && new Set(result.tracks.map(track => track.id)).size === result.tracks.length && object(result.renames) && object(result.removed) && object(result.prefs) && Object.values(result.renames).every(item => object(item) && typeof item.base === 'string' && typeof item.name === 'string') && Object.values(result.removed).every(item => typeof item === 'string') && Object.entries(result.prefs).every(([name, item]) => preferences.includes(name) && object(item) && (item.base === null || typeof item.base === 'string') && (item.value === null || typeof item.value === 'string'))
    if (valid) return result
    if (strict) throw new Error('550C owned music state is corrupt; mutations and collection are paused')
    return null
  }
  // SHA-256 over the ASCII unique identity and exact base64 original. It is synchronous
  // so native readBgmBytes remains synchronous; cache entries are invalidated by raw value.
  function fingerprint(text) {
    const constants = [1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298]
    const hash = [1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225], words = new Int32Array(64), length = text.length, total = Math.ceil((length + 9) / 64) * 64
    const rotate = (value, count) => value >>> count | value << (32 - count)
    for (let offset = 0; offset < total; offset += 64) {
      for (let index = 0; index < 16; index++) { let value = 0; for (let byte = 0; byte < 4; byte++) { const at = offset + index * 4 + byte; value = value << 8 | (at < length ? text.charCodeAt(at) : at === length ? 128 : at >= total - 4 ? length * 8 >>> ((total - 1 - at) * 8) & 255 : 0) }; words[index] = value }
      for (let index = 16; index < 64; index++) { const a = words[index - 15], b = words[index - 2]; words[index] = (rotate(a, 7) ^ rotate(a, 18) ^ a >>> 3) + words[index - 16] + (rotate(b, 17) ^ rotate(b, 19) ^ b >>> 10) + words[index - 7] | 0 }
      let [a,b,c,d,e,f,g,h] = hash
      for (let index = 0; index < 64; index++) { const x = h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + (e & f ^ ~e & g) + constants[index] + words[index] | 0, y = (rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + (a & b ^ a & c ^ b & c) | 0; h=g; g=f; f=e; e=d+x|0; d=c; c=b; b=a; a=x+y|0 }
      const next = [a,b,c,d,e,f,g,h]; for (let index = 0; index < 8; index++) hash[index] = hash[index] + next[index] | 0
    }
    return hash.map(value => (value >>> 0).toString(16).padStart(8, '0')).join('')
  }
  const rawBytes = value => {
    if (typeof value !== 'string' || value.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) return null
    try { return window.atob(value).length } catch (_) { return null }
  }
  const payloadCache = new Map()
  function payload(key, value = raw.getItem(key)) {
    const cached = payloadCache.get(key); if (cached?.raw === value) return cached.value
    const item = parse(value), id = key.slice(dataPrefix.length)
    const valid = key.startsWith(dataPrefix) && /^nxs-[a-zA-Z0-9-]+$/.test(id) && object(item) && item.format === audioFormat && item.id === id && Number.isSafeInteger(item.bytes) && item.bytes > 0 && rawBytes(item.data) === item.bytes && item.fingerprint === fingerprint(id + ':' + item.data)
    const result = valid ? item : null; payloadCache.set(key, { raw: value, value: result }); return result
  }
  const legacyTracks = () => { const value = parse(raw.getItem(native.keys.index)); return Array.isArray(value) ? value.filter(track => object(track) && typeof track.id === 'string').map(track => ({ ...track })) : [] }
  function snapshot() {
    const current = state(), base = Object.fromEntries(preferences.map(name => [name, raw.getItem(native.keys[name])])), prefs = { ...base }, originals = legacyTracks(), tracks = new Map(), data = new Map()
    for (const track of originals) { const signature = JSON.stringify(track); if (current?.removed[track.id] === signature) continue; const rename = current?.renames[track.id]; tracks.set(track.id, rename?.base === signature ? { ...track, name: rename.name } : track) }
    for (const track of current?.tracks || []) { const original = payload(dataPrefix + track.id); if (!tracks.has(track.id) && original && original.bytes === track.bytes && original.fingerprint === track.fingerprint) { const { fingerprint: _, ...metadata } = track; tracks.set(track.id, metadata); data.set(track.id, original.data) } }
    for (const [name, item] of Object.entries(current?.prefs || {})) if (item.base === base[name]) prefs[name] = item.value
    return { state: current, tracks: [...tracks.values()], data, base, prefs, originals }
  }
  function usage() {
    let legacyRawBytes = 0, ownedRawBytes = 0, experimentalRawBytes = 0, physicalUtf8Bytes = 0, physicalUtf16Bytes = 0, cleanupPending = 0, unknown = false, current = null
    try { current = state() } catch (_) { unknown = true }
    const referenced = new Set((current?.tracks || []).map(track => dataPrefix + track.id))
    const utf8 = text => { let size = 0; for (const char of text) { const code = char.codePointAt(0); size += code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4 }; return size }
    let listed = []; try { listed = keys() } catch (_) { unknown = true }
    for (const key of listed) {
      if (!key.startsWith(root)) continue
      let value; try { value = raw.getItem(key) } catch (_) { unknown = true; continue }; if (value === null) { unknown = true; continue }
      physicalUtf8Bytes += utf8(key) + utf8(value); physicalUtf16Bytes += (key.length + value.length) * 2
      if (key.startsWith(native.keys.data)) { const size = rawBytes(value); if (size === null) unknown = true; else legacyRawBytes += size }
      else if (key.startsWith(dataPrefix)) { const item = parse(value), size = object(item) ? rawBytes(item.data) : null; if (size === null) unknown = true; else ownedRawBytes += size; if (current && !referenced.has(key) && payload(key, value)) cleanupPending++ }
      else if (key.startsWith(root + 'op:v1:')) { const item = parse(value); if (!object(item)) unknown = true; else if (typeof item.data === 'string') { const size = rawBytes(item.data); if (size === null) unknown = true; else experimentalRawBytes += size } else if (item.kind === 'import' || own(item, 'data')) unknown = true }
    }
    const total = legacyRawBytes + ownedRawBytes + experimentalRawBytes
    return { rawBytes: total, rawLimit: native.bgmCapBytes, legacyRawBytes, ownedRawBytes, experimentalRawBytes, remainingRawBytes: unknown ? 0 : Math.max(0, native.bgmCapBytes - total), overLimit: total > native.bgmCapBytes, unknownRaw: unknown, corrupt: current === null, cleanupPending, physicalUtf8Bytes, physicalUtf16Bytes, quotaBytes: null, budgetScope: 'commit-snapshot' }
  }
  function admit(additional = 0) { const value = usage(); if (value.overLimit || value.unknownRaw || value.corrupt || value.rawBytes + additional > native.bgmCapBytes) throw new Error(value.corrupt ? '550C owned music state is corrupt' : value.unknownRaw ? '550C Storage 原始容量未知：枚举、读取或音频值不完整，暂停新增音频。' : '曲库原始音频容量已满或超限，请移除本插件导入的曲目后重试。'); return value }
  function collect(check) {
    const current = state(true), referenced = new Set(current.tracks.map(track => dataPrefix + track.id))
    let candidates; try { candidates = keys() } catch (_) { return }
    for (const key of candidates) { check(); if (!key.startsWith(dataPrefix) || referenced.has(key)) continue; let value; try { value = raw.getItem(key) } catch (_) { continue }; if (!payload(key, value)) continue; check(); if (state(true).tracks.some(track => dataPrefix + track.id === key) || raw.getItem(key) !== value) continue; try { raw.removeItem(key); if (raw.getItem(key) === null) payloadCache.delete(key) } catch (_) {} }
  }
  function commit(next, check) {
    const previous = state(true); if (previous.revision === Number.MAX_SAFE_INTEGER) throw new Error('550C music revision exhausted'); next.revision = previous.revision + 1
    const value = JSON.stringify(next); check()
    let error; try { raw.setItem(stateKey, value) } catch (failure) { error = failure }
    // Read-back equality confirms the single state commit, including persist-then-throw.
    // A synchronous committed set returning after the deadline is not compensated.
    let stored; try { stored = raw.getItem(stateKey) } catch (failure) { throw Object.assign(new Error('550C music commit result is unknown: ' + failure.message), { code: 'MUSIC_COMMIT_UNKNOWN', unknown: true }) }
    if (stored !== value) throw error || new Error('550C music state commit failed')
  }
  function prefs(next, changes, base) { for (const [key, value] of changes) { const name = preferences.find(name => native.keys[name] === key); if (name) next.prefs[name] = { value, base: base[name] } } }
  const view = {
    get length() { return raw.length }, key: index => raw.key(index),
    getItem(key) { if (key === native.keys.index) return JSON.stringify(snapshot().tracks); const name = preferences.find(name => native.keys[name] === key); if (name) return snapshot().prefs[name]; if (key.startsWith(native.keys.data)) { const id = key.slice(native.keys.data.length), current = snapshot(); if (current.data.has(id)) return current.data.get(id); if (!current.tracks.some(track => track.id === id)) return null }; return raw.getItem(key) },
    setItem(key, value) { if (key === native.keys.index || key.startsWith(native.keys.data) || preferences.some(name => native.keys[name] === key)) throw new Error('550C music writes require the asynchronous owned library API'); raw.setItem(key, value) },
    removeItem(key) { if (key === native.keys.index || key.startsWith(native.keys.data) || preferences.some(name => native.keys[name] === key)) throw new Error('550C music writes require the asynchronous owned library API'); raw.removeItem(key) },
  }
  const withImportLock = (work, signal) => {
    const locks = window.navigator?.locks
    return locks && typeof locks.request === 'function' ? locks.request('nexus-550c-music-v1:' + native.keys.index, { mode: 'exclusive', signal }, work) : Promise.reject(new Error('550C music mutation requires Web Locks in this browser'))
  }
  return {
    view, snapshot, withImportLock, usage, admit, collect, revision: () => state(true).revision,
    musicKey: key => preferences.some(name => native.keys[name] === key),
    write(changes, check) { const next = state(true), base = snapshot().base; prefs(next, changes, base); commit(next, check) },
    import(track, data, check) {
      collect(check); admit(track.bytes); check()
      const id = 'nxs-' + (typeof window.crypto?.randomUUID === 'function' ? window.crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)), key = dataPrefix + id
      const digest = fingerprint(id + ':' + data), original = { format: audioFormat, id, bytes: track.bytes, data, fingerprint: digest }, value = JSON.stringify(original)
      if (raw.getItem(key) !== null) throw new Error('550C owned payload id collision')
      let published = false, uncertain = false
      try {
        check(); let failure; try { raw.setItem(key, value) } catch (error) { failure = error }; let stored; try { stored = raw.getItem(key) } catch (error) { uncertain = true; throw Object.assign(new Error('550C payload write result is unknown: ' + error.message), { code: 'MUSIC_PAYLOAD_UNKNOWN', unknown: true }) }; if (stored !== value) throw failure || new Error('550C payload write failed')
        check(); const current = snapshot(), next = state(true), metadata = { ...track, id, fingerprint: digest }; next.tracks.push(metadata)
        const changes = []; if (!current.prefs.current) changes.push([native.keys.current, id]); if (!current.tracks.length) changes.push([native.keys.enabled, '1']); prefs(next, changes, current.base)
        // Include the staged payload in the final snapshot; legacy writers may have changed it.
        admit(); try { commit(next, check) } catch (error) { if (error.unknown) uncertain = true; throw error }; published = true
        return { ...track, id }
      } finally {
        if (!published && !uncertain) { try { const current = state(true); if (!current.tracks.some(track => track.id === id) && raw.getItem(key) === value) { raw.removeItem(key); if (raw.getItem(key) === null) payloadCache.delete(key) } } catch (_) {} }
      }
    },
    rename(id, name, check) { const current = snapshot(), next = state(true), track = next.tracks.find(track => track.id === id); if (track) track.name = name; else { const original = current.originals.find(track => track.id === id); if (!original) throw new Error('Unknown music track: ' + id); next.renames[id] = { base: JSON.stringify(original), name } }; commit(next, check) },
    remove(id, check) { const current = snapshot(), next = state(true), owned = next.tracks.find(track => track.id === id); next.tracks = next.tracks.filter(track => track.id !== id); if (!owned) { const original = current.originals.find(track => track.id === id); if (original) next.removed[id] = JSON.stringify(original) }; delete next.renames[id]; if (current.prefs.current === id) prefs(next, [[native.keys.current, current.tracks.find(track => track.id !== id)?.id || '']], current.base); commit(next, check); if (owned) { try { const key = dataPrefix + id, value = raw.getItem(key), original = payload(key, value); if (original?.fingerprint === owned.fingerprint && raw.getItem(key) === value) { raw.removeItem(key); if (raw.getItem(key) === null) payloadCache.delete(key) } } catch (_) {} } },
  }
}

function createNexus550cSettings(storage, native, isClosed, musicImports = new Set(), library) {
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key)
  const assertOpen = () => { if (isClosed()) throw new Error('550C settings disposed') }
  const object = (value, label) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(label + ' must be an object')
    return value
  }
  const text = (value, label) => {
    if (typeof value !== 'string') throw new TypeError(label + ' must be a string')
    return value
  }
  function read() {
    assertOpen()
    const value = {}
    for (const [name, [key, fallback, allowed]] of Object.entries(native.fields)) {
      const raw = storage.getItem(key)
      value[name] = raw === null || raw === '' || (allowed && !allowed.includes(raw)) ? fallback : raw
    }
    value.card = Object.fromEntries(native.cards.map(([name, , fallback]) => {
      const raw = storage.getItem(native.cardKey(name))
      return [name, raw === null || raw === '' ? fallback : raw]
    }))
    value.bgm = { enabled: native.readBgmEnabled(), volume: native.readBgmVolume(), fade: native.readBgmFade(), current: native.readBgmCurrent() }
    value.tracks = native.readBgmIndex().map(track => ({ ...track }))
    return value
  }
  // Non-music preferences retain their original keys. The common lock covers their
  // journal and the final owned-state commit; music legacy keys never enter the journal.
  function transaction(changes, check, commit) {
    assertOpen()
    const applied = []
    try {
      const journal = changes.map(([key, value]) => { check(); const old = storage.getItem(key); check(); return { key, value, old } }).filter(item => item.old !== item.value)
      for (const item of journal) {
        check(); applied.push(item)
        if (item.value === null) storage.removeItem(item.key)
        else storage.setItem(item.key, item.value)
        check(); if (storage.getItem(item.key) !== item.value) throw new Error('550C storage write failed: ' + item.key); check()
      }
      commit()
    } catch (error) {
      if (error.unknown) throw error
      const failures = []
      for (const item of applied.reverse()) {
        try {
          if (item.old === null) storage.removeItem(item.key)
          else storage.setItem(item.key, item.old)
          if (storage.getItem(item.key) !== item.old) throw new Error('550C storage rollback failed: ' + item.key)
        } catch (rollback) { failures.push(rollback) }
      }
      if (failures.length) throw new AggregateError([error, ...failures], '550C storage save and rollback failed')
      throw error
    }
  }
  function prepare(input) {
    assertOpen(); object(input, 'settings')
    const changes = []; const before = read()
    for (const [name, [key, , allowed]] of Object.entries(native.fields)) {
      if (!own(input, name)) continue
      const value = text(input[name], name)
      if (allowed && !allowed.includes(value)) throw new TypeError('Invalid 550C ' + name)
      if (name === 'qrText' && value.length > 400) throw new RangeError('二维码内容最多 400 字符')
      if (name === 'qrPayload' && value !== '') {
        const match = /^(\d+):([A-Za-z0-9+/]+={0,2})$/.exec(value)
        const count = match ? Number(match[1]) : 0
        if (!match || count < 21 || count > 177 || (count - 21) % 4 !== 0 || window.atob(match[2]).length !== Math.ceil(count * count / 8)) throw new TypeError('Invalid 550C qrPayload')
      }
      changes.push([key, value])
    }
    const mode = own(input, 'mode') ? input.mode : before.mode
    const login = own(input, 'login') ? input.login : before.login
    if ((own(input, 'mode') || own(input, 'login')) && mode !== 'off' && login === 'ueg') throw new Error('550C 与 UEG 互斥，请先关闭另一项')
    if (own(input, 'card')) {
      object(input.card, 'card')
      for (const [name] of native.cards) if (own(input.card, name)) changes.push([native.cardKey(name), text(input.card[name], 'card.' + name)])
    }
    if (own(input, 'bgm')) {
      const bgm = object(input.bgm, 'bgm')
      if (own(bgm, 'enabled')) {
        if (typeof bgm.enabled !== 'boolean') throw new TypeError('bgm.enabled must be a boolean')
        changes.push([native.keys.enabled, bgm.enabled ? '1' : '0'])
      }
      if (own(bgm, 'volume')) {
        const value = Number(bgm.volume)
        if (!Number.isFinite(value)) throw new TypeError('Invalid bgm.volume')
        changes.push([native.keys.volume, String(Math.min(1, Math.max(0, value)))])
      }
      if (own(bgm, 'fade')) {
        const raw = Number(bgm.fade)
        if (!Number.isFinite(raw)) throw new TypeError('Invalid bgm.fade')
        const ms = raw > 0 && raw <= 10 ? raw * 1000 : raw
        changes.push([native.keys.fade, String(Math.min(native.fadeMax, Math.max(native.fadeMin, ms)))])
      }
      if (own(bgm, 'current')) {
        const id = text(bgm.current, 'bgm.current')
        if (id !== '' && !before.tracks.some(track => track.id === id)) throw new Error('Unknown music track: ' + id)
        changes.push([native.keys.current, id])
      }
    }
    return { before, changes }
  }
  function validate(input) {
    const { before, changes } = prepare(input)
    const pending = new Map(changes)
    for (const [name, [key, fallback]] of Object.entries(native.fields)) {
      if (pending.has(key)) before[name] = pending.get(key) || fallback
    }
    for (const [name, , fallback] of native.cards) {
      const key = native.cardKey(name)
      if (pending.has(key)) before.card[name] = pending.get(key) || fallback
    }
    for (const name of ['enabled', 'volume', 'fade', 'current']) {
      const key = native.keys[name]
      if (!pending.has(key)) continue
      const raw = pending.get(key)
      before.bgm[name] = name === 'enabled' ? raw === '1' : name === 'volume' || name === 'fade' ? Number(raw) : raw
    }
    return before
  }
  function defaults() {
    assertOpen()
    return {
      ...Object.fromEntries(Object.entries(native.fields).map(([name, [, fallback]]) => [name, fallback])),
      card: Object.fromEntries(native.cards.map(([name, , fallback]) => [name, fallback])),
      bgm: { ...native.bgmDefaults },
      tracks: native.readBgmIndex().map(track => ({ ...track })),
    }
  }
  function mutate(work, options = {}) {
    return new Promise((resolve, reject) => {
      const startedAt = Date.now(), signal = options.signal, controller = typeof AbortController === 'function' ? new AbortController() : null
      let done = false, timer = null, running = false, interrupted = null
      const abortError = () => Object.assign(new Error(isClosed() ? '550C settings disposed' : '550C settings mutation aborted'), { name: 'AbortError' })
      const timeoutError = () => new Error('550C 配置写入超过 8 秒，请重试。')
      const check = () => { if (isClosed() || signal?.aborted || interrupted) throw interrupted || abortError(); if (Date.now() - startedAt >= 8000) throw timeoutError() }
      const finish = (error, value) => { if (done) return; done = true; if (timer !== null) window.clearTimeout(timer); signal?.removeEventListener('abort', cancel); musicImports.delete(cancel); controller?.abort(); error ? reject(error) : resolve(value) }
      const interrupt = error => { interrupted = error; controller?.abort(); if (!running) finish(error) }
      const cancel = () => interrupt(abortError())
      try {
        assertOpen(); check(); musicImports.add(cancel); signal?.addEventListener('abort', cancel, { once: true }); timer = window.setTimeout(() => interrupt(timeoutError()), 8000)
        library.withImportLock(() => {
          running = true
          try {
            check()
            if (options.expectedRevision !== undefined && options.expectedRevision !== library.revision()) throw Object.assign(new Error('550C rollback conflict: saved revision changed in another window'), { code: 'REVISION_CONFLICT' })
            library.collect(check); check()
            return work(check)
          } finally { running = false }
        }, controller?.signal).then(value => finish(null, value), error => finish(interrupted || error))
      } catch (error) { finish(error) }
    })
  }
  function freezeSnapshot(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value
    for (const child of Object.values(value)) freezeSnapshot(child)
    return Object.freeze(value)
  }
  function readCommitted(withReceipt = false, before) {
    try {
      const result = read()
      if (withReceipt) Object.defineProperty(result, 'receipt', { value: Object.freeze({ revision: library.revision(), before: freezeSnapshot(before) }), enumerable: false })
      return result
    } catch (cause) {
      throw Object.assign(new Error('550C 配置已提交，但结果快照读取失败：' + String(cause.message || cause), { cause }), { code: 'MUSIC_RESULT_UNREADABLE', unknown: true, committed: true })
    }
  }
  function write(input, options = {}) {
    return mutate(check => {
      const { before, changes } = prepare(input), ordinary = changes.filter(([key]) => !library.musicKey(key))
      transaction(ordinary, check, () => library.write(changes, check))
      return readCommitted(true, before)
    }, options)
  }
  const requireTrack = id => {
    assertOpen()
    const track = native.readBgmIndex().find(item => item.id === id)
    if (!track) throw new Error('Unknown music track: ' + String(id))
    return track
  }
  let importing = false
  return {
    read, write, defaults, validate, musicStorage: () => library.usage(),
    async importMusic(file, options = {}) {
      assertOpen()
      if (importing) throw new Error('550C music import already running')
      importing = true
      try {
        return await new Promise((resolve, reject) => {
          const signal = options?.signal
          const startedAt = Date.now()
          const lockController = typeof AbortController === 'function' ? new AbortController() : null
          let done = false; let timer = null; let reader = null; let audio = null; let url = null; let bytes = null; let mime = null
          const abortError = () => Object.assign(new Error(isClosed() ? '550C settings disposed' : '550C music import aborted'), { name: 'AbortError' })
          const timeoutError = () => new Error('音乐导入超过 8 秒，请选择较小音频后重试。')
          const check = () => {
            if (done || isClosed() || signal?.aborted) throw abortError()
            if (Date.now() - startedAt >= 8000) throw timeoutError()
          }
          const finish = (error, track) => {
            if (done) return
            done = true
            if (timer !== null) window.clearTimeout(timer)
            if (signal) signal.removeEventListener('abort', cancel)
            musicImports.delete(cancel)
            if (lockController) lockController.abort()
            if (reader) {
              const active = reader; reader = null
              active.onload = null; active.onerror = null; active.onabort = null
              if (active.readyState === 1) { try { active.abort() } catch (_) {} }
            }
            if (audio) {
              const active = audio; audio = null
              active.removeEventListener('loadedmetadata', metadata)
              active.removeEventListener('error', decodeFailed)
              try { active.pause(); active.removeAttribute('src'); active.load() } catch (_) {}
            }
            if (url !== null) { try { URL.revokeObjectURL(url) } catch (_) {}; url = null }
            bytes = null
            if (error) reject(error)
            else resolve(track)
          }
          const cancel = () => finish(abortError())
          const decodeFailed = () => finish(new Error('音频解码失败，请换一个音频文件重试。'))
          const metadata = () => {
            if (done) return
            try {
              check()
              const duration = Number(audio.duration)
              if (!Number.isFinite(duration) || duration <= 0) throw new Error('音频时长无效，请换一个音频文件重试。')
              const data = native.bytesToBase64(bytes)
              check()
              const id = 't' + (typeof window.crypto?.randomUUID === 'function' ? window.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))
              const track = { id, name: typeof file.name === 'string' && file.name !== '' ? file.name : '未命名', mime, bytes: bytes.byteLength, duration, createdAt: Date.now() }
              // The lock spans fresh physical admission and the single state commit, never file decoding.

              // Waiting remains inside the original eight-second deadline and aborts on teardown.
              library.withImportLock(() => { check(); return library.import(track, data, check) }, lockController?.signal).then(value => finish(null, value), error => finish(error))
            } catch (error) { finish(error) }
          }
          const readBytes = buffer => {
            if (done) return
            try {
              check()
              bytes = new Uint8Array(buffer)
              if (!bytes.byteLength || bytes.byteLength > native.bgmCapBytes) throw new RangeError('音频文件为空或超过曲库容量上限。')
              mime = native.sniffAudioMime(bytes, native.bgmCanPlayType)
              if (mime === null) throw new Error('音频格式未识别，只支持 MP3 / WAV / OGG / FLAC / M4A。')
              const support = native.bgmCanPlayType(mime)
              if (!support || support === 'no') throw new Error('当前环境不支持该音频格式，请转成 MP3 / WAV / OGG。')
              check()
              url = URL.createObjectURL(new Blob([bytes], { type: mime }))
              audio = document.createElement('audio'); audio.preload = 'metadata'
              audio.addEventListener('loadedmetadata', metadata)
              audio.addEventListener('error', decodeFailed)
              audio.src = url
            } catch (error) { finish(error) }
          }
          const startReading = () => {
            if (done) return
            try {
              check()
              if (typeof FileReader === 'function' && typeof Blob === 'function' && file instanceof Blob) {
                reader = new FileReader()
                reader.onload = () => { if (!done) readBytes(reader.result) }
                reader.onerror = () => finish(new Error('音频文件读取失败，请重试。'))
                reader.onabort = cancel
                reader.readAsArrayBuffer(file)
              } else {
                Promise.resolve(file.arrayBuffer()).then(readBytes, error => { if (!done) finish(error) })
              }
            } catch (error) { finish(error) }
          }
          try {
            check()
            const size = Number(file?.size)
            if (!Number.isFinite(size) || size <= 0 || size > native.bgmCapBytes) throw new RangeError('音频文件为空或超过曲库容量上限。')
            if (typeof window.navigator?.locks?.request !== 'function') throw new Error('550C music mutation requires Web Locks in this browser')
            let retryCleanup = false
            try { library.admit(size) } catch (error) {
              const usage = library.usage()
              if (usage.unknownRaw || usage.corrupt || !usage.cleanupPending) throw error
              retryCleanup = true
            }
            musicImports.add(cancel)
            if (signal) signal.addEventListener('abort', cancel, { once: true })
            timer = window.setTimeout(() => finish(timeoutError()), Math.max(0, 8000 - (Date.now() - startedAt)))
            check()
            // A previously hidden original may become removable again. Reclaim it only
            // under the common lock before reporting recoverable capacity as exhausted.
            if (retryCleanup) library.withImportLock(() => { check(); library.collect(check); check(); library.admit(size); check() }, lockController?.signal).then(startReading, error => finish(error))
            else startReading()
          } catch (error) { finish(error) }
        })
      } finally { importing = false }
    },
    removeMusic(id, options = {}) {
      return mutate(check => { requireTrack(id); library.remove(id, check); native.stopBgmNow(true); return readCommitted() }, options)
    },
    renameMusic(id, name, options = {}) {
      return mutate(check => { requireTrack(id); const nextName = text(name, 'music name').trim(); if (!nextName) throw new TypeError('Music name must not be empty'); library.rename(id, nextName, check); return readCommitted() }, options)
    },
    previewMusic(id, audioMix) {
      const track = requireTrack(id)
      if (audioMix !== undefined) native.setAudioMix(audioMix)
      return native.previewBgm(track)
    },
    stopMusic() { assertOpen(); native.stopBgmNow(true); return true },
    async decodeQr(file, options = {}) {
      assertOpen()
      const result = await native.decodeQrImage(file, options)
      assertOpen()
      if (!result.ok) throw new Error(result.reason || '二维码识别失败')
      return result.text
    },
    async makeQr(value) {
      assertOpen()
      const content = text(value, 'QR text').trim()
      if (content.length > 400) throw new RangeError('二维码内容最多 400 字符')
      if (!content) return { text: '', payload: '' }
      if (typeof window.qrcode !== 'function') await native.loadQrScript('qrcode-gen.js')
      assertOpen()
      return { text: content, payload: native.makeQrPayload(content) }
    },
  }
}

export function createNexus550cAdapter(React, options, upstream) {
  const settings = options.mode === 'settings'
  if (options.mode !== 'engine' && !settings) throw new TypeError('550C mode must be engine or settings')
  if (settings && (!React || typeof React.createElement !== 'function' || typeof React.useState !== 'function')) {
    throw new TypeError('550C settings require the real host React')
  }
  if (!options.storage || typeof options.storage.getItem !== 'function' || typeof options.storage.setItem !== 'function') {
    throw new TypeError('550C requires the real parent storage')
  }
  const musicLibrary = createNexus550cMusicStorage(options.storage, upstream.settingsNative)
  options.storage = musicLibrary.view
  let closed = false
  const musicImports = new Set()
  let started = false
  let terminal = false
  let readySent = false
  let doneSent = false
  let errorSent = false
  let owner = null
  let settingsRelease = null
  let removeErrorListeners = null
  const invoke = (name, value) => {
    try { if (typeof options[name] === 'function') options[name](value) }
    catch (error) { console.error('[boot-nexus:550c] consumer callback failed', error) }
  }
  const removePlaybackListeners = () => {
    if (removeErrorListeners) { const remove = removeErrorListeners; removeErrorListeners = null; remove() }
  }
  upstream.hooks.ready = detail => {
    if (closed || terminal || !started || readySent) return
    readySent = true
    invoke('onReady', detail)
  }
  upstream.hooks.done = detail => {
    if (closed || terminal || !started || doneSent) return
    terminal = true
    doneSent = true
    removePlaybackListeners()
    // Native final dispose/fade has already run. The parent removes the OUTER
    // frame, so animation-local popup intervals cannot outlive their realm.
    invoke('onDone', detail)
  }
  upstream.hooks.error = value => {
    if (closed || terminal || errorSent) return
    terminal = true
    errorSent = true
    removePlaybackListeners()
    try { upstream.teardown() } catch (error) { console.error('[boot-nexus:550c] cleanup failed', error) }
    const error = value instanceof Error ? value : new Error(String(value?.message ?? value ?? '550C playback failed'))
    invoke('onError', error)
  }

  function start(request = {}) {
    if (settings) throw new TypeError('550C settings previews must use options.preview')
    if (closed) return false
    if (started) return api
    started = true
    try {
      if (document.body === null) throw new Error('550C requires document.body before start')
      if (request.preview !== undefined && !['splash', 'ueg'].includes(request.preview)) throw new TypeError('Unknown 550C preview')
      const metadata = options.parentMetadata
      if (metadata && typeof metadata === 'object') {
        if (typeof metadata.platform === 'string') document.documentElement.dataset.platform = metadata.platform
        if (typeof metadata.fullscreen === 'boolean' || typeof metadata.fullscreen === 'string') {
          document.documentElement.dataset.fullscreen = String(metadata.fullscreen)
        }
      }
      const onError = event => upstream.hooks.error(event.error || new Error(event.message || '550C startup failed'))
      const onRejection = event => upstream.hooks.error(event.reason)
      window.addEventListener('error', onError)
      window.addEventListener('unhandledrejection', onRejection)
      removeErrorListeners = () => {
        window.removeEventListener('error', onError)
        window.removeEventListener('unhandledrejection', onRejection)
      }
      upstream.setClosed(false)
      const mount = () => {
        if (closed || terminal) return false
        const kind = request.preview || (upstream.readLoginScreen() === 'ueg' ? 'ueg' : 'splash')
        const record = kind === 'ueg' ? upstream.mountUegCinema() : upstream.mountOverlay(request.preview === 'splash')
        if (record === null && !terminal) upstream.hooks.done({ phase: kind, reason: 'disabled' })
        return api
      }
      if (options.ephemeral === true && options.engineSettings) return createNexus550cSettings(options.storage, upstream.settingsNative, () => closed, musicImports, musicLibrary).write(options.engineSettings).then(mount, error => { upstream.hooks.error(error); return false })
      mount()
    } catch (error) {
      upstream.hooks.error(error)
    }
    return api
  }

  function installSettings(ctx) {
    if (!settings) throw new TypeError('550C engine does not install settings')
    if (!ctx || !ctx.slots || typeof ctx.slots.inject !== 'function' || typeof ctx.slots.register !== 'function') {
      throw new TypeError('550C installSettings requires the real owner ctx.slots')
    }
    if (owner === ctx && settingsRelease) return settingsRelease
    if (settingsRelease) throw new Error('550C settings already have an owner')
    closed = false
    upstream.setClosed(false)
    owner = ctx
    const state = upstream.state()
    state.applied = true
    state.bootPageOwned = true
    let active = true
    let generalDeclared = false
    let inGeneral = null
    let onSeries = null
    const owned = new Set()
    const track = original => {
      if (typeof original !== 'function') throw new TypeError('Native 550C slot registration must return a disposer')
      const release = () => { if (owned.delete(release)) original() }
      owned.add(release)
      return release
    }
    const register = (metadata, component) => track(ctx.slots.register(metadata, component))
    const group = rows => {
      const releases = []
      try {
        for (const [name, id, order, component] of rows) releases.push(register({ name, id, order }, component))
      } catch (error) {
        for (const release of releases.reverse()) release()
        throw error
      }
      return () => { for (const release of releases.reverse()) release() }
    }
    const c = upstream.components
    const placeGeneral = () => {
      if (!active || !generalDeclared || onSeries || inGeneral) return
      inGeneral = group([
        ['settings.general.item', 'boot-550c', 26, c.SettingsRow],
        ['settings.general.item', 'boot-550c-scheme', 27, c.SchemeRow],
        ['settings.general.item', 'boot-550c-update', 28, c.VersionRow],
        ['settings.general.item', 'boot-550c-skin-promo', 29, c.SkinPromoRow],
        ['settings.general.item', 'boot-550c-login', 29, c.LoginRow],
        ['settings.general.item', 'boot-550c-music', 30, c.MusicRow],
      ])
    }
    const release = () => {
      if (!active) return
      active = false
      for (const dispose of [...owned].reverse()) {
        try { dispose() } catch (error) { console.error('[boot-nexus:550c] slot cleanup failed', error) }
      }
      inGeneral = null
      onSeries = null
      state.applied = false
      state.bootPageOwned = false
      owner = null
      settingsRelease = null
    }
    settingsRelease = release
    try {
      // These are native injections using the actual owner, not a replacement
      // slots service. Keep upstream ids, ordering and root child declarations
      // so dsh-550c-skin continues contributing to the shared 550C page.
      track(ctx.slots.inject('settings.550c.item', () => {
        if (!active || onSeries) return undefined
        inGeneral?.(); inGeneral = null
        onSeries = group([
          ['settings.550c.anim.550c', 'boot-550c', 50, c.SettingsRow],
          ['settings.550c.anim.550c', 'boot-550c-scheme', 60, c.SchemeRow],
          ['settings.550c.anim.550c', 'boot-550c-music', 70, c.MusicRow],
          ['settings.550c.anim.550c', 'boot-550c-update', 80, c.VersionRow],
          ['settings.550c.anim.550c', 'boot-550c-skin-promo', 85, c.SkinPromoRow],
          ['settings.550c.item', 'boot-550c-skin-promo-look', 90, c.SkinPromoRow],
          ['settings.550c.anim.ueg', 'boot-550c-login', 80, c.LoginRow],
        ])
        return () => {
          onSeries?.(); onSeries = null
          try { placeGeneral() } catch (error) { /* Host shell may already be gone. */ }
        }
      }))
      track(ctx.slots.inject('settings.general.item', () => {
        if (!active) return undefined
        generalDeclared = true
        placeGeneral()
        return () => { generalDeclared = false; inGeneral?.(); inGeneral = null }
      }))
      track(ctx.slots.inject('settings.section', () => {
        if (!active) return undefined
        return register({ name: 'settings.section', id: '550c', order: 30, label: () => '550C', children: Object.assign({}, upstream.PANEL_SLOTS) }, c.Panel550c)
      }))
    } catch (error) {
      release()
      throw error
    }
    return release
  }

  function dispose() {
    if (closed) return
    closed = true
    for (const cancel of [...musicImports]) cancel()
    removePlaybackListeners()
    if (settingsRelease) settingsRelease()
    upstream.teardown()
    // Reset only our runtime flags. Persisted user settings are untouched.
    const state = upstream.state()
    state.applied = false
    state.bootPageOwned = false
    state.splashPlayed = false
  }

  const api = {
    start, dispose, installSettings,
    settings: settings ? createNexus550cSettings(options.storage, upstream.settingsNative, () => closed, musicImports, musicLibrary) : undefined,
    skip() {
      if (closed || terminal || !started) return false
      try { upstream.skip(); return true } catch (error) { upstream.hooks.error(error); return false }
    },
    adaptCaption(host) { return upstream.adaptCaption(host) },
    ...upstream.components,
    PANEL_SLOTS: upstream.PANEL_SLOTS,
  }
  return api
}
