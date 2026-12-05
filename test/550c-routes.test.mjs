import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, symlink, unlink, rename } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Writable } from 'node:stream'
import { runInNewContext } from 'node:vm'
import { create550cRoutes, build550cPlan } from '../src/host/550c-routes.js'

const BASE = '/dsh-boot-nexus/550c/0123456789abcdef'
const NONCE = 'test-handshake'
const ORIGIN = 'http://127.0.0.1:49211'
const PAGE = '<!doctype html><script src="assets/ueg-land.js?v=13"></script><img src="/ueg/assets/ueg-seal-white.png"><script>parent.postMessage("ueg:done", "*")</script>'

const DERIVED_PAGE = '<!-- nexus guarded UEG bridge -->' + PAGE

async function fixture(t, overrides = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'nexus-550c-routes-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const root = join(dir, 'upstream')
  await mkdir(join(root, 'preview', 'assets'), { recursive: true })
  await mkdir(join(root, 'preview', 'voice'), { recursive: true })
  await mkdir(join(root, 'lib'), { recursive: true })
  const enginePath = join(dir, '550c-engine.js')
  await writeFile(enginePath, 'window.__DBN_550C_FACTORY__ = function(){};')
  await writeFile(join(root, 'preview', 'ueg.html'), PAGE)
  await writeFile(join(root, 'nexus-ueg.html'), DERIVED_PAGE)
  for (const name of ['jsqr.js', 'qrcode-gen.js', 'ueg-land.js', 'ueg-seal-white.png', 'ueg-lockup-white.png', 'ueg-lockup-noglobe.png']) {
    await writeFile(join(root, 'preview', 'assets', name), Buffer.from('0123456789'))
  }
  for (const gender of ['female', 'male']) for (let i = 1; i <= 5; i++) {
    await writeFile(join(root, 'preview', 'voice', 'voice-' + gender + '-' + i + '.wav'), Buffer.from('0123456789'))
  }
  await writeFile(join(root, 'lib', 'index.js'), 'secret standalone host')
  await writeFile(join(root, 'preview', 'assets', '.hidden.js'), 'hidden')
  await writeFile(join(root, 'preview', 'assets', 'unexpected.js'), 'not tracked')
  const args = { base: BASE, nonce: NONCE, trust: () => null, root, enginePath, version: '0.7.0', upstreamVersion: '0.5.2', upstreamCommit: 'abc123', ...overrides }
  const routes = create550cRoutes(args)
  return { root, enginePath, routes, args }
}

function response() {
  const chunks = []
  const res = new Writable({ write(chunk, encoding, callback) { chunks.push(Buffer.from(chunk)); callback() } })
  res.statusCode = 0
  res.headers = {}
  res.headersSent = false
  res.writeHead = (status, headers = {}) => { res.statusCode = status; res.headers = headers; res.headersSent = true }
  res.body = () => Buffer.concat(chunks)
  return res
}

async function request(routes, path, method = 'GET', headers = {}) {
  const route = routes.find(r => r.kind === 'exact' && r.path === path.split('?')[0]) || routes.find(r => r.kind === 'prefix' && (path === r.path || path.startsWith(r.path + '/')))
  assert.ok(route, 'a token-scoped handler must cover ' + path)
  const res = response()
  const ended = new Promise((resolve, reject) => { res.on('finish', resolve); res.on('error', reject) })
  await route.handler({ url: path, method, headers: { host: '127.0.0.1:49211', ...headers } }, res)
  await ended
  return res
}

