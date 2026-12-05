/** Token-scoped, host-only resources for the vendored 550C engine. */
import { constants } from 'node:fs'
import { lstat, open } from 'node:fs/promises'
import { dirname, parse, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import { parseRange } from './assets.js'

const PACKAGE = 'dsh-550c-boot'
const PACKAGE_URL = 'https://www.npmjs.com/package/dsh-550c-boot'
const UPDATE_LIMIT = 256 * 1024
const UPDATE_TIMEOUT = 6000
const REGISTRIES = [
  ['npmmirror', 'https://registry.npmmirror.com/dsh-550c-boot/latest'],
  ['npmjs', 'https://registry.npmjs.org/dsh-550c-boot/latest'],
]
const MANAGED_HINT = '550C 随 Nexus 统一维护；请通过 Nexus 插件更新获取新版，不单独安装上游插件。'

function validatePlan(base, nonce) {
  if (typeof base !== 'string' || !/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+$/.test(base)) {
    throw new TypeError('550C base must be a token-scoped absolute path without a trailing slash')
  }
  if (typeof nonce !== 'string' || nonce.length === 0 || nonce.length > 2048) {
    throw new TypeError('550C nonce must be a nonempty string of at most 2048 characters')
  }
}

export function build550cPlan({ base, nonce }) {
  validatePlan(base, nonce)
  return { base, url: base + '/frame', nonce, timeoutMs: 180000 }
}

function scriptJson(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, c => ({
    '<': '\\u003c', '>': '\\u003e', '&': '\\u0026', '\u2028': '\\u2028', '\u2029': '\\u2029',
  })[c])
}

function send(req, res, status, body, type = 'text/plain; charset=utf-8', headers = {}) {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8')
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': String(bytes.length),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'no-referrer',
    ...headers,
  })
  res.end(req.method === 'HEAD' ? undefined : bytes)
}

function json(req, res, status, value, headers) {
  send(req, res, status, JSON.stringify(value), 'application/json; charset=utf-8', headers)
}

// Source-controlled resource names only: request data never becomes a disk path.
function resourceMap(root, enginePath) {
  const files = new Map([['/engine.js', { file: resolve(enginePath), type: 'text/javascript; charset=utf-8' }]])
  const add = (url, path, type) => files.set(url, { file: resolve(root, path), type })
  for (const name of ['jsqr.js', 'qrcode-gen.js', 'ueg-land.js']) {
    add('/ueg/assets/' + name, 'preview/assets/' + name, 'text/javascript; charset=utf-8')
    if (name !== 'ueg-land.js') add('/assets/' + name, 'preview/assets/' + name, 'text/javascript; charset=utf-8')
  }
  for (const name of ['ueg-seal-white.png', 'ueg-lockup-white.png', 'ueg-lockup-noglobe.png']) {
    add('/ueg/assets/' + name, 'preview/assets/' + name, 'image/png')
  }
  for (const gender of ['female', 'male']) for (let i = 1; i <= 5; i++) {
    const name = 'voice-' + gender + '-' + i + '.wav'
    add('/ueg/voice/' + name, 'preview/voice/' + name, 'audio/wav')
  }
  return files
}

async function openRegular(file) {
  // lstat every ancestor as well as the leaf: a linked directory must not escape
  // the packaged allowlist. O_NOFOLLOW additionally closes the leaf-swap window.
  const leaf = await lstat(file)
  if (!leaf.isFile() || leaf.isSymbolicLink()) throw new Error('resource unavailable')
  const drive = parse(file).root
  for (let dir = dirname(file); dir && dir !== drive; dir = dirname(dir)) {
    const entry = await lstat(dir)
    if (!entry.isDirectory() || entry.isSymbolicLink()) throw new Error('resource unavailable')
  }
  const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
  try {
    const stat = await handle.stat()
    if (!stat.isFile() || stat.dev !== leaf.dev || stat.ino !== leaf.ino) throw new Error('resource changed')
    return { handle, size: stat.size }
  } catch (error) {
    await handle.close()
    throw error
  }
}

