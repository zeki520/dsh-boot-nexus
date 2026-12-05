/**
 * Real installed-service integration fixture; never a fake Context or a full
 * Desktop acceptance. Requires Node >=24.0 for registerHooks and the installed
 * DSH packages (DSH_INSTALLED_ROOT can override the Windows default).
 *
 * node scripts/verify-host-550c.mjs          run HTTP/lifecycle assertions
 * node scripts/verify-host-550c.mjs --serve  keep an isolated browser fixture
 * All fixture writes live under one mkdtemp home, removed on close.
 */
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { createRequire, registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = '/dsh-boot-nexus'
let fixtureActive = false

function fixtureBrowserControls() {
  var attachedApi = null, offApi = null, timer, readyCalls = 0
  var errors = [], events = []
  function record(type, detail) {
    events.push({ at: new Date().toISOString(), type: type, detail: detail })
    if (events.length > 30) events.shift()
  }
  function api() { return window.__BOOT_NEXUS__ }
  function bind() {
    var current = api()
    if (!current || current === attachedApi) return
    if (offApi) offApi()
    attachedApi = current
    offApi = typeof current.on === 'function' ? current.on(function (event) { record('runtime', event) }) : null
    if (typeof current.clientReady === 'function') {
      current.clientReady()
      readyCalls++
      record('fixture-client-ready', { call: readyCalls })
    }
  }
  function refresh() {
    bind()
    var current = api(), target = document.getElementById('fixture-diagnostics')
    if (!target) return
    target.textContent = JSON.stringify({
      scope: 'installed-service-composition', runtimePresent: !!current,
      state: current ? current.state : null, phase: current ? current.phase : null,
      failed: current ? current.failed : null, error: current ? current.error : '',
      clientReadyCalls: readyCalls, roots: document.querySelectorAll('#dbn-root').length,
      frames: document.querySelectorAll('#dbn-root iframe').length,
      logs: current ? current.logs.slice(-16) : [], pageErrors: errors.slice(-8), events: events.slice(-8)
    }, null, 2)
  }
  async function preview(mode) {
    try {
      record('fixture-preview', mode)
      var current = api()
      if (current && typeof current.preview === 'function') {
        current.preview({ engine: '550c', preview: mode })
      } else {
        var response = await window.fetch('/dsh-boot-nexus/plan.json', { cache: 'no-store' })
        if (!response.ok) throw new Error('plan HTTP ' + response.status)
        var plan = await response.json()
        plan.choice = '550c'
        plan.engine550c.preview = mode
        plan.acts = [{ kind: '550c', engine: plan.engine550c }]
        plan.boot.maxMs = Math.max(Number(plan.boot.maxMs) || 0, 181000)
        if (typeof window.__DBN_START__ !== 'function') throw new Error('real runtime starter missing')
        window.__DBN_START__(plan)
      }
      refresh()
    } catch (error) {
      errors.push(String(error && error.message || error))
      refresh()
    }
  }
  function start() {
    window.addEventListener('error', function (event) { errors.push(String(event.message || 'window error')); refresh() })
    window.addEventListener('unhandledrejection', function (event) { errors.push(String(event.reason)); refresh() })
    window.addEventListener('dbn:ready', refresh)
    window.addEventListener('message', function (event) {
      var value = event.data
      if (event.origin === window.location.origin && value && value.ns === 'dbn-550c') {
        record('550c-message', { type: value.type, detail: value.detail })
        refresh()
      }
    })
    document.getElementById('fixture-splash').addEventListener('click', function () { preview('splash') })
    document.getElementById('fixture-ueg').addEventListener('click', function () { preview('ueg') })
    document.getElementById('fixture-skip').addEventListener('click', function () {
      var current = api()
      if (current && typeof current.skip === 'function') { record('fixture-skip', null); current.skip() }
      refresh()
    })
    refresh()
    timer = window.setInterval(refresh, 250)
    window.addEventListener('pagehide', function () { window.clearInterval(timer); if (offApi) offApi() }, { once: true })
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true })
  else start()
}