function frameHarness(html, { preview = '', nonce = NONCE, storage = { getItem() { return null } }, factoryError = null } = {}) {
  const inline = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(Boolean).join('\n')
  assert.ok(inline.includes('__DBN_550C_FACTORY__'))
  const sent = [], listeners = new Map(), timers = new Map(), elements = [], observers = []
  let options, starts = [], disposals = 0, timerId = 0
  const attrs = new Map([['data-platform', 'win32'], ['data-fullscreen', 'true']])
  const parentRoot = { getAttribute: key => attrs.get(key) ?? null }
  const localAttrs = new Map()
  const root = { setAttribute: (k,v) => localAttrs.set(k,v), removeAttribute: k => localAttrs.delete(k) }
  const parent = { localStorage: storage, location: { origin: ORIGIN }, document: { documentElement: parentRoot }, postMessage: (data, target) => sent.push({ data, target }) }
  const notice = { hidden: true, textContent: '' }
  const document = {
    documentElement: root,
    body: { appendChild: el => { elements.push(el); return el } },
    head: { appendChild: el => { elements.push(el); if (el.tagName === 'script' && el.onload) el.onload(); return el } },
    createElement: tag => ({ tagName: tag, style: {}, setAttribute() {}, remove() {} }),
    getElementById: () => notice,
  }
  const window = {
    parent, location: { origin: ORIGIN, search: preview },
    addEventListener: (name, cb) => listeners.set(name, cb),
    removeEventListener: (name, cb) => { if (listeners.get(name) === cb) listeners.delete(name) },
    __DBN_550C_FACTORY__: (react, opts) => {
      assert.equal(react, null)
      if (factoryError) throw factoryError
      options = opts
      return { start: value => { starts.push(value) }, dispose: () => { disposals++ } }
    },
  }
  const context = { window, parent, document, location: window.location, URLSearchParams, URL, Error, console,
    MutationObserver: class { constructor(cb) { this.callback=cb; this.disconnected=false; observers.push(this) } observe() {} disconnect() { this.disconnected=true } },
    setTimeout: (cb, ms) => { timers.set(++timerId,{cb,ms}); return timerId }, clearTimeout: id => timers.delete(id),
  }
  runInNewContext(inline, context)
  return { sent, listeners, timers, elements, observers, localAttrs, attrs, notice, window, parent, storage, options: () => options, starts, disposals: () => disposals, nonce }
}

test('build550cPlan preserves the narrow renderer schema and validates its token path', () => {
  assert.deepEqual(build550cPlan({ base: BASE, nonce: NONCE }), { base: BASE, url: BASE + '/frame', nonce: NONCE, timeoutMs: 180000 })
  for (const base of ['', '/', '//evil.test/x', '/x/../y', '/x?x=1', '/x/" onload="x', '/x/']) assert.throws(() => build550cPlan({base, nonce:NONCE}))
})

test('route family remains token-scoped and never mounts standalone host or swallows client.js', async t => {
  const { routes } = await fixture(t)
  for (const r of routes) {
    assert.equal(typeof r.handler, 'function')
    assert.ok(r.path === BASE || r.path.startsWith(BASE + '/'))
    assert.ok(!('/plugins/dsh-boot-nexus/client.js' === r.path || '/plugins/dsh-boot-nexus/client.js'.startsWith(r.path + '/')))
  }
  assert.equal((await request(routes, BASE + '/lib/index.js')).statusCode,404)
  assert.equal((await request(routes, BASE + '/client.js')).statusCode,404)
})

test('derived UEG only rewrites absolute URLs; QR and all ten voice paths work', async t => {
  const { routes } = await fixture(t)
  const page = await request(routes, BASE + '/ueg/')
  assert.equal(page.statusCode,200)
  assert.equal(page.body().toString(), DERIVED_PAGE.replace('/ueg/assets/', BASE + '/ueg/assets/'))
  assert.match(page.headers['Content-Type'],/^text\/html/)
  for (const path of ['/ueg/assets/jsqr.js','/ueg/assets/qrcode-gen.js','/assets/jsqr.js','/assets/qrcode-gen.js']) {
    const res=await request(routes,BASE+path); assert.equal(res.statusCode,200,path); assert.match(res.headers['Content-Type'],/javascript/)
  }
  for (const gender of ['female','male']) for (let i=1;i<=5;i++) {
    const res=await request(routes,BASE+'/ueg/voice/voice-'+gender+'-'+i+'.wav'); assert.equal(res.statusCode,200); assert.equal(res.headers['Content-Type'],'audio/wav')
  }
  assert.equal((await request(routes,BASE+'/ueg/assets/ueg-seal-white.png')).headers['Content-Type'],'image/png')
})