async function serveResource(req, res, entry) {
  let handle
  try {
    const opened = await openRegular(entry.file)
    handle = opened.handle
    const range = parseRange(req.headers?.range, opened.size)
    if (range?.invalid) {
      send(req, res, 416, 'range not satisfiable', undefined, { 'Content-Range': 'bytes */' + opened.size })
      return
    }
    const headers = {
      'Content-Type': entry.type,
      'Content-Length': String(range ? range.end - range.start + 1 : opened.size),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    }
    if (range) headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + opened.size
    res.writeHead(range ? 206 : 200, headers)
    if (req.method === 'HEAD' || opened.size === 0) res.end()
    else await pipeline(handle.createReadStream({ ...(range || {}), autoClose: false }), res)
  } catch {
    if (!res.headersSent) send(req, res, 404, 'resource unavailable')
    else if (!res.destroyed) res.destroy()
  } finally {
    if (handle) await handle.close().catch(() => {})
  }
}

function rewriteUeg(html, base) {
  // Leave relative URLs, scripts and the nested UEG postMessage contract intact.
  // Rewrite only upstream absolute resource prefixes in quoted URL values.
  return html.replace(/(["'\x60(])\/(?:ueg\/)?(assets|voice)\//g, (_, quote, dir) => quote + base + '/ueg/' + dir + '/')
}

function frameScript(base, nonce, cspNonce, audioMix) {
  return '(' + bootstrapFrame.toString() + ')(' + scriptJson({ base, nonce, cspNonce, audioMix }) + ');'
}

// This function is serialized into the frame, so it has no host-side closures.
function bootstrapFrame(config) {
  const base = config.base
  const nonce = config.nonce
  const parent = window.parent
  const ephemeral = new URLSearchParams(window.location.search).get('ephemeral') === '1'
  function boundedMix(input) {
    const mix = {}
    for (const kind of ['video', 'suite', 'music', 'voice', 'effects']) {
      const value = input && Object.prototype.hasOwnProperty.call(input, kind) ? input[kind] : 1
      mix[kind] = typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1
    }
    return mix
  }
  let audioMix = boundedMix(config.audioMix)
  let initialized = !ephemeral, loaded = false, engineSettings = null, storage
  if (ephemeral) {
    const changes = new Map()
    storage = {
      getItem(key) { key = String(key); return changes.has(key) ? changes.get(key) : parent.localStorage.getItem(key) },
      setItem(key, value) { changes.set(String(key), String(value)) },
      removeItem(key) { changes.set(String(key), null) },
    }
  } else storage = parent.localStorage
  window.__DBN_550C_STORAGE__ = storage
  const notice = document.getElementById('nexus-550c-error')
  let origin, engine, observer, readyTimer, hardTimer, finished = false, started = false, disposed = false
  const script = document.createElement('script')
  const listeners = []
  function listen(name, callback) {
    window.addEventListener(name, callback, name === 'error')
    listeners.push([name, callback])
  }
  function cleanup() {
    clearTimeout(readyTimer)
    clearTimeout(hardTimer)
    if (observer) observer.disconnect()
    for (const [name, callback] of listeners) window.removeEventListener(name, callback, name === 'error')
    listeners.length = 0
    script.onload = script.onerror = null
    if (window.__DBN_550C_STORAGE__ === storage) delete window.__DBN_550C_STORAGE__
    if (window.__DBN_550C_AUDIO_MIX__ === audioMix) delete window.__DBN_550C_AUDIO_MIX__
    if (engine && !disposed) {
      disposed = true
      try { engine.dispose() } catch { /* terminal cleanup stays fail-open */ }
    }
  }
  function post(type, detail) {
    try { if (origin) parent.postMessage({ ns: 'dbn-550c', v: 1, nonce, type, detail }, origin) }
    catch { /* parent navigation must not interrupt terminal cleanup */ }
  }
  function fail(error) {
    if (finished) return
    finished = true
    const message = String(error && error.message || error || '550C failed').slice(0, 512)
    notice.textContent = '550C: ' + message
    notice.hidden = false
    post('error', { message })
    cleanup()
  }
  function done() {
    if (finished) return
    finished = true
    post('done', null)
    cleanup()
  }
  function ready(detail) {
    if (finished) return
    clearTimeout(readyTimer)
    const captionSymbol = detail && typeof detail.captionSymbol === 'string' ? detail.captionSymbol.slice(0, 64) : ''
    post('ready', { captionSymbol })
  }
  function start() {
    if (started || finished || !initialized || !loaded) return
    started = true
    try {
      if (typeof window.__DBN_550C_FACTORY__ !== 'function') throw new Error('550C factory unavailable')
      window.__DBN_550C_AUDIO_MIX__ = audioMix
      engine = window.__DBN_550C_FACTORY__(null, {
        mode: 'engine', base, storage, ephemeral, engineSettings, audioMix,
        onReady: ready, onDone: done, onError: fail,
      })
      if (!engine || typeof engine.start !== 'function' || typeof engine.dispose !== 'function') throw new Error('invalid 550C engine')
      if (finished) { cleanup(); return }
      const requested = new URLSearchParams(window.location.search).get('preview')
      const preview = requested === 'splash' || requested === 'ueg' ? requested : undefined
      const result = engine.start({ preview })
      if (result && typeof result.catch === 'function') result.catch(fail)
    } catch (error) { fail(error) }
  }
  try {
    origin = parent.location.origin
    if (!origin || origin === 'null' || origin !== window.location.origin) throw new Error('same-origin parent required')
    const source = parent.document.documentElement
    function mirror() {
      for (const name of ['data-platform', 'data-fullscreen']) {
        const value = source.getAttribute(name)
        if (value === null) document.documentElement.removeAttribute(name)
        else document.documentElement.setAttribute(name, value)
      }
    }
    mirror()
    observer = new MutationObserver(mirror)
    observer.observe(source, { attributes: true, attributeFilter: ['data-platform', 'data-fullscreen'] })
    listen('message', event => {
      const data = event.data
      if (event.source !== parent || event.origin !== origin || !data || data.ns !== 'dbn-550c' || data.v !== 1 || data.nonce !== nonce) return
      if (data.type === 'init' && !started) {
        if (ephemeral && (!data.detail || data.detail.ephemeral !== true)) return
        if (ephemeral) {
          engineSettings = data.detail.engineSettings || null
          audioMix = boundedMix(data.detail.audioMix)
        }
        initialized = true
        start()
      }
      if (data.type === 'dispose') { finished = true; cleanup() }
    })
    listen('pagehide', () => { finished = true; cleanup() })
    listen('error', event => fail(event.error || event.message || '550C resource failed'))
    listen('unhandledrejection', event => fail(event.reason || '550C promise rejected'))
    readyTimer = setTimeout(() => fail(new Error('550C ready timeout')), 10000)
    hardTimer = setTimeout(() => fail(new Error('550C engine timeout')), 180000)
    script.src = base + '/engine.js'
    script.nonce = config.cspNonce
    script.onload = () => { loaded = true; start() }
    script.onerror = () => fail(new Error('550C engine load failed'))
    document.head.appendChild(script)
  } catch (error) { fail(error) }
}

function frameHeaders(cspNonce) {
  // Desktop forwards dsh-app://app through HTTP: only the document knows its origin.
  // 'self' intentionally allows same-origin scripts beyond the fixed file list;
  // the nonced bootstrap, route allowlist and parent-message checks remain intact.
  return {
    'Content-Security-Policy': "default-src 'none'; script-src 'nonce-" + cspNonce + "' 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: data:; font-src data:; frame-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  }
}

function validVersion(value) {
  return typeof value === 'string' && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(value) && value.length <= 128
}

function compareVersions(left, right) {
  const split = version => version.split('+')[0].split('-')
  const [a, ...preA] = split(left), [b, ...preB] = split(right)
  const aa = a.split('.').map(BigInt), bb = b.split('.').map(BigInt)
  for (let i = 0; i < 3; i++) if (aa[i] !== bb[i]) return aa[i] > bb[i] ? 1 : -1
  const ap = preA.join('-'), bp = preB.join('-')
  if (ap === bp) return 0
  if (!ap || !bp) return ap ? -1 : 1
  const ax = ap.split('.'), bx = bp.split('.')
  for (let i = 0; i < Math.max(ax.length, bx.length); i++) {
    if (ax[i] === bx[i]) continue
    if (ax[i] === undefined) return -1
    if (bx[i] === undefined) return 1
    const an = /^\d+$/.test(ax[i]), bn = /^\d+$/.test(bx[i])
    if (an && bn) return BigInt(ax[i]) > BigInt(bx[i]) ? 1 : -1
    if (an !== bn) return an ? -1 : 1
    return ax[i] > bx[i] ? 1 : -1
  }
  return 0
}

async function registryVersion(url) {
  const controller = new AbortController()
  let timer
  let reader
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => { controller.abort(); reject(new Error('registry timeout')) }, UPDATE_TIMEOUT)
  })
  try {
    return await Promise.race([deadline, (async () => {
      const response = await fetch(url, { signal: controller.signal, redirect: 'error', headers: { Accept: 'application/json' } })
      if (!response.ok) throw new Error('registry HTTP ' + response.status)
      const declared = response.headers.get('content-length')
      if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > UPDATE_LIMIT)) throw new Error('registry response too large')
      if (!response.body || typeof response.body.getReader !== 'function') throw new Error('registry body unavailable')
      reader = response.body.getReader()
      let size = 0
      const chunks = []
      while (true) {
        const next = await reader.read()
        if (next.done) break
        size += next.value.byteLength
        if (size > UPDATE_LIMIT) throw new Error('registry response too large')
        chunks.push(Buffer.from(next.value))
      }
      const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (!validVersion(data?.version)) throw new Error('registry version invalid')
      let tarball = null
      if (typeof data.dist?.tarball === 'string') {
        try {
          const parsed = new URL(data.dist.tarball)
          if (parsed.protocol === 'https:' && ['registry.npmjs.org', 'registry.npmmirror.com'].includes(parsed.hostname) && !parsed.username && !parsed.password) tarball = parsed.href
        } catch { /* optional metadata is never fetched */ }
      }
      return { latest: data.version, tarball }
    })()])
  } finally {
    clearTimeout(timer)
    controller.abort()
    if (reader) void reader.cancel().catch(() => {})
  }
}