function fixtureHtml() {
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>Nexus isolated service fixture</title><style>' +
    'html,body{margin:0;min-height:100%;background:#101010;color:#ddd;font:16px sans-serif}main{padding:24px}' +
    '#fixture-controls{position:fixed;z-index:2147483647;bottom:12px;left:12px;width:min(560px,calc(100vw - 48px));max-height:42vh;overflow:auto;background:#18202eef;border:1px solid #71829a;border-radius:10px;padding:12px;box-shadow:0 6px 24px #0009}' +
    '#fixture-controls h2{font-size:15px;margin:0 0 8px}#fixture-controls button{font:inherit;margin:0 8px 8px 0;padding:7px 10px;color:#fff;background:#294766;border:1px solid #7192b5;border-radius:6px;cursor:pointer}' +
    '#fixture-controls summary{cursor:pointer}#fixture-diagnostics{font:12px monospace;white-space:pre-wrap;overflow-wrap:anywhere;max-height:24vh;overflow:auto}' +
    '</style></head><body><main data-shell-overlay><h1>Nexus 隔离服务 fixture</h1><p>真实已安装 Cordis / WebServer / Connection；此页面用于插件服务与浏览器 runtime 验证。</p></main>' +
    '<aside id="fixture-controls" aria-label="隔离测试控制台"><h2>真实 550C runtime 控制台</h2><button id="fixture-splash">550C Splash 预览</button><button id="fixture-ueg">UEG 预览</button><button id="fixture-skip">跳过当前动画</button>' +
    '<details open><summary>phase / error / logs 诊断 JSON</summary><pre id="fixture-diagnostics" aria-live="off">等待 DOMContentLoaded…</pre></details></aside><script>(' + fixtureBrowserControls.toString() + ')();</script></body></html>'
}