test('UEG requires the derived guarded document with no pristine fallback', async t => {
  const { routes,root } = await fixture(t)
  assert.match((await request(routes,BASE+'/ueg/')).body().toString(),/nexus guarded UEG bridge/)
  await unlink(join(root,'nexus-ueg.html'))
  for (const method of ['GET','HEAD']) {
    const res=await request(routes,BASE+'/ueg/',method)
    assert.equal(res.statusCode,404,method+' must fail when generated UEG is missing')
    if(method==='HEAD') assert.equal(res.body().length,0)
    assert.ok(!res.body().toString().includes('ueg:done'))
  }
})

test('static bytes implement Range and HEAD without silent asset success', async t => {
  const { routes,root,enginePath } = await fixture(t)
  const path=BASE+'/ueg/voice/voice-female-1.wav'
  const part=await request(routes,path,'GET',{range:'bytes=2-5'})
  assert.equal(part.statusCode,206); assert.equal(part.body().toString(),'2345'); assert.equal(part.headers['Content-Range'],'bytes 2-5/10')
  const suffix=await request(routes,path,'GET',{range:'bytes=-3'})
  assert.equal(suffix.body().toString(),'789')
  const head=await request(routes,path,'HEAD',{range:'bytes=2-5'})
  assert.equal(head.statusCode,206); assert.equal(head.body().length,0); assert.equal(head.headers['Content-Length'],'4')
  for (const range of ['bytes=10-','bytes=0-2,4-6','bytes=-0','garbage']) assert.equal((await request(routes,path,'GET',{range})).statusCode,416)
  await unlink(join(root,'preview','voice','voice-female-1.wav'))
  assert.equal((await request(routes,path)).statusCode,404)
  await unlink(enginePath)
  assert.equal((await request(routes,BASE+'/engine.js')).statusCode,404)
  assert.equal((await request(routes,BASE+'/ueg/voice/missing.wav')).statusCode,404)
})

test('every route fails closed on missing throwing or rejected trust and rejects writes', async t => {
  const original=await fixture(t)
  for(const trust of [undefined,()=>{throw new Error('trust boom')},()=>({reject:true,status:401,reason:'login'})]) {
    const routes=create550cRoutes({...original.args,trust})
    for(const path of ['/frame','/engine.js','/ueg/','/ueg/assets/jsqr.js','/update','/update/apply']) {
      const denied=await request(routes,BASE+path); assert.ok([401,403].includes(denied.statusCode),path)
      assert.ok(!denied.body().toString().includes(original.root))
    }
  }
  for(const path of ['/frame','/engine.js','/ueg/','/ueg/voice/voice-male-1.wav','/update']) {
    for(const method of ['POST','PUT','DELETE','OPTIONS']) {
      const res=await request(original.routes,BASE+path,method); assert.equal(res.statusCode,405); assert.equal(res.headers.Allow,'GET, HEAD')
    }
  }
  const handler=original.routes[0].handler
  const res=response(); await handler({url:BASE.replace('0123456789abcdef','wrong')+'/frame',method:'GET',headers:{}},res); assert.equal(res.statusCode,404)
})

test('raw traversal double encoding dotfiles unknown files and symlinks are denied', async t => {
  const { routes,root }=await fixture(t)
  for(const suffix of ['/ueg/../lib/index.js','/ueg/%2e%2e/lib/index.js','/ueg/%252e%252e/lib/index.js','/ueg/%2fassets/jsqr.js','/ueg/assets/%5cjsqr.js','/ueg/assets/.hidden.js','/ueg/assets/unexpected.js','/ueg/assets/','/ueg//assets/jsqr.js','/ueg/assets/jsqr.js/','/ueg/%zz','/ueg/assets/jsqr.js%00']) {
    const res=await request(routes,BASE+suffix); assert.ok([400,404].includes(res.statusCode),suffix+' '+res.statusCode)
  }
  await t.test('file symlinks are rejected', async child => {
    const asset=join(root,'preview','assets','jsqr.js')
    await unlink(asset)
    try { await symlink(join(root,'lib','index.js'),asset,'file') } catch(error) {
      if(error.code==='EPERM') { child.skip('Windows file symlink privilege not available'); return }
      throw error
    }
    assert.equal((await request(routes,BASE+'/ueg/assets/jsqr.js')).statusCode,404)
  })
  await t.test('linked resource directories are rejected', async () => {
    const assets=join(root,'preview','assets')
    await rename(assets,assets+'-original')
    await writeFile(join(root,'lib','jsqr.js'),'outside resource root')
    await symlink(join(root,'lib'),assets,process.platform==='win32'?'junction':'dir')
    assert.equal((await request(routes,BASE+'/ueg/assets/jsqr.js')).statusCode,404)
  })
})