/** mountRoutes-compatible routes; trust is the existing Nexus request fence. */
export function create550cRoutes({ base, nonce, trust, root, enginePath, version, upstreamVersion, upstreamCommit, getAudioMix }) {
  validatePlan(base, nonce)
  if (typeof root !== 'string' || !root || typeof enginePath !== 'string' || !enginePath) throw new TypeError('550C resource roots required')
  const files = resourceMap(root, enginePath)
  // The builder adds the guarded QR/photo bridge to this derived document.
  // A missing build artifact must fail closed; never fall back to pristine HTML.
  const uegPath = resolve(root, 'nexus-ueg.html')
  const cspNonce = randomBytes(24).toString('base64url')
  const buildHtml = (audioMix) => '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>550C</title><style>html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#000;color:#fff}#nexus-550c-error{position:fixed;inset:24px;z-index:2147483647;white-space:pre-wrap;font:14px monospace}</style></head><body><pre id="nexus-550c-error" hidden></pre><script nonce="' + cspNonce + '">' + frameScript(base, nonce, cspNonce, audioMix) + '</script></body></html>'
  const updateBase = {
    current: validVersion(upstreamVersion) ? upstreamVersion : null,
    latest: null, state: 'unknown', source: null, tarball: null,
    package: PACKAGE, url: PACKAGE_URL, profile: null,
    canApply: false, reason: 'nexus-managed', hint: MANAGED_HINT,
    nexusVersion: typeof version === 'string' ? version : null,
    upstreamCommit: typeof upstreamCommit === 'string' ? upstreamCommit : null,
  }
  return [{
    kind: 'prefix', path: base,
    handler: async (req, res) => {
      try {
        let rejection
        try { rejection = typeof trust === 'function' ? await trust(req) : { reject: true } }
        catch { rejection = { reject: true } }
        if (rejection && rejection.reject !== false) {
          const status = Number.isInteger(rejection.status) && rejection.status >= 400 && rejection.status <= 599 ? rejection.status : 403
          json(req, res, status, { ok: false, error: 'request rejected' })
          return
        }
        const raw = typeof req.url === 'string' ? req.url.split('?')[0] : ''
        if (!raw.startsWith(base + '/')) { send(req, res, 404, 'not found'); return }
        // No percent decoding is needed for the fixed ASCII manifest. Rejecting
        // encodings outright also rejects double encoding and encoded separators.
        if (raw.length > 8192 || /[%\\#\x00-\x20]/.test(raw) || raw.includes('//') || raw.split('/').some(part => part === '.' || part === '..')) {
          send(req, res, 400, 'bad path'); return
        }
        const suffix = raw.slice(base.length)
        if (suffix === '/update/apply') {
          if (req.method !== 'POST') { json(req, res, 405, { ok: false, error: 'method not allowed' }, { Allow: 'POST' }); return }
          json(req, res, 409, { ok: false, canApply: false, reason: 'nexus-managed', hint: MANAGED_HINT, url: PACKAGE_URL })
          return
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          json(req, res, 405, { ok: false, error: 'method not allowed' }, { Allow: 'GET, HEAD' }); return
        }
        if (suffix === '/frame') {
          const html = buildHtml(typeof getAudioMix === 'function' ? getAudioMix() : null)
          send(req, res, 200, html, 'text/html; charset=utf-8', frameHeaders(cspNonce))
          return
        }
        if (suffix === '/ueg/') {
          let handle
          try {
            const opened = await openRegular(uegPath)
            handle = opened.handle
            if (opened.size > 2 * 1024 * 1024) throw new Error('UEG document too large')
            const page = rewriteUeg(await handle.readFile('utf8'), base)
            send(req, res, 200, page, 'text/html; charset=utf-8')
          } catch { if (!res.headersSent) send(req, res, 404, 'resource unavailable') }
          finally { if (handle) await handle.close().catch(() => {}) }
          return
        }
        if (suffix === '/update') {
          if (req.method === 'HEAD') { json(req, res, 200, { ...updateBase, error: null }); return }
          const errors = []
          for (const [source, url] of REGISTRIES) {
            try {
              const result = await registryVersion(url)
              const state = updateBase.current ? (compareVersions(result.latest, updateBase.current) > 0 ? 'outdated' : 'current') : 'unknown'
              json(req, res, 200, { ...updateBase, ...result, state, source, error: null })
              return
            } catch (error) { errors.push(source + ': ' + String(error?.message || 'lookup failed').slice(0, 160)) }
          }
          json(req, res, 200, { ...updateBase, error: errors.join('; ') })
          return
        }
        const entry = files.get(suffix)
        if (entry) { await serveResource(req, res, entry); return }
        send(req, res, 404, 'not found')
      } catch {
        if (!res.headersSent) json(req, res, 500, { ok: false, error: '550C route failed' })
        else if (!res.destroyed) res.destroy()
      }
    },
  }]
}
