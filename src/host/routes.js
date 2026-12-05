/**
 * Host routes: four surfaces, one mount, one disposer.
 *
 *   GET /dsh-boot-nexus/boot.js     the runtime (immutable per version)
 *   GET /dsh-boot-nexus/plan.json   the live plan (no-store)
 *   GET /dsh-boot-nexus/health      a cheap liveness probe
 *   GET /dsh-boot-nexus/media/:id   one allowlisted clip, with Range support
 *
 * The route table is static. Nothing here registers a prefix that could swallow
 * `/plugins/<package>/client.js` — the failure the animation plugin hit when it
 * mounted its route as a prefix. `/media/` is a prefix, but its handler resolves
 * the id through the pool allowlist and never joins it onto a path.
 *
 * Every handler runs behind the trust fence: if `connection.requestRejection`
 * is missing or throws, the answer is 403, not "serve it anyway".
 */

import { constants, promises as fsp } from 'node:fs'
import { dirname } from 'node:path'
import { ensureMediaDirectory } from './asset-repository.js'
import { ROUTE_BASE } from '../shared/constants.js'
import { parseRange, resolveMedia } from './assets.js'

export function sendJson(res, status, value, headers = {}) {
  const body = Buffer.from(JSON.stringify(value), 'utf8')
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(body.length),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  })
  res.end(body)
}

/**
 * Fail-closed bridge to the host's connection service.
 *
 * `requestRejection` is the host's own decision (origin, auth, loopback rules);
 * Nexus does not re-implement it and does not weaken it. A missing service is a
 * rejection, because the alternative — serving a 100 MB video to any origin
 * because a dependency disappeared — is the wrong default for a boot overlay.
 */
export function createTrustFence(connection, { enabled = true } = {}) {
  return function check(req) {
    if (!enabled) return null
    if (!connection || typeof connection.requestRejection !== 'function') {
      return { reject: true, status: 403, reason: 'connection-unavailable' }
    }
    try {
      const result = connection.requestRejection(req)
      if (result === undefined || result === null || result === false) return null
      if (typeof result === 'string') return { reject: true, status: 403, reason: result }
      if (result.reject === false) return null
      return {
        reject: true,
        status: Number.isInteger(result.status) ? result.status : 403,
        reason: typeof result.reason === 'string' ? result.reason : 'request rejected',
      }
    } catch (error) {
      return { reject: true, status: 403, reason: `trust-check-failed: ${error.message}` }
    }
  }
}

export function sendRejection(res, rejection) {
  sendJson(res, rejection.status || 403, { ok: false, error: rejection.reason || 'request rejected' })
}

/** Read a small JSON body. The settings card sends one config document. */
export function readJsonBody(req, limit = 65536) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        const error = new Error('request body too large')
        error.status = 413
        reject(error)
        try { req.destroy() } catch { /* already gone */ }
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve(text.trim() === '' ? {} : JSON.parse(text))
      } catch (error) {
        const invalid = new Error('invalid JSON body')
        invalid.status = 400
        reject(invalid)
      }
    })
    req.on('error', reject)
  })
}