// Evaluate only the source forms emitted by this route. Custom standard schemes
// use protocol + host because Node URL.origin reports 'null' for dsh-app.
// This is a response-header contract check, not browser CSP enforcement coverage.


test('ephemeral frame waits for authenticated draft initialization and keeps all writes in one memory storage', async t => {
  const { routes } = await fixture(t)
  const html = (await request(routes, BASE + '/frame')).body().toString()
  const data = new Map([['dsh-550c-boot:login-user', 'saved'], ['dsh-550c-boot:bgm:data:keep', 'YWJj']])
  const writes = []
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => { writes.push([key, value]); data.set(key, String(value)) }, removeItem: key => { writes.push([key, null]); data.delete(key) } }
  const h = frameHarness(html, { preview: '?ephemeral=1&preview=ueg', storage })
  assert.equal(h.options(), undefined, 'engine cannot start before the private draft arrives')
  const init = { ns: 'dbn-550c', v: 1, nonce: NONCE, type: 'init', detail: { ephemeral: true, engineSettings: { mode: 'off', login: 'ueg', user: 'PRIVATE' } } }
  h.listeners.get('message')({ source: {}, origin: ORIGIN, data: init })
  assert.equal(h.options(), undefined)
  h.listeners.get('message')({ source: h.parent, origin: ORIGIN, data: init })
  const options = h.options()
  assert.equal(h.starts.length, 1); assert.equal(options.engineSettings.user, 'PRIVATE')
  assert.notEqual(options.storage, storage)
  assert.equal(options.storage.getItem('dsh-550c-boot:bgm:data:keep'), 'YWJj')
  assert.equal(h.window.__DBN_550C_STORAGE__, options.storage, 'nested UEG sees exactly the outer facade')
  options.storage.setItem('dsh-550c-boot:login-user', 'runtime draft')
  options.storage.removeItem('dsh-550c-boot:bgm:data:keep')
  options.storage.setItem('dsh-550c-boot:splash-ms:full', '17000')
  assert.equal(options.storage.getItem('dsh-550c-boot:login-user'), 'runtime draft')
  assert.equal(options.storage.getItem('dsh-550c-boot:bgm:data:keep'), null)
  assert.equal(data.get('dsh-550c-boot:login-user'), 'saved'); assert.equal(data.get('dsh-550c-boot:bgm:data:keep'), 'YWJj')
  assert.deepEqual(writes, [])
  h.options().onDone()
  assert.equal(h.window.__DBN_550C_STORAGE__, undefined); assert.equal(h.timers.size, 0)
  assert.deepEqual(writes, [])
})

test('ephemeral frame without a draft never starts or writes and times out visibly', async t => {
  const { routes } = await fixture(t)
  const h = frameHarness((await request(routes, BASE + '/frame')).body().toString(), { preview: '?ephemeral=1' })
  assert.equal(h.starts.length, 0)
  const timer = [...h.timers.values()].find(value => value.ms === 10000)
  timer.cb()
  assert.equal(h.sent.at(-1).data.type, 'error'); assert.equal(h.timers.size, 0)
  assert.equal(h.starts.length, 0)
})

function cspDirectives(header) {
  return new Map(header.split(';').map(part => part.trim().split(/\s+/)).filter(([name]) => name).map(([name, ...sources]) => [name, sources]))
}

