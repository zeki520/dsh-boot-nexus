import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Script } from 'node:vm'
import { restore550cSource } from './package-550c-source.mjs'

export const UPSTREAM_COMMIT = 'df7d202f62088897f476961ef87f408fb525b1ac'
export const PARTS = Object.freeze([
  'src/state.js', 'src/assets.js', 'src/show.js', 'src/enhance.js', 'src/panel.js',
  'src/music.js', 'src/login-css.js', 'src/login-ueg.js', 'src/login-gate.js',
  'src/login-themes.js', 'src/login.js', 'src/rows.js', 'src/client.js',
])

/** Every source change is counted. An upstream drift is a build failure. */
export function transform550cSource(path, input) {
  if (!PARTS.includes(path)) throw new Error('Unknown upstream part: ' + path)
  if (typeof input !== 'string') throw new TypeError('Missing upstream source: ' + path)
  let code = input.replace(/\r\n/g, '\n')
  const transforms = []
  const replace = (label, before, after, expected = 1) => {
    const actual = code.split(before).length - 1
    if (actual !== expected) throw new Error(path + ': ' + label + ' anchor expected ' + expected + ', got ' + actual)
    code = code.split(before).join(after)
    transforms.push({ label, count: actual })
  }
  const between = (label, start, end, replacement) => {
    if (code.split(start).length !== 2 || code.split(end).length !== 2) throw new Error(path + ': ' + label + ' boundary anchor drift')
    const from = code.indexOf(start); const to = code.indexOf(end, from + start.length)
    if (to < from) throw new Error(path + ': ' + label + ' boundary order')
    replace(label, code.slice(from, to), replacement)
  }
  const storageCounts = { 'src/client.js': 6, 'src/login.js': 4, 'src/music.js': 14 }
  if (storageCounts[path]) replace('real parent storage', 'window.localStorage', 'dbnStorage()', storageCounts[path])
  const styleCounts = { 'src/client.js': 3, 'src/login.js': 1, 'src/music.js': 1 }
  if (styleCounts[path]) replace('owned document sheets', 'document.head.appendChild(style)', 'dbnAppendStyle(style)', styleCounts[path])
  if (path === 'src/state.js') replace('isolated state root', "const DSH550C_STATE_KEY = '__dsh550cState'", "const DSH550C_STATE_KEY = '__dbn550cState'")
  if (path === 'src/music.js') {
    replace('native music output gain', '  const volume = readBgmVolume()', "  const volume = readBgmVolume() * dbnAudioGain('music')")
    replace('owned music style id', "const MUSIC_STYLE_ID = 'dsh550c-boot-music-style'", "const MUSIC_STYLE_ID = 'dbn550c-music-' + dbnInstance")
    replace('force teardown parameter', 'function stopBgmNow() {', 'function stopBgmNow(force) {')
    replace('force interruption of obsolete fade', '  if (bgmPlayer.fading === true) return\n  bgmPlayer.fading = false', '  if (bgmPlayer.fading === true && force !== true) return\n  bgmPlayer.fading = false')
    replace('release old track before replacement', 'function playBgmTrack(track, bytes, kind) {\n  stopBgmNow()', 'function playBgmTrack(track, bytes, kind) {\n  stopBgmNow(true)')
    replace('no stale fade on preview switch', 'function previewBgm(track) {\n  stopBgm()', 'function previewBgm(track) {\n  stopBgmNow(true)')
    replace('close native audio graph before losing references', '  const audio = bgmPlayer.audio\n  // 先把状态清掉', [
      '  const audio = bgmPlayer.audio',
      '  for (const node of [bgmPlayer.source, bgmPlayer.gain]) { try { if (node) node.disconnect() } catch (_) {} }',
      "  const context = bgmPlayer.context; if (context && context.state !== 'closed') { try { const pending = context.close(); if (pending && typeof pending.catch === 'function') pending.catch(() => {}) } catch (_) {} }",
      '  // 先把状态清掉',
    ].join('\n'))
    replace('obsolete audio cannot fade replacement', "  audio.addEventListener('ended', () => {", "  audio.addEventListener('ended', () => {\n    if (bgmPlayer.audio !== audio) return")
    replace('obsolete rejected play cannot stop replacement', '    started.catch((error) => {', '    started.catch((error) => {\n      if (bgmPlayer.audio !== audio) return')
    replace('failed native graph releases context', "    console.error('[dsh-550c-boot] 音频图接不上，退回 element.volume', error)\n    return null", "    console.error('[dsh-550c-boot] 音频图接不上，退回 element.volume', error)\n    try { const pending = context.close(); if (pending && typeof pending.catch === 'function') pending.catch(() => {}) } catch (_) {}\n    return null")
  }
  if (path === 'src/login-gate.js') {
    replace('muted native beep creates no graph', '  function blip(frequency, durationMs) {', "  function blip(frequency, durationMs) {\n    const dbnEffect = dbnAudioGain('effects')\n    if (dbnEffect === 0) return")
    replace('native beep envelope gain', '      gain.gain.value = 0.05', '      gain.gain.value = 0.05 * dbnEffect')
    replace('native beep ramp gain', 'exponentialRampToValueAtTime(0.0001,', 'exponentialRampToValueAtTime(Math.max(Number.MIN_VALUE, 0.0001 * dbnEffect),')
    replace('muted native speech preserves timing', "if (typeof window.SpeechSynthesisUtterance !== 'function') {", "if (typeof window.SpeechSynthesisUtterance !== 'function' || dbnAudioGain('voice') === 0) {")
    replace('native speech output gain', "      utterance.lang = 'zh-CN'", "      utterance.volume = dbnAudioGain('voice')\n      utterance.lang = 'zh-CN'")
  }
  if (path === 'src/login.js') {
    between('abortable QR image decoding', 'async function decodeQrImage(file) {', '/** 把一张文本编码成位矩阵载荷', `async function decodeQrImage(file, options = {}) {
  const signal = options?.signal
  let reader = null; let image = null; let canvas = null; let timer = null
  let rejectWait = null; let cancelled = false
  const abortError = () => { const error = new Error('QR decoding aborted'); error.name = 'AbortError'; return error }
  const releaseReader = () => {
    const active = reader; reader = null
    if (!active) return
    active.onload = null; active.onerror = null; active.onabort = null
    if (active.readyState === 1) active.abort()
  }
  const releaseImage = () => {
    const active = image; image = null
    if (!active) return
    active.onload = null; active.onerror = null
    active.removeAttribute('src')
  }
  const releaseCanvas = () => {
    const active = canvas; canvas = null
    if (!active) return
    active.width = 0; active.height = 0; active.remove()
  }
  const cleanup = () => {
    if (timer !== null) window.clearTimeout(timer)
    timer = null; releaseReader(); releaseImage(); releaseCanvas()
  }
  const check = () => { if (cancelled || dbnClosed || signal?.aborted) throw abortError() }
  const abort = () => {
    if (cancelled) return
    cancelled = true; cleanup()
    const reject = rejectWait; rejectWait = null
    if (reject) reject(abortError())
  }
  const wait = start => new Promise((resolve, reject) => {
    check(); rejectWait = reject
    start(value => { rejectWait = null; resolve(value) }, error => { rejectWait = null; reject(error) })
  })
  dbnQrDecodes.add(abort)
  try {
    signal?.addEventListener('abort', abort, { once: true })
    check()
    if (typeof window.jsQR !== 'function') await wait((resolve, reject) => loadQrScript('jsqr.js').then(resolve, reject))
    check()
    const dataUrl = await wait((resolve, reject) => {
      const active = new FileReader(); reader = active
      active.onload = () => {
        if (cancelled || reader !== active) return
        const value = String(active.result); releaseReader(); resolve(value)
      }
      active.onerror = () => reject(new Error('读取图片失败'))
      active.onabort = () => reject(abortError())
      active.readAsDataURL(file)
    })
    check()
    image = await wait((resolve, reject) => {
      const active = new Image(); image = active
      active.onload = () => {
        if (cancelled || image !== active) return
        active.onload = null; active.onerror = null; resolve(active)
      }
      active.onerror = () => reject(new Error('图片解析失败'))
      active.src = dataUrl
    })
    check()
    const longSide = Math.max(image.width, image.height)
    const targets = QR_DECODE_TARGETS.concat([longSide])
    for (let index = 0; index < targets.length; index++) {
      check()
      // Each native decode call is synchronous. Yield before the next scale so
      // user input can cancel the remaining work without changing QR settings.
      if (index > 0) {
        await wait(resolve => { timer = window.setTimeout(() => { timer = null; resolve() }, 0) })
        check()
      }
      const scale = Math.min(3, targets[index] / longSide)
      const w = Math.max(1, Math.round(image.width * scale))
      const h = Math.max(1, Math.round(image.height * scale))
      canvas = document.createElement('canvas')
      canvas.width = w; canvas.height = h
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0, w, h)
      const pixels = context.getImageData(0, 0, w, h)
      let result = null
      try { result = window.jsQR(pixels.data, w, h, { inversionAttempts: 'attemptBoth' }) }
      catch (error) { result = null }
      finally { releaseCanvas() }
      check()
      if (result !== null && result.data) return { ok: true, text: result.data }
    }
    return { ok: false, reason: '没识别出二维码，换一张清晰、四周留白的图试试' }
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    return { ok: false, reason: '识别失败：' + error.message }
  } finally {
    signal?.removeEventListener('abort', abort)
    dbnQrDecodes.delete(abort); cleanup(); rejectWait = null
  }
}

`)
    // The vendored encoder registers UTF-8 but defaults to charCode & 0xff.
    // Byte segments snapshot their bytes during addData, so restore shared state.
    replace('UTF-8 QR bytes scoped to one segment', "  qr.addData(text, 'Byte')", [
      '  const previousEncoder = window.qrcode.stringToBytes',
      '  try {',
      "    window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8']",
      "    qr.addData(text, 'Byte')",
      '  } finally { window.qrcode.stringToBytes = previousEncoder }',
    ].join('\n'))
    replace('owned login style id', "const LOGIN_SHEET_ID = 'dsh-550c-boot-login-sheet'", "const LOGIN_SHEET_ID = 'dbn550c-login-' + dbnInstance")
    replace('Nexus UEG preview', "onPreview: () => mountLoginGate(screen === 'off' ? 'ueg' : screen)", "onPreview: () => dbnPreview('ueg')")
  }
  if (path === 'src/rows.js') {
    replace('Nexus splash preview', 'onClick: () => mountOverlay(true)', "onClick: () => dbnPreview('splash')")
    replace('standalone update disabled', 'const canApply = payload?.canApply === true', 'const canApply = false')
    replace('bundled upstream version', "typeof window[VERSION_GLOBAL] === 'string' && window[VERSION_GLOBAL] !== '' ? window[VERSION_GLOBAL] : null,", "'0.5.2',")
    between('no standalone POST apply', '  const apply = React.useCallback(() => {', '  const copy = React.useCallback((text) => {', '')
    replace('remove apply action', '    apply: apply,', '    apply: undefined,')
    between('unified Nexus update notes', 'function versionNote(view) {', '/**\n * The colour-scheme row.', [
      'function versionNote(view) {',
      "  const unified = '此组件由 Boot Nexus 统一更新，请更新 Nexus；无需单独安装 550C。'",
      "  if (view.state.status === 'checking') return React.createElement('div', { className: 'dsh550c-note' }, '检查中… ', unified)",
      "  if (view.state.status === 'failed') return React.createElement('div', { className: 'dsh550c-note bad' }, '检查失败：' + view.state.error + '。' + unified)",
      "  if (view.outdated) return React.createElement('div', { className: 'dsh550c-note up' }, '上游有新版本 v' + String(view.payload.latest) + '。' + unified)",
      "  const status = view.state.status === 'done' ? (view.payload?.state === 'unknown' ? '查不到最新版本。' : '当前上游版本 v' + String(view.payload?.current ?? view.current) + '。') : ''",
      "  return React.createElement('div', { className: 'dsh550c-note' }, status + unified)",
      '}', '',
    ].join('\n'))
  }
  if (path === 'src/login-ueg.js') {
    replace('UEG lifecycle state', 'function mountUegCinema() {', 'function mountUegCinema() {\n  let disposed = false\n  let dismissed = false\n  let fadeTimer = null\n  let watchdog = null')
    replace('owned UEG frame', "frame.className = 'dsh550c-ueg-cinema'", "frame.className = 'dsh550c-ueg-cinema'\n  dbnOwnedNodes.add(frame)")
    replace('resource root', "inner.src = '/ueg/' +", "inner.src = dbnBase + '/ueg/' +")
    replace('owned load handler', "  inner.addEventListener('load', () => {", "  const onLoad = () => {\n    if (disposed || dismissed) return\n    if (watchdog !== null) window.clearTimeout(watchdog)\n    watchdog = null")
    replace('native ready callback', "if (typeof endFirstFrame === 'function') endFirstFrame()", "if (typeof endFirstFrame === 'function') endFirstFrame(document.body)")
    replace('finish owned load handler', "  }, { once: true })", "  }\n  inner.addEventListener('load', onLoad, { once: true })")
    replace('same-origin payloads', ", '*')", ", window.location.origin === 'null' ? '*' : window.location.origin)", 4)
    replace('idempotent dismiss', '  const dismiss = () => {', '  const dismiss = () => {\n    if (dismissed || disposed) return\n    dismissed = true\n    if (watchdog !== null) window.clearTimeout(watchdog)\n    watchdog = null')
    replace('done after genuine fade', '    window.setTimeout(() => frame.remove(), 700)', "    fadeTimer = window.setTimeout(() => {\n      if (disposed) return\n      dispose()\n      dbnHooks.done({ phase: 'ueg', reason: 'completed' })\n    }, 700)")
    replace('authenticate nested messages', '    if (event.source !== inner.contentWindow) return', '    if (disposed || dismissed || event.source !== inner.contentWindow || event.origin !== window.location.origin) return\n    if (event.data && event.data.type === \'dbn550c:error\') { dbnHooks.error(new Error(String(event.data.message || \'550C nested runtime failed\'))); return }')
    replace('immediate nested teardown', '  const record = { dispose: dismiss, dismiss: dismiss }', [
      '  const dispose = () => {',
      '    if (disposed) return', '    disposed = true',
      '    if (fadeTimer !== null) window.clearTimeout(fadeTimer)',
      '    if (watchdog !== null) window.clearTimeout(watchdog)',
      "    inner.removeEventListener('load', onLoad)", "    inner.removeEventListener('error', onError)",
      "    window.removeEventListener('message', onMessage)",
      '    if (captionDispose !== null) { captionDispose(); captionDispose = null }',
      '    frame.remove()', '    dbnOwnedNodes.delete(frame)', '  }',
      "  const onError = () => { if (!disposed && !dismissed) dbnHooks.error(new Error('550C UEG frame failed to load')) }",
      "  inner.addEventListener('error', onError)",
      "  watchdog = window.setTimeout(() => { if (!disposed && !dismissed) dbnHooks.error(new Error('550C UEG first-frame watchdog expired')) }, 12000)",
      '  const record = { dispose: dispose, dismiss: dismiss, frame: frame, inner: inner, skip: () => {',
      '    if (disposed || dismissed) return',
      "    inner.contentWindow.document.dispatchEvent(new inner.contentWindow.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))",
      '  } }',
    ].join('\n'))
  }
  if (path === 'src/client.js') {
    replace('real injected React', "const React = require('react')", '')
    replace('owned row style id', "const ROW_STYLE_ID = 'dsh-550c-boot-row-style'", "const ROW_STYLE_ID = 'dbn550c-row-' + dbnInstance")
    replace('owned caption style id', "const CAPTION_STYLE_ID = 'dsh-550c-boot-caption'", "const CAPTION_STYLE_ID = 'dbn550c-caption-' + dbnInstance")
    replace('owned host style id', "const HOST_SHEET_ID = 'dsh-550c-boot-host'", "const HOST_SHEET_ID = 'dbn550c-host-' + dbnInstance")
    replace('remove standalone first-frame global', "const FIRST_FRAME_GLOBAL = '__dsh550cFirstFrame'", '')
    replace('remove standalone version global', "const VERSION_GLOBAL = '__dsh550cVersion'", '')
    replace('Nexus update route', "const UPDATE_ROUTE = '/dsh-550c-boot/update'", "const UPDATE_ROUTE = dbnBase + '/update'")
    replace('remove standalone apply route', "const APPLY_ROUTE = '/dsh-550c-boot/update/apply'", '')
    replace('remove standalone install spec', "const INSTALL_SPEC = 'dsh-550c-boot@latest'", '')
    between('native firstframe delegation', 'function endFirstFrame() {', '/**\n * Make the Desktop window', [
      'function endFirstFrame(host) {', '  dbnHooks.ready(dbnCaptionDetail(host || (liveOverlay && liveOverlay.host) || document.body))', '}', '',
    ].join('\n'))
    replace('tracked native caption disposer', 'function adaptCaption(host) {', 'function dbnNativeAdaptCaption(host) {')
    replace('body precedes played marker', 'function mountOverlay(force) {', "function mountOverlay(force) {\n  if (document.body === null) throw new Error('550C requires document.body before start')")
    replace('remove deferred autostart', "    document.addEventListener('DOMContentLoaded', () => mountOverlay(force), { once: true })", "    throw new Error('550C body disappeared during startup')")
    replace('record before startup', '  startOverlayShow(record, mode)\n  liveOverlay = record', '  liveOverlay = record\n  startOverlayShow(record, mode)')
    replace('owned splash nodes', '  document.body.appendChild(host)', '  dbnOwnedNodes.add(host)\n  dbnOwnedNodes.add(dragBand)\n  document.body.appendChild(host)')
    replace('idempotent splash dispose', '  record.dispose = () => {', '  record.dispose = () => {\n    if (record.disposed) return\n    record.disposed = true')
    replace('done at original final disposal', '    if (!pluginTornDown) startLoginPhase()', "    dbnOwnedNodes.delete(host)\n    dbnOwnedNodes.delete(dragBand)\n    if (!pluginTornDown) dbnHooks.done({ phase: 'splash', reason: record.reason || 'disposed' })")
    replace('finish guard after disposal', '    if (record.finished) return', '    if (record.finished || record.disposed) return')
    replace('retain real completion reason', '    record.finished = true', '    record.finished = true\n    record.reason = reason')
    replace('startup watchdog error', "    console.error('[dsh-550c-boot] watchdog fired; dismissing the splash')\n    record.finish()", "    dbnHooks.error(new Error('550C splash watchdog expired'))")
    replace('Nexus owns every splash firstframe', '    if (!uegOwnsFirstFrame) endFirstFrame()', '    endFirstFrame()')
    replace('genuine rejection error', "    record.show.start().then(() => record.finish('played'), () => record.finish('skipped'))", "    record.show.start().then(() => record.finish('played'), error => {\n      if (error === CANCELLED) record.finish('skipped')\n      else dbnHooks.error(error)\n    })")
    replace('surface actual startup error', "    console.error('[dsh-550c-boot] show failed to start', error)\n    record.finish()", '    dbnHooks.error(error)')
    // Native settings graph is installed explicitly by the adapter with the real
    // owner. The original automatic plugin/apply integration is never evaluated.
    const start = 'const bootSplash = mountOverlay(false)'
    const tail = code.indexOf(start)
    if (tail < 0 || code.split(start).length !== 2 || !code.slice(tail).includes('exports.apply = apply')) throw new Error(path + ': automatic boot/export tail anchor drift')
    replace('remove automatic boot and exports', code.slice(tail), '')
  }
  return { code, transforms }
}