/** Stream from the verified handle so a changed path is never reopened. */
export async function serveFile(req, res, entry, { cache = 'public, max-age=86400' } = {}) {
  let handle, streamed = false
  try {
    await ensureMediaDirectory(dirname(entry.path))
    const before = await fsp.lstat(entry.path)
    if (!before.isFile() || before.isSymbolicLink()) throw Object.assign(new Error('media path blocked'), { status: 423 })
    handle = await fsp.open(entry.path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
    const stat = await handle.stat()
    await ensureMediaDirectory(dirname(entry.path))
    const after = await fsp.lstat(entry.path)
    if (!stat.isFile() || after.isSymbolicLink() || stat.ino !== before.ino || stat.dev !== before.dev || stat.ino !== after.ino || stat.dev !== after.dev) throw Object.assign(new Error('media changed during open'), { status: 423 })
    const size = stat.size
    const range = parseRange(req.headers?.range, size)
    const common = { 'Content-Type': entry.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' }
    if (range?.invalid) { res.writeHead(416, { ...common, 'Content-Range': 'bytes */' + size }); res.end(); return }
    const headers = range ? { ...common, 'Content-Range': 'bytes ' + range.start + '-' + range.end + '/' + size, 'Content-Length': String(range.end - range.start + 1) } : { ...common, 'Content-Length': String(size) }
    res.writeHead(range ? 206 : 200, headers)
    if (req.method === 'HEAD') { res.end(); return }
    const stream = handle.createReadStream(range ? { start: range.start, end: range.end } : {})
    streamed = true
    const onClose = () => stream.destroy()
    res.once('close', onClose)
    stream.once('close', () => res.off('close', onClose))
    stream.once('error', (error) => { try { res.destroy(error) } catch {} })
    stream.pipe(res)
  } catch (error) {
    if (!res.headersSent) sendJson(res, error.status || (error.code === 'MEDIA_PATH_BLOCKED' ? 423 : 404), { ok: false, error: 'media unavailable' })
    else try { res.destroy() } catch {}
  } finally {
    if (handle && !streamed) await handle.close().catch(() => {})
  }
}

/**
 * @param {{ getPlan: () => object, mediaPlan: object, runtime: string,
 *           version: string, trust: (req: object) => object|null,
 *           enabled?: () => boolean, uptime?: () => number,
 *           getConfig?: () => object, saveConfig?: (input: object) => Promise<object> }} deps
 */
export function createRoutes(deps) {
  const {
    getPlan,
    mediaPlan,
    runtime,
    version,
    trust,
    enabled = () => true,
    uptime = () => Math.round(process.uptime()),
    getConfig = () => ({}),
    saveConfig = async () => ({}),
    getPreview = null,
    assetRepository = null,
    appendDiag = () => {},
    mediaToken = '',
    iconPng = null,
  } = deps

  const guard = (handler) => async (req, res) => {
    const rejection = trust(req)
    if (rejection) {
      sendRejection(res, rejection)
      return
    }
    try {
      await handler(req, res)
    } catch (error) {
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: String(error?.message || error) })
      else try { res.end() } catch { /* response already gone */ }
    }
  }

  const route = (path, handler, kind = 'exact') => ({ kind, path, handler: guard(handler) })

  /*
   * Media is fetched by the runtime and played from a Blob URL, so the request
   * carries the same headers as /config. It still passes the host trust fence;
   * the token is a second factor that proves the request came from the page
   * that received this plan. The id is resolved through the allowlist.
   */
  const mediaRoute = (handler) => {
    const guarded = guard(handler)
    return async (req, res) => {
      if (mediaToken) {
        let token = ''
        try { token = new URL(String(req.url || ''), 'http://localhost').searchParams.get('t') || '' } catch { token = '' }
        if (token !== mediaToken) {
          sendJson(res, 403, { ok: false, error: 'media token rejected' })
          return
        }
      }
      return guarded(req, res)
    }
  }

  return [
    route(`${ROUTE_BASE}/boot.js`, (req, res) => {
      const body = Buffer.from(runtime, 'utf8')
      res.writeHead(200, {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Content-Length': String(body.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'ETag': `"dbn-${version}"`,
        'X-Content-Type-Options': 'nosniff',
      })
      if (req.method === 'HEAD') res.end()
      else res.end(body)
    }),

    route(`${ROUTE_BASE}/plan.json`, (req, res) => {
      sendJson(res, 200, getPlan(), { 'Cache-Control': 'no-store' })
    }),

    route(`${ROUTE_BASE}/health`, (req, res) => {
      const plan = getPlan()
      sendJson(res, 200, {
        ok: true,
        version,
        enabled: plan.enabled,
        clips: mediaPlan.clips.length,
        savers: mediaPlan.savers.length,
        uptime: uptime(),
      })
    }),

    route(`${ROUTE_BASE}/config`, async (req, res) => {
      if (req.method === 'GET') {
        sendJson(res, 200, await getConfig())
        return
      }
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'method not allowed' }, { Allow: 'GET, POST' })
        return
      }
      try {
        const body = await readJsonBody(req)
        const saved = await saveConfig(body)
        /* The settings card consumes the POST response as its new payload and
           reads it with the GET shape. Returning the narrow save result dropped
           suiteConfig/suiteTemplates/paths and made untouched suite fields
           render as '' or 0. Re-read the same payload GET serves. */
        const payload = await getConfig()
        sendJson(res, 200, { ...payload, ok: true, unchanged: saved && saved.unchanged === true })
      } catch (error) {
        sendJson(res, error.status || 500, { ok: false, error: String(error.message || error), code: error.code, issues: error.issues, digest: error.digest })
      }
    }),

    route(`${ROUTE_BASE}/preview`, async (req, res) => {
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }, { Allow: 'POST' }); return }
      if (!getPreview) { sendJson(res, 503, { ok: false, error: 'draft preview unavailable' }); return }
      try { const body = await readJsonBody(req); sendJson(res, 200, { ok: true, plan: await getPreview(body) }) }
      catch (error) { sendJson(res, error.status || 500, { ok: false, error: String(error.message || error), code: error.code, issues: error.issues }) }
    }),

    /*
     * Browser-side evidence sink. The runtime's inline script cannot write to
     * the host log directly, and DevTools is not always reachable on the
     * desktop shell. A same-origin beacon gives the Host one factual line per
     * client boot without adding a second configuration surface.
     */
    route(`${ROUTE_BASE}/diag`, async (req, res) => {
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'method not allowed' }, { Allow: 'POST' })
        return
      }
      try {
        const body = await readJsonBody(req, 16384)
        appendDiag(body)
        sendJson(res, 200, { ok: true })
      } catch (error) {
        sendJson(res, error.status || 400, { ok: false, error: String(error.message || error) })
      }
    }),

    ...(Buffer.isBuffer(iconPng) ? [route(`${ROUTE_BASE}/icon/icon-64.png`, (req, res) => {
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': String(iconPng.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      })
      if (req.method === 'HEAD') res.end()
      else res.end(iconPng)
    })] : []),

    ...(assetRepository ? [
      route(`${ROUTE_BASE}/assets`, (req, res) => {
        if (req.method !== 'GET') { sendJson(res, 405, { ok: false, error: 'method not allowed' }, { Allow: 'GET' }); return }
        sendJson(res, 200, assetRepository.list())
      }),
      route(`${ROUTE_BASE}/assets/rescan`, async (req, res) => {
        if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }, { Allow: 'POST' }); return }
        sendJson(res, 200, await assetRepository.rescan())
      }),
      route(`${ROUTE_BASE}/assets/import`, async (req, res) => {
        if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }, { Allow: 'POST' }); return }
        try {
          const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
          if (type !== 'application/octet-stream') throw Object.assign(new Error('raw file body required'), { status: 415, code: 'MEDIA_BODY_TYPE' })
          const length = Number(req.headers['content-length'])
          if (Number.isFinite(length) && length > assetRepository.list().limits.fileBytes) throw Object.assign(new Error('media file exceeds its byte limit'), { status: 413, code: 'MEDIA_FILE_LIMIT' })
          const query = new URL(req.url, 'http://localhost').searchParams
          const result = await assetRepository.import({ pool: query.get('pool'), name: query.get('name'), source: req.iterator({ destroyOnReturn: false }) })
          sendJson(res, result.duplicate ? 200 : 201, result)
        } catch (error) {
          req.resume()
          sendJson(res, error.status || 500, { ok: false, code: error.code || 'MEDIA_IO_FAILED', error: error.status ? error.message : 'media operation failed' })
        }
      }),
    ] : []),

    {
      kind: 'prefix',
      path: `${ROUTE_BASE}/media`,
      handler: mediaRoute((req, res) => {
        let pathname
        try {
          pathname = new URL(String(req.url || ''), 'http://localhost').pathname
        } catch {
          sendJson(res, 400, { ok: false, error: 'bad url' })
          return
        }
        const tail = pathname.slice(`${ROUTE_BASE}/media/`.length)
        const entry = resolveMedia(mediaPlan, decodeURIComponent(tail))
        if (!entry) {
          sendJson(res, 404, { ok: false, error: 'unknown media id' })
          return
        }
        return serveFile(req, res, entry, { cache: 'no-store' })
      }),
    },
  ]
}

/**
 * Mount a route table; on any failure, unwind the routes already mounted.
 *
 * The returned disposer is the only cleanup path the caller needs. It is
 * idempotent and disposes in reverse registration order, which is the order the
 * host's own registry expects.
 */
export function mountRoutes(webServer, routes) {
  if (!webServer || typeof webServer.register !== 'function') {
    throw new Error('mountRoutes: webServer.register is required')
  }
  const disposers = []
  try {
    for (const route of routes) disposers.push(webServer.register(route))
  } catch (error) {
    for (const dispose of disposers.reverse()) {
      try { dispose() } catch { /* keep unwinding */ }
    }
    throw error
  }
  let disposed = false
  return function disposeRoutes() {
    if (disposed) return
    disposed = true
    for (const dispose of disposers.reverse()) {
      try { dispose() } catch { /* one bad route must not strand the rest */ }
    }
  }
}