function cspAllowsResource(policy, directive, documentUrl, resourceUrl) {
  const document = new URL(documentUrl)
  const resource = new URL(resourceUrl, document)
  const sameOrigin = (a, b) => a.protocol === b.protocol && a.host === b.host
  return (policy.get(directive) || policy.get('default-src') || []).some(source => {
    if (source === "'self'") return sameOrigin(document, resource)
    if (source === 'data:' || source === 'blob:') return resource.protocol === source
    if (source.startsWith("'")) return false
    const allowed = new URL(source)
    if (!sameOrigin(allowed, resource)) return false
    return allowed.pathname.endsWith('/') ? resource.pathname.startsWith(allowed.pathname) : resource.pathname === allowed.pathname
  })
}

for (const [platform, origin] of [['HTTP', ORIGIN], ['Desktop', 'dsh-app://app']]) {
  test('CSP ' + platform + ' permits same-origin engine QR media frame and update resources', async t => {
    const { routes } = await fixture(t)
    const res = await request(routes, BASE + '/frame')
    assert.equal(res.statusCode, 200)
    const policy = cspDirectives(res.headers['Content-Security-Policy'])
    const document = origin + BASE + '/frame'
    for (const [directive, path] of [
      ['script-src', '/engine.js'], ['script-src', '/assets/jsqr.js'], ['script-src', '/assets/qrcode-gen.js'],
      ['script-src', '/ueg/assets/jsqr.js'], ['script-src', '/ueg/assets/qrcode-gen.js'], ['script-src', '/ueg/assets/ueg-land.js'],
      ['img-src', '/ueg/assets/ueg-seal-white.png'], ['media-src', '/ueg/voice/voice-female-1.wav'],
      ['frame-src', '/ueg/'], ['connect-src', '/update'], ['connect-src', '/update/apply'],
    ]) assert.equal(cspAllowsResource(policy, directive, document, BASE + path), true, platform + ' ' + directive + ' ' + path)
    for (const [directive, protocol] of [['img-src', 'data:'], ['img-src', 'blob:'], ['media-src', 'data:'], ['media-src', 'blob:']]) {
      assert.ok(policy.get(directive).includes(protocol), directive + ' must retain native in-memory assets')
    }
  })

  test('CSP ' + platform + ' rejects foreign origins including the other transport', async t => {
    const { routes } = await fixture(t)
    const policy = cspDirectives((await request(routes, BASE + '/frame')).headers['Content-Security-Policy'])
    const foreignOrigins = ['https://evil.test', 'http://127.0.0.1:49212', 'dsh-app://other', origin === ORIGIN ? 'dsh-app://app' : ORIGIN]
    for (const directive of ['script-src', 'img-src', 'media-src', 'frame-src', 'connect-src']) {
      const path = { 'script-src': '/engine.js', 'img-src': '/ueg/assets/ueg-seal-white.png', 'media-src': '/ueg/voice/voice-female-1.wav', 'frame-src': '/ueg/', 'connect-src': '/update' }[directive]
      for (const foreign of foreignOrigins) assert.equal(cspAllowsResource(policy, directive, origin + BASE + '/frame', foreign + BASE + path), false, platform + ' ' + directive + ' ' + foreign)
      assert.ok(policy.get(directive).every(source => !source.includes('*') && !['http:', 'https:', 'dsh-app:', "'unsafe-eval'"].includes(source)), directive + ' must not use wildcard or unrestricted network schemes')
    }
  })
}