export async function createIsolatedHost({ installedRoot = process.env.DSH_INSTALLED_ROOT || 'E:/deepseekharness/resources/app/dsh', packageRoot = process.env.DSH_NEXUS_ROOT || ROOT, keep = false } = {}) {
  assert.equal(fixtureActive, false, 'fixtures own process.env.DSH_HOME and run serially')
  fixtureActive = true
  const previousHome = process.env.DSH_HOME
  const home = await mkdtemp(join(tmpdir(), 'dsh-nexus-550c-host-'))
  const profile = join(home, 'profiles', 'fixture')
  const configFile = join(home, 'dsh-boot-nexus.json')
  let ctx, nexusFiber, closed = false, importHook
  const close = async () => {
    if (closed) return
    closed = true
    try { if (ctx) await ctx.fiber.dispose() } finally {
      importHook?.deregister()
      if (previousHome === undefined) delete process.env.DSH_HOME
      else process.env.DSH_HOME = previousHome
      fixtureActive = false
      if (!keep) await rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    }
  }
  try {
    await mkdir(profile, { recursive: true })
    await writeFile(join(profile, 'package.json'), JSON.stringify({ private: true, description: 'isolated service composition; not the desktop profile' }))
    await writeFile(join(profile, 'cordis.yml'), '[]\n')
    // Avoid legacy migration and deterministic starting behaviour.
    await writeFile(configFile, JSON.stringify({ schemaVersion: 2, enabled: true, boot: { choice: '550c' }, saver: { enabled: false } }))
    process.env.DSH_HOME = home
    const installedRequire = createRequire(join(resolve(installedRoot), 'package.json'))
    const moduleUrl = name => pathToFileURL(installedRequire.resolve(name)).href
    const [cordis, web, connection, credentials, versionText] = await Promise.all([
      import(moduleUrl('@deepseek-ai/cordis')),
      import(moduleUrl('@deepseek-ai/dsh-host-webserver')),
      import(moduleUrl('@deepseek-ai/dsh-client-connection')),
      import(moduleUrl('@deepseek-ai/dsh-credentials-local')),
      readFile(join(installedRoot, 'package.json'), 'utf8'),
    ])
    // Resolve only the declared peer against the existing installation. No
    // copied package, link, install, or rewritten production source is involved.
    const peerUrl = moduleUrl('@deepseek-ai/schemastery')
    importHook = registerHooks({ resolve(specifier, context, nextResolve) {
      return nextResolve(specifier === '@deepseek-ai/schemastery' ? peerUrl : specifier, context)
    } })
    packageRoot = resolve(packageRoot)
    const packageMetadata = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8'))
    assert.equal(packageMetadata.name, 'dsh-boot-nexus', 'fixture input must be the Nexus source or installed package root')
    const packageEntry = resolve(packageRoot, packageMetadata.main || 'index.js')
    const nexus = await import(pathToFileURL(packageEntry).href)
    ctx = new cordis.Context()
    assert.equal(cordis.Context.is(ctx), true)
    await ctx.plugin(web.WebServer, { host: '127.0.0.1', port: 0, compression: 'none' })
    await ctx.plugin(credentials.LocalCredentialProvider, { path: join(home, '.credentials.yaml'), dshHome: home, watch: false })
    await ctx.plugin(connection, {})
    const apply = async () => {
      nexusFiber = ctx.plugin(nexus.default, { configFile, mediaDir: join(home, 'boot-nexus', 'media') })
      await nexusFiber
      return nexusFiber
    }
    await apply()
    // Minimal fixture shell through the real renderer and real BrowserAuth.
    // It intentionally does not import the product's shell or desktop preload.
    await ctx.plugin({ name: 'nexus-fixture-index', inject: ['webServer', 'connection'], apply(pageCtx) {
      pageCtx.effect(() => pageCtx.webServer.register({ kind: 'exact', path: '/', handler(req, res) {
        if (!pageCtx.connection.authorizeIndex(req, res)) return
        const html = pageCtx.webServer.renderIndex(fixtureHtml(), pageCtx.connection.browserPeer)
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(html)
      } }), 'fixture index route')
    } })
    const origin = ctx.webServer.getOrigin()
    assert.equal(new URL(origin).hostname, '127.0.0.1')
    const launchUrl = ctx.connection.authenticatedUrl(origin + '/')
    const exchange = await fetch(launchUrl, { redirect: 'manual', signal: AbortSignal.timeout(10000) })
    assert.equal(exchange.status, 303, 'real BrowserAuth exchanges its launch token')
    const cookie = exchange.headers.get('set-cookie')?.split(';')[0]
    assert.ok(cookie, 'real signed browser cookie minted')
    await exchange.arrayBuffer()
    const request = async (path, { authenticated = true, ...options } = {}) => {
      const headers = new Headers(options.headers)
      if (authenticated) headers.set('Cookie', cookie)
      return fetch(new URL(path, origin), { ...options, headers, redirect: 'manual', signal: AbortSignal.timeout(15000) })
    }
    const json = async (path, options) => {
      const res = await request(path, options)
      const data = await res.json()
      assert.equal(res.status, 200, path + ': ' + JSON.stringify(data))
      return data
    }
    return {
      ctx, origin, home, profile, configFile, launchUrl, close, request, json, packageRoot, packageEntry,
      hostVersion: JSON.parse(versionText).version,
      async disposeNexus() { await nexusFiber.dispose() },
      async reapplyNexus() { return apply() },
    }
  } catch (error) {
    await close()
    throw error
  }
}