export function create550cFactory({ sources, adapter }) {
  const parts = PARTS.map(path => ({ path, ...transform550cSource(path, sources[path]) }))
  const anchor = 'export function createNexus550cAdapter('
  if (typeof adapter !== 'string' || adapter.split(anchor).length !== 2) throw new Error('550C adapter export anchor drift')
  const adapterCode = adapter.replace(anchor, 'function createNexus550cAdapter(')
  const prefix = [
    '/* Generated by scripts/build-550c.mjs. Upstream ' + UPSTREAM_COMMIT + '. */',
    '(function (global) {', "'use strict'", 'let sequence = 0',
    'global.__DBN_550C_FACTORY__ = function (React, options) {',
    'options = options || {}', 'const dbnInstance = String(++sequence)',
    "const dbnBase = String(options.base || '').replace(/\\/$/, '')",
    'const dbnOwnedStyles = new Set()', 'const dbnOwnedNodes = new Set()', 'const dbnOwnedCaptions = new Set()',
    'const dbnQrLoads = new Map()', 'const dbnQrDecodes = new Set()', 'let dbnClosed = false',
    'const dbnHooks = { ready() {}, done() {}, error() {} }',
    "function dbnStorage() { if (dbnClosed) throw new Error('550C settings disposed'); if (!options.storage || typeof options.storage.getItem !== 'function' || typeof options.storage.setItem !== 'function') throw new TypeError('550C requires the real parent storage'); return options.storage }",
    "function dbnAudioGain(kind) { const mix = options.audioMix; const value = mix && Object.prototype.hasOwnProperty.call(mix, kind) ? mix[kind] : 1; return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1 }",
    "function dbnSetAudioMix(input) { const mix = {}; for (const kind of ['video', 'suite', 'music', 'voice', 'effects']) { const value = input && Object.prototype.hasOwnProperty.call(input, kind) ? input[kind] : 1; mix[kind] = typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1 } options.audioMix = mix }",
    'function dbnAppendStyle(style) { if (dbnClosed) return; dbnOwnedStyles.add(style); document.head.appendChild(style) }',
    "function dbnPreview(kind) { if (!dbnClosed && typeof options.preview === 'function') return options.preview(kind) }",
    'function dbnCaptionDetail(host) {',
    "  const detail = { phase: liveLogin ? 'ueg' : 'splash', platform: document.documentElement.dataset.platform || '', fullscreen: document.documentElement.dataset.fullscreen === 'true' }",
    "  if (host) detail.captionSymbol = getComputedStyle(host).getPropertyValue('--caption-symbol').trim() || '#e8a020'",
    '  return detail', '}',
    'function adaptCaption(host) {',
    '  const nativeDispose = dbnNativeAdaptCaption(host)',
    "  if (typeof nativeDispose !== 'function') return nativeDispose",
    '  const dispose = () => { if (dbnOwnedCaptions.delete(dispose)) nativeDispose() }',
    '  dbnOwnedCaptions.add(dispose); return dispose', '}',
    // Upstream references this helper but does not define it in tracked sources.
    // Native scripts/media/timers stay native; this only supplies the omitted URL loader.
    'function loadQrScript(name) {',
    "  if (dbnClosed) return Promise.reject(new Error('550C settings disposed'))",
    "  if (!['jsqr.js', 'qrcode-gen.js'].includes(name)) return Promise.reject(new Error('Unknown 550C QR resource'))",
    '  if (dbnQrLoads.has(name)) return dbnQrLoads.get(name).promise',
    '  const script = document.createElement(\'script\'); script.src = dbnBase + \'/ueg/assets/\' + name',
    '  let rejectLoad; const promise = new Promise((resolve, reject) => {',
    '    rejectLoad = reject; script.onload = () => resolve();',
    "    script.onerror = () => { dbnQrLoads.delete(name); script.remove(); reject(new Error('550C QR resource failed: ' + name)) }",
    '  })',
    '  dbnQrLoads.set(name, { promise, script, reject: rejectLoad }); document.head.appendChild(script); return promise', '}',
  ].join('\n')
  const bridge = [
    'return createNexus550cAdapter(React, options, {',
    'hooks: dbnHooks, components: { SettingsRow, SchemeRow, MusicRow, LoginRow, VersionRow, SkinPromoRow, Panel550c }, PANEL_SLOTS,',
    'readMode, readLoginScreen, mountOverlay, mountUegCinema, adaptCaption,',
    'settingsNative: {',
    '  fields: { mode: [MODE_KEY, DEFAULT_MODE, MODE_VALUES], scheme: [SCHEME_KEY, DEFAULT_SCHEME, SCHEME_VALUES], login: [LOGIN_KEY, \'off\', LOGIN_VALUES],',
    '    voice: [LOGIN_VOICE_KEY, \'off\', LOGIN_VOICES.map(item => item.id)], autoplay: [LOGIN_AUTOPLAY_KEY, \'on\', LOGIN_AUTOPLAYS.map(item => item.id)],',
    '    speed: [LOGIN_SPEED_KEY, \'normal\', LOGIN_SPEEDS.map(item => item.id)], user: [LOGIN_USER_KEY, \'\'], photo: [LOGIN_PHOTO_KEY, \'\'], qrText: [LOGIN_QR_TEXT_KEY, \'\'], qrPayload: [LOGIN_QR_KEY, \'\'] },',
    '  cards: LOGIN_CARD_KEYS, cardKey: LOGIN_CARD_KEY,',
    '  keys: { index: BGM_INDEX_KEY, data: BGM_DATA_KEY, current: BGM_CURRENT_KEY, enabled: BGM_ENABLED_KEY, volume: BGM_VOLUME_KEY, fade: BGM_FADE_KEY },',
    '  fadeMin: BGM_FADE_MIN_MS, fadeMax: BGM_FADE_MAX_MS,',
    '  bgmCapBytes: BGM_CAP_BYTES, sniffAudioMime, bgmCanPlayType, bytesToBase64,',
    "  bgmDefaults: { enabled: false, volume: BGM_DEFAULT_VOLUME, fade: BGM_DEFAULT_FADE_MS, current: '' },",
    '  readBgmIndex, readBgmCurrent, readBgmEnabled, readBgmVolume, readBgmFade, importBgmFile, renameInIndex, previewBgm, stopBgmNow, decodeQrImage, makeQrPayload, loadQrScript, setAudioMix: dbnSetAudioMix,',
    '},',
    'state: dsh550cState,',
    'setClosed(value) { dbnClosed = value; pluginTornDown = value },',
    "skip() { if (liveLogin && typeof liveLogin.skip === 'function') liveLogin.skip(); else if (liveOverlay) liveOverlay.skip() },",
    'teardown() {',
    '  pluginTornDown = true; dbnClosed = true;',
    '  for (const cancel of [...dbnQrDecodes]) cancel(); dbnQrDecodes.clear();',
    '  if (liveLogin) liveLogin.dispose(); liveLogin = null;',
    '  if (liveOverlay) liveOverlay.dispose(); liveOverlay = null;',
    '  if (bootFadeTimer !== null) window.clearTimeout(bootFadeTimer); bootFadeTimer = null;',
    '  stopBgmNow(true);',
    '  for (const release of [...dbnOwnedCaptions]) release();',
    '  for (const node of dbnOwnedNodes) node.remove(); dbnOwnedNodes.clear();',
    '  for (const style of dbnOwnedStyles) style.remove(); dbnOwnedStyles.clear();',
    "  for (const item of dbnQrLoads.values()) { item.script.onload = null; item.script.onerror = null; item.script.remove(); item.reject(new Error('550C settings disposed')) } dbnQrLoads.clear();",
    '},', '})', '}', '})(window)', '',
  ].join('\n')
  const code = prefix + '\n' + parts.map(part => '\n/* upstream: ' + part.path + ' */\n' + part.code).join('\n') + '\n' + adapterCode + '\n' + bridge
  new Script(code, { filename: '550c-engine.js' })
  const report = { schemaVersion: 1, upstreamCommit: UPSTREAM_COMMIT, parts: parts.map(({ path, transforms }) => ({ path, transforms })) }
  return { code, report }
}