test('CSP retains nonced bootstrap and engine with closed inline execution and framing boundaries', async t => {
  const { routes } = await fixture(t)
  const res = await request(routes, BASE + '/frame')
  const html = res.body().toString()
  const nonce = /<script nonce="([A-Za-z0-9_-]+)">/.exec(html)?.[1]
  assert.ok(nonce, 'bootstrap requires an unguessable CSP nonce')
  const policy = cspDirectives(res.headers['Content-Security-Policy'])
  assert.ok(policy.get('script-src').includes("'nonce-" + nonce + "'"))
  assert.ok(!policy.get('script-src').includes("'unsafe-inline'"))
  assert.ok(!policy.get('script-src').includes("'unsafe-eval'"))
  assert.deepEqual(policy.get('default-src'), ["'none'"])
  for (const directive of ['object-src', 'base-uri', 'form-action']) assert.deepEqual(policy.get(directive), ["'none'"])
  assert.deepEqual(policy.get('frame-ancestors'), ["'self'"])
  const h = frameHarness(html)
  const engineScript = h.elements.find(element => element.tagName === 'script')
  assert.equal(engineScript.src, BASE + '/engine.js')
  assert.equal(engineScript.nonce, nonce)
})

test('frame safely serializes nonce and bootstraps only the actual parent storage', async t => {
  const nonce='</script><img src=x onerror=alert(1)>\u2028&"'
  const {routes}=await fixture(t,{nonce})
  const res=await request(routes,BASE+'/frame')
  const html=res.body().toString()
  assert.equal(res.statusCode,200); assert.ok(!html.includes(nonce)); assert.match(html,/background:#000/)
  assert.ok(cspAllowsResource(cspDirectives(res.headers['Content-Security-Policy']), 'connect-src', ORIGIN + BASE + '/frame', BASE + '/update'), 'real VersionRow checks need same-origin update access')
  const h=frameHarness(html,{nonce,preview:'?preview=ueg&photo=secret&metadata=secret'})
  assert.equal(h.options().storage,h.storage); assert.equal(h.options().base,BASE); assert.equal(h.options().mode,'engine')
  assert.equal(h.starts[0].preview,'ueg'); assert.deepEqual(Object.keys(h.starts[0]),['preview'])
  assert.equal(h.localAttrs.get('data-platform'),'win32'); assert.equal(h.localAttrs.get('data-fullscreen'),'true')
  h.options().onReady({captionSymbol:'light',photo:'secret'})
  assert.equal(h.sent[0].target,ORIGIN); assert.equal(h.sent[0].data.nonce,nonce); assert.equal(h.sent[0].data.type,'ready')
  assert.equal(h.sent[0].data.ns,'dbn-550c'); assert.equal(h.sent[0].data.v,1); assert.ok(!JSON.stringify(h.sent).includes('secret'))
  h.options().onDone('finished')
  assert.equal(h.sent.at(-1).data.type,'done'); assert.equal(h.disposals(),1); assert.ok(h.observers.every(o=>o.disconnected)); assert.equal(h.timers.size,0)
})

test('frame preview whitelist parent message identity and unload cleanup are enforced', async t => {
  const {routes}=await fixture(t)
  const html=(await request(routes,BASE+'/frame')).body().toString()
  assert.ok(html.includes('#nexus-550c-error'), 'error notice must use a valid CSS id selector')
  const h=frameHarness(html,{preview:'?preview=javascript:alert(1)&photo=secret'})
  assert.equal(h.starts[0].preview,undefined)
  const receive=h.listeners.get('message')
  if(receive) for(const event of [{source:{},origin:ORIGIN,data:{ns:'dbn-550c',v:1,nonce:NONCE,type:'dispose'}},{source:h.parent,origin:'https://evil.test',data:{ns:'dbn-550c',v:1,nonce:NONCE,type:'dispose'}},{source:h.parent,origin:ORIGIN,data:{ns:'dbn-550c',v:1,nonce:'wrong',type:'dispose'}}]) receive(event)
  assert.equal(h.disposals(),0)
  h.listeners.get('pagehide')()
  assert.equal(h.disposals(),1); assert.equal(h.timers.size,0); assert.ok(h.observers.every(o=>o.disconnected))
})

test('frame load errors timeouts and factory failure report visible fail-open errors', async t => {
  const {routes}=await fixture(t)
  const html=(await request(routes,BASE+'/frame')).body().toString()
  const broken=frameHarness(html,{factoryError:new Error('<img src=x> broken')})
  assert.equal(broken.sent.at(-1).data.type,'error'); assert.match(broken.notice.textContent,/broken/); assert.equal(broken.notice.hidden,false)
  const timeout=frameHarness(html)
  const timer=[...timeout.timers.values()].find(x=>x.ms===10000); assert.ok(timer); timer.cb()
  assert.equal(timeout.sent.at(-1).data.type,'error'); assert.equal(timeout.disposals(),1)
  const asset=frameHarness(html); asset.elements.find(x=>x.tagName==='script').onerror()
  assert.equal(asset.sent.at(-1).data.type,'error'); assert.equal(asset.disposals(),1)
})

test('update checks are user-triggered real bounded lookups with official fallback and read-only result', async t => {
  const original=globalThis.fetch
  t.after(()=>{globalThis.fetch=original})
  const calls=[]
  globalThis.fetch=async (url,options)=>{ calls.push({url,options}); if(calls.length===1) throw new Error('mirror offline'); return new Response(JSON.stringify({version:'0.6.0',dist:{tarball:'https://registry.npmjs.org/dsh-550c-boot/-/dsh-550c-boot-0.6.0.tgz'}}),{headers:{'content-type':'application/json'}}) }
  const {routes}=await fixture(t)
  await request(routes,BASE+'/frame'); await request(routes,BASE+'/engine.js'); assert.equal(calls.length,0)
  const head=await request(routes,BASE+'/update','HEAD'); assert.equal(head.body().length,0); assert.equal(calls.length,0)
  const res=await request(routes,BASE+'/update')
  const data=JSON.parse(res.body().toString())
  assert.equal(res.statusCode,200); assert.equal(data.current,'0.5.2'); assert.equal(data.latest,'0.6.0'); assert.equal(data.state,'outdated'); assert.equal(data.canApply,false)
  assert.equal(data.package,'dsh-550c-boot'); assert.equal(data.url,'https://www.npmjs.com/package/dsh-550c-boot'); assert.equal(data.source,'npmjs')
  assert.deepEqual(calls.map(x=>String(x.url)),['https://registry.npmmirror.com/dsh-550c-boot/latest','https://registry.npmjs.org/dsh-550c-boot/latest'])
  for(const call of calls) { assert.equal(call.options.redirect,'error'); assert.ok(call.options.signal instanceof AbortSignal) }
  const apply=await request(routes,BASE+'/update/apply','POST'); const refused=JSON.parse(apply.body().toString())
  assert.equal(apply.statusCode,409); assert.equal(refused.ok,false); assert.equal(refused.canApply,false); assert.match(refused.hint,/Nexus/); assert.equal(calls.length,2)
})

test('update network malformed version oversized and body failures stay unknown', async t => {
  const original=globalThis.fetch; t.after(()=>{globalThis.fetch=original})
  for(const response of [()=>{throw new Error('offline')},()=>new Response('{bad'),()=>new Response(JSON.stringify({version:'fake latest'})),()=>new Response('x'.repeat(262145)),()=>new Response('ignored',{headers:{'content-length':'262145'}}),()=>new Response('',{status:302,headers:{location:'http://127.0.0.1/private'}})]) {
    globalThis.fetch=async()=>response()
    const {routes}=await fixture(t)
    const res=await request(routes,BASE+'/update'); const data=JSON.parse(res.body().toString())
    assert.equal(data.state,'unknown'); assert.equal(data.latest,null); assert.equal(data.canApply,false); assert.equal(data.source,null); assert.ok(data.error)
  }
})

test('frame terminal callbacks clean up even if the parent stops accepting messages', async t => {
  const {routes}=await fixture(t)
  const h=frameHarness((await request(routes,BASE+'/frame')).body().toString())
  h.parent.postMessage=()=>{throw new Error('parent navigated')}
  assert.doesNotThrow(()=>h.options().onDone())
  assert.equal(h.disposals(),1); assert.equal(h.timers.size,0)
})

test('update deadlines bound hanging fetch and hanging response body without hidden requests', async t => {
  const {routes}=await fixture(t)
  const original=globalThis.fetch; t.after(()=>{globalThis.fetch=original})
  t.mock.timers.enable({apis:['setTimeout']})
  for(const body of [false,true]) {
    const calls=[]
    globalThis.fetch=(url,options)=>{calls.push({url,options});return body ? Promise.resolve(new Response(new ReadableStream({pull:()=>new Promise(()=>{})}))) : new Promise(()=>{})}
    const pending=request(routes,BASE+'/update')
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(calls.length,1)
    t.mock.timers.tick(6000)
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(calls.length,2)
    t.mock.timers.tick(6000)
    const res=await pending
    const data=JSON.parse(res.body().toString())
    assert.equal(data.state,'unknown');assert.equal(data.latest,null);assert.match(data.error,/timeout/)
    assert.ok(calls.every(call=>call.options.signal.aborted))
  }
})

test('update mirror success keeps current comparison truthful including semver prereleases', async t => {
  const original=globalThis.fetch; t.after(()=>{globalThis.fetch=original})
  for(const [current,latest,state] of [['0.5.2','0.5.2','current'],['0.5.2','0.5.1','current'],['0.5.2-beta.2','0.5.2-beta.10','outdated'],['0.5.2-beta.10','0.5.2','outdated'],['0.5.2','0.5.2-beta.10','current']]) {
    let calls=0;globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({version:latest}))}
    const {routes}=await fixture(t,{upstreamVersion:current})
    const data=JSON.parse((await request(routes,BASE+'/update')).body().toString())
    assert.equal(data.state,state);assert.equal(data.latest,latest);assert.equal(data.source,'npmmirror');assert.equal(calls,1)
  }
})