export async function verifyHost550c(host) {
  const checks = [], savedChoices = []
  const check = async (name, action) => {
    const detail = await action()
    checks.push({ name, status: 'pass', ...detail })
  }
  let config = await host.json(BASE + '/config')
  let engine = config.engine550c
  await check('real-host-services-and-index', async () => {
    assert.equal(host.ctx.webServer.constructor.name, 'WebServer')
    assert.equal(host.ctx.connection.constructor.name, 'HostConnectionService')
    assert.equal(host.ctx.credentials.constructor.name, 'LocalCredentialProvider')
    const res = await host.request('/')
    assert.equal(res.status, 200)
    const html = await res.text()
    assert.ok(html.includes('__DBN_PLAN__'))
    assert.ok(html.includes('function dbnBootMain'))
    assert.ok(html.indexOf('function dbnBootMain') < html.indexOf('<title>'))
    return { port: new URL(host.origin).port, pluginVersion: config.version }
  })
  await check('identity-failure', async () => {
    for (const path of [BASE + '/config', BASE + '/plan.json', engine.url, engine.base + '/engine.js', engine.base + '/ueg/']) {
      const denied = await host.request(path, { authenticated: false })
      assert.ok([401, 403].includes(denied.status), path + ' identity status ' + denied.status)
      await denied.arrayBuffer()
    }
    const deniedOrigin = await host.request(BASE + '/plan.json', { headers: { Origin: 'https://other.invalid' } })
    assert.equal(deniedOrigin.status, 403)
    await deniedOrigin.arrayBuffer()
    return { cookieMissing: 'denied', foreignOrigin: 'denied' }
  })
  await check('550c-assets-and-range', async () => {
    const plan = await host.json(BASE + '/plan.json')
    assert.equal(plan.choice, '550c')
    assert.equal(plan.acts[0].kind, '550c')
    const frame = await host.request(engine.url)
    assert.equal(frame.status, 200)
    assert.ok(frame.headers.get('content-security-policy').includes("frame-ancestors 'self'"))
    assert.match(await frame.text(), /__DBN_550C_FACTORY__/)
    const js = await host.request(engine.base + '/engine.js')
    assert.equal(js.status, 200)
    assert.match(js.headers.get('content-type'), /javascript/)
    assert.match(await js.text(), /__DBN_550C_FACTORY__/)
    const ueg = await host.request(engine.base + '/ueg/')
    assert.equal(ueg.status, 200)
    const uegHtml = await ueg.text()
    assert.ok(uegHtml.includes('dbn550c:error'), 'derived UEG forwards nested startup failures')
    const embeddedSources = [...uegHtml.matchAll(/<(?:img|script)\b[^>]*\bsrc="([^"]+)"/g)].map(hit => new URL(hit[1], ueg.url))
    assert.ok(embeddedSources.length >= 3, 'UEG declares its packaged images and scripts')
    for (const resource of embeddedSources) {
      assert.equal(resource.origin, host.origin)
      assert.ok(resource.pathname.startsWith(engine.base + '/ueg/assets/'), 'UEG resource stays token-scoped')
      const res = await host.request(resource.href)
      assert.equal(res.status, 200, resource.pathname)
      await res.arrayBuffer()
    }
    for (const resource of ['/ueg/assets/jsqr.js', '/ueg/assets/qrcode-gen.js']) {
      const res = await host.request(engine.base + resource)
      assert.equal(res.status, 200, resource)
      assert.ok((await res.arrayBuffer()).byteLength > 100)
    }
    let totalVoiceBytes = 0
    for (const gender of ['female', 'male']) for (let i = 1; i <= 5; i++) {
      const path = engine.base + '/ueg/voice/voice-' + gender + '-' + i + '.wav'
      const res = await host.request(path)
      assert.equal(res.status, 200, path)
      assert.equal(res.headers.get('content-type'), 'audio/wav')
      const bytes = Buffer.from(await res.arrayBuffer())
      assert.equal(bytes.subarray(0, 4).toString(), 'RIFF')
      assert.equal(bytes.subarray(8, 12).toString(), 'WAVE')
      totalVoiceBytes += bytes.length
      if (gender === 'female' && i === 1) {
        const range = await host.request(path, { headers: { Range: 'bytes=0-31' } })
        assert.equal(range.status, 206)
        assert.equal(range.headers.get('content-range'), 'bytes 0-31/' + bytes.length)
        assert.deepEqual(Buffer.from(await range.arrayBuffer()), bytes.subarray(0, 32))
        const head = await host.request(path, { method: 'HEAD', headers: { Range: 'bytes=-16' } })
        assert.equal(head.status, 206)
        assert.equal(head.headers.get('content-length'), '16')
        assert.equal((await head.arrayBuffer()).byteLength, 0)
        const invalid = await host.request(path, { headers: { Range: 'bytes=999999999-' } })
        assert.equal(invalid.status, 416)
        await invalid.arrayBuffer()
      }
    }
    return { wavFiles: 10, totalVoiceBytes, range: 206, invalidRange: 416 }
  })
  await check('save-and-plan-four-choices', async () => {
    for (const choice of ['550c', 'clip', 'suite', 'random-all']) {
      config = await host.json(BASE + '/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config: { ...config.config, boot: { ...config.config.boot, choice } } }) })
      assert.equal(config.ok, true)
      assert.equal(config.config.boot.choice, choice)
      savedChoices.push(choice)
      const disk = JSON.parse(await readFile(host.configFile, 'utf8'))
      assert.equal(disk.boot.choice, choice)
      const plan = await host.json(BASE + '/plan.json')
      if (choice === 'random-all') assert.ok(['550c', 'clip', 'suite'].includes(plan.choice))
      else assert.equal(plan.choice, choice)
      assert.equal(plan.acts.length, 1)
      assert.equal(plan.acts[0].kind, plan.choice === 'clip' ? 'pool' : plan.choice)
      if (choice === 'suite') {
        const frame = await host.request(plan.acts[0].suite.url)
        assert.equal(frame.status, 200)
        assert.match(await frame.text(), /splash|suite/i)
      }
    }
    return { choices: savedChoices }
  })
  await check('dispose-and-reapply', async () => {
    const originalBase = engine.base
    await host.disposeNexus()
    for (const path of [BASE + '/config', BASE + '/plan.json', originalBase + '/frame', originalBase + '/engine.js', originalBase + '/ueg/voice/voice-female-1.wav']) {
      const res = await host.request(path)
      assert.equal(res.status, 404, 'disposed ' + path)
      await res.arrayBuffer()
    }
    const rows = host.ctx.webServer.collectIndexInjections(host.ctx.connection.browserPeer)
    assert.equal(rows.some(row => row.name === '__DBN_PLAN__'), false)
    await host.reapplyNexus()
    config = await host.json(BASE + '/config')
    assert.equal(config.config.boot.choice, 'random-all')
    engine = config.engine550c
    const frame = await host.request(engine.url)
    assert.equal(frame.status, 200)
    await frame.arrayBuffer()
    const reappliedRows = host.ctx.webServer.collectIndexInjections(host.ctx.connection.browserPeer)
    assert.equal(reappliedRows.filter(row => row.name === '__DBN_PLAN__').length, 1)
    return { routesRemoved: true, settingsPreserved: true, reapply: true }
  })
  return { scope: 'installed-service-composition', hostVersion: host.hostVersion, nodeVersion: process.version, pluginVersion: config.version, packageRoot: host.packageRoot, packageEntry: host.packageEntry, origin: host.origin, home: host.home, profile: host.profile, checks, savedChoices, coreModified: false, currentProfileModified: false, desktopVisualAcceptance: 'not-run', fullProfileBoot: 'not-run' }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let host
  try {
    host = await createIsolatedHost({ keep: process.argv.includes('--keep') })
    if (process.argv.includes('--serve')) {
      console.log(JSON.stringify({ scope: 'installed-service-composition', origin: host.origin, launchUrl: host.launchUrl, home: host.home, profile: host.profile, packageRoot: host.packageRoot, packageEntry: host.packageEntry, hostVersion: host.hostVersion, desktopVisualAcceptance: 'not-run' }, null, 2))
      const stop = async () => { await host.close(); process.exit(0) }
      process.once('SIGINT', stop)
      process.once('SIGTERM', stop)
    } else {
      console.log(JSON.stringify(await verifyHost550c(host), null, 2))
      await host.close()
    }
  } catch (error) {
    if (host) await host.close()
    console.error(error)
    process.exitCode = 1
  }
}