/** Derived HTML only: preserve all upstream markup/styles/media, bridge actual
 * desktop-proxy storage through authenticated native postMessage, never copy keys. */
export function transform550cUeg(input) {
  let html = input.replace(/\r\n/g, '\n')
  const transforms = []
  const replace = (label, before, after, expected = 1) => {
    const actual = html.split(before).length - 1
    if (actual !== expected) throw new Error('preview/ueg.html: ' + label + ' anchor expected ' + expected + ', got ' + actual)
    html = html.split(before).join(after)
    transforms.push({ label, count: actual })
  }
  replace('native nested startup errors', '<head>', [
    '<head>', '<script>',
    '(function () {',
    '  function report(value) {',
    "    const message = String(value && value.message || value || '550C nested startup failed')",
    "    try { window.parent.postMessage({ type: 'dbn550c:error', message: message }, window.location.origin === 'null' ? '*' : window.location.origin) } catch (_) {}",
    '  }',
    "  window.addEventListener('error', event => report(event.error || event.message))",
    "  window.addEventListener('unhandledrejection', event => report(event.reason))",
    '})()', '</script>',
  ].join('\n'))
  replace('native UEG voice output gain', '  function playLine(n) {', [
    '  function playLine(n) {',
    '    let dbnVoice = 1',
    "    try { const mix = window.parent.__DBN_550C_AUDIO_MIX__; const value = mix && Object.prototype.hasOwnProperty.call(mix, 'voice') ? mix.voice : 1; if (typeof value === 'number' && Number.isFinite(value)) dbnVoice = Math.min(1, Math.max(0, value)) } catch (_) {}",
    '    if (dbnVoice === 0) return',
  ].join('\n'))
  replace('native UEG element gain', '    activeAudio = audio', '    audio.volume = dbnVoice\n    activeAudio = audio')
  replace('real outer storage supplies photo', "try { photoValue = window.localStorage.getItem('dsh-550c-boot:login-photo') } catch { photoValue = null }", "try { photoValue = window.parent.__DBN_550C_STORAGE__.getItem('dsh-550c-boot:login-photo') } catch { photoValue = null }")
  replace('guard original photo bridge origin', 'if (event.source !== window.parent) return', 'if (event.source !== window.parent || event.origin !== window.location.origin) return')
  replace('real outer storage supplies QR', 'try { return window.localStorage.getItem("dsh-550c-boot:login-qr") } catch { return null }', 'try { return window.parent.__DBN_550C_STORAGE__.getItem("dsh-550c-boot:login-qr") } catch { return null }')
  replace('all 40 legal QR versions', '    if (!(count >= 21 && count <= 57)) return false', '    if (!(count >= 21 && count <= 177 && (count - 21) % 4 === 0)) return false')
  // Preserve the 146px CSS box; a bounded backing bitmap keeps every module
  // drawable and supplies the four-module quiet zone. At v40 this is 740px
  // (2.09 MiB RGBA, at most 31,329 module visits). Dense previews may need zoom.
  replace('bounded QR backing resolution and quiet zone', [
    '    const size = 146', '    const quiet = 6',
    '    const cell = Math.floor((size - quiet * 2) / count)',
    '    const origin = Math.round((size - cell * count) / 2)',
  ].join('\n'), [
    '    const cell = Math.max(4, Math.floor((146 - 12) / count))',
    '    const quiet = cell * 4',
    '    const size = count * cell + quiet * 2',
    '    const origin = quiet',
  ].join('\n'))
  replace('guarded QR consumer', '  const qrCustom = drawCustomQr(readQrPayload())', [
    '  const qrCustom = drawCustomQr(readQrPayload())',
    '  const dbnQrMessage = event => {',
    '    if (event.source !== window.parent || event.origin !== window.location.origin) return',
    '    const data = event.data',
    "    if (!data || data.type !== 'ueg:qr' || typeof data.qr !== 'string') return",
    '    drawCustomQr(data.qr)',
    '  }',
    "  window.addEventListener('message', dbnQrMessage)",
    "  try { window.parent.postMessage('ueg:need-qr', window.location.origin === 'null' ? '*' : window.location.origin) } catch (_) {}",
    '  // dbn550c QR bridge end',
  ].join('\n'))
  // Source+origin checks remain mandatory when a custom desktop scheme has an
  // opaque origin. targetOrigin '*' is necessary only for that browser case.
  replace('opaque-scheme photo target', "window.parent.postMessage('ueg:need-photo', '*')", "window.parent.postMessage('ueg:need-photo', window.location.origin === 'null' ? '*' : window.location.origin)")
  return { html, transforms }
}