test('formal 550C frames take fresh saved output gains without mutating preferences', async t => {
  let saved = { music: 0.25, voice: 0.5, effects: 0, video: 1, suite: 1 }
  const { routes } = await fixture(t, { getAudioMix: () => saved })
  const first = frameHarness((await request(routes, BASE + '/frame')).body().toString())
  assert.ok(first.options().audioMix, 'formal native factory must receive saved gains')
  assert.deepEqual(JSON.parse(JSON.stringify(first.options().audioMix)), saved)
  assert.deepEqual(JSON.parse(JSON.stringify(first.window.__DBN_550C_AUDIO_MIX__)), saved)
  saved = { ...saved, music: 0.75 }
  const second = frameHarness((await request(routes, BASE + '/frame')).body().toString())
  assert.equal(second.options().audioMix.music, 0.75)
  assert.equal(first.options().audioMix.music, 0.25)
  first.listeners.get('pagehide')(); second.listeners.get('pagehide')()
  assert.equal(first.window.__DBN_550C_AUDIO_MIX__, undefined)
  assert.equal(second.window.__DBN_550C_AUDIO_MIX__, undefined)
})

test('draft 550C gain payload is source-origin-nonce bound, bounded and isolated from saved gain', async t => {
  const { routes } = await fixture(t, { getAudioMix: () => ({ music: 0.8 }) })
  const h = frameHarness((await request(routes, BASE + '/frame')).body().toString(), { preview: '?ephemeral=1' })
  const data = { ns: 'dbn-550c', v: 1, nonce: NONCE, type: 'init', detail: { ephemeral: true, audioMix: { music: 2, voice: -1, effects: '0', suite: NaN, unknown: 0 } } }
  for (const changes of [{ source: {} }, { origin: 'http://wrong.test' }, { data: { ...data, nonce: 'wrong' } }]) {
    h.listeners.get('message')({ source: h.parent, origin: ORIGIN, data, ...changes })
    assert.equal(h.options(), undefined)
  }
  h.listeners.get('message')({ source: h.parent, origin: ORIGIN, data })
  assert.ok(h.options().audioMix, 'ephemeral native factory must receive draft gains')
  assert.deepEqual(JSON.parse(JSON.stringify(h.options().audioMix)), { video: 1, suite: 1, music: 1, voice: 0, effects: 1 })
  assert.equal(h.window.__DBN_550C_AUDIO_MIX__, h.options().audioMix)
  h.options().onDone(); assert.equal(h.window.__DBN_550C_AUDIO_MIX__, undefined)
})
