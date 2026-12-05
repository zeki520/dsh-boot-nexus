/**
 * Boot Nexus owns activation; this adapter never mounts while constructed.
 * React, storage and ctx are the real objects supplied by the host. Playback
 * stays inside the outer engine iframe, which the owner destroys at teardown.
 */
function createNexus550cSettings(storage, native, isClosed, musicImports = new Set()) {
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
  function transaction(changes, guard = () => {}, snapshot) {
    assertOpen()
    const applied = []
    const expected = snapshot ? new Map(snapshot) : null
    const verify = () => {
      guard()
      if (expected) for (const [key, value] of expected) {
        const current = storage.getItem(key)
        guard()
        if (current !== value) throw new Error('550C music library changed during import; retry.')
      }
      guard()
    }
    try {
      verify()
      const journal = changes.map(([key, value]) => {
        verify()
        const old = storage.getItem(key)
        verify()
        if (expected && !expected.has(key)) expected.set(key, old)
        return { key, value, old }
      }).filter(item => item.old !== item.value)
      for (const item of journal) {
        verify()
        applied.push(item)
        if (expected) expected.set(item.key, item.value)
        if (item.value === null) storage.removeItem(item.key)
        else storage.setItem(item.key, item.value)
        verify()
        if (storage.getItem(item.key) !== item.value) throw new Error('550C storage write failed: ' + item.key)
        verify()
      }
      verify()
    } catch (error) {
      const failures = []
      for (const item of applied.reverse()) {
        try {
          // Music compensation only restores bytes that are still ours; keep an observed external winner.
          if (expected && storage.getItem(item.key) !== item.value) continue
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
  function write(input) {
    const { changes } = prepare(input)
    transaction(changes)
    return read()
  }
  const requireTrack = id => {
    assertOpen()
    const track = native.readBgmIndex().find(item => item.id === id)
    if (!track) throw new Error('Unknown music track: ' + String(id))
    return track
  }
  let importing = false
  return {
    read, write, defaults, validate,
    async importMusic(file, options = {}) {
      assertOpen()
      if (importing) throw new Error('550C music import already running')
      importing = true
      try {
        return await new Promise((resolve, reject) => {
          const signal = options?.signal
          const startedAt = Date.now()
          let done = false; let timer = null; let reader = null; let audio = null; let url = null; let bytes = null; let mime = null
          const abortError = () => Object.assign(new Error(isClosed() ? '550C settings disposed' : '550C music import aborted'), { name: 'AbortError' })
          const timeoutError = () => new Error('音乐导入超过 8 秒，请选择较小音频后重试。')
          const check = () => {
            if (isClosed() || signal?.aborted) throw abortError()
            if (Date.now() - startedAt >= 8000) throw timeoutError()
          }
          const finish = (error, track) => {
            if (done) return
            done = true
            if (timer !== null) window.clearTimeout(timer)
            if (signal) signal.removeEventListener('abort', cancel)
            musicImports.delete(cancel)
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
          const usedBytes = tracks => tracks.reduce((sum, item) => sum + Math.max(0, Number(item.bytes) || 0), 0)
          const decodeFailed = () => finish(new Error('音频解码失败，请换一个音频文件重试。'))
          const metadata = () => {
            if (done) return
            try {
              check()
              const duration = Number(audio.duration)
              if (!Number.isFinite(duration) || duration <= 0) throw new Error('音频时长无效，请换一个音频文件重试。')
              const data = native.bytesToBase64(bytes)
              check()
              // Re-read after decoding; raw preferences fence the bounded commit against observed tab changes.
              // localStorage has no CAS: a write between the last compare and set (or restore), including
              // identical-byte ABA, remains a platform boundary. Synchronous calls are checked after return.
              const snapshot = new Map([native.keys.index, native.keys.current, native.keys.enabled].map(key => {
                check()
                const value = storage.getItem(key)
                check()
                return [key, value]
              }))
              const tracks = native.readBgmIndex()
              if (usedBytes(tracks) + bytes.byteLength > native.bgmCapBytes) throw new Error('曲库已满，请先删除一首。')
              const id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
              const track = { id, name: typeof file.name === 'string' && file.name !== '' ? file.name : '未命名', mime, bytes: bytes.byteLength, duration, createdAt: Date.now() }
              const changes = [[native.keys.data + id, data], [native.keys.index, JSON.stringify(tracks.concat([track]))]]
              if (!snapshot.get(native.keys.current)) changes.push([native.keys.current, id])
              if (tracks.length === 0) changes.push([native.keys.enabled, '1'])
              check()
              // Data, index, first selection and enable share one verified compensating transaction.
              transaction(changes, check, snapshot)
              finish(null, track)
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
          try {
            check()
            const size = Number(file?.size)
            if (!Number.isFinite(size) || size <= 0 || size > native.bgmCapBytes) throw new RangeError('音频文件为空或超过曲库容量上限。')
            if (usedBytes(native.readBgmIndex()) + size > native.bgmCapBytes) throw new Error('曲库已满，请先删除一首。')
            musicImports.add(cancel)
            if (signal) signal.addEventListener('abort', cancel, { once: true })
            timer = window.setTimeout(() => finish(timeoutError()), 8000)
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
        })
      } finally { importing = false }
    },
    removeMusic(id) {
      requireTrack(id)
      const before = read(); const tracks = before.tracks.filter(track => track.id !== id)
      const changes = [[native.keys.data + id, null], [native.keys.index, JSON.stringify(tracks)]]
      if (before.bgm.current === id) changes.push([native.keys.current, tracks[0]?.id || ''])
      transaction(changes); native.stopBgmNow(true)
      return read()
    },
    renameMusic(id, name) {
      requireTrack(id)
      const nextName = text(name, 'music name').trim()
      if (!nextName) throw new TypeError('Music name must not be empty')
      const next = native.renameInIndex(native.readBgmIndex(), id, nextName)
      if (next) transaction([[native.keys.index, JSON.stringify(next)]])
      return read()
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
      if (options.ephemeral === true && options.engineSettings) {
        createNexus550cSettings(options.storage, upstream.settingsNative, () => closed).write(options.engineSettings)
      }
      const kind = request.preview || (upstream.readLoginScreen() === 'ueg' ? 'ueg' : 'splash')
      const record = kind === 'ueg' ? upstream.mountUegCinema() : upstream.mountOverlay(request.preview === 'splash')
      if (record === null && !terminal) upstream.hooks.done({ phase: kind, reason: 'disabled' })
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
    settings: settings ? createNexus550cSettings(options.storage, upstream.settingsNative, () => closed, musicImports) : undefined,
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