export async function build550c(root = resolve(import.meta.dirname, '..')) {
  const vendor = resolve(root, 'assets/550c-upstream')
  const provenance = JSON.parse(await readFile(resolve(vendor, 'nexus-provenance.json'), 'utf8'))
  if (provenance.upstream.commit !== UPSTREAM_COMMIT || provenance.files.length !== 86) throw new Error('550C vendored provenance drift')
  await restore550cSource(root, provenance)
  for (const file of provenance.files) {
    const bytes = await readFile(resolve(vendor, file.path))
    if (bytes.length !== file.bytes || createHash('sha256').update(bytes).digest('hex') !== file.sha256) throw new Error('550C vendored bytes changed: ' + file.path)
  }
  const sources = Object.fromEntries(await Promise.all(PARTS.map(async path => [path, await readFile(resolve(vendor, path), 'utf8')])))
  const result = create550cFactory({ sources, adapter: await readFile(resolve(root, 'src/client/550c-adapter.js'), 'utf8') })
  const ueg = transform550cUeg(await readFile(resolve(vendor, 'preview/ueg.html'), 'utf8'))
  result.report.derivedUeg = { source: 'preview/ueg.html', output: 'nexus-ueg.html', transforms: ueg.transforms }
  await writeFile(resolve(root, 'lib/550c-engine.js'), result.code)
  await writeFile(resolve(vendor, 'nexus-ueg.html'), ueg.html)
  await writeFile(resolve(vendor, 'nexus-transforms.json'), JSON.stringify(result.report, null, 2) + '\n')
  return { path: 'lib/550c-engine.js', bytes: Buffer.byteLength(result.code), parts: PARTS.length, verifiedFiles: provenance.files.length }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(await build550c()))
}
