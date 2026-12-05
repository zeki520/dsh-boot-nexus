import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { Script, runInNewContext } from 'node:vm'

const root = resolve(import.meta.dirname, '..')
const vendor = resolve(root, 'assets/550c-upstream')
const read = path => readFileSync(resolve(root, path), 'utf8').replace(/\r\n/g, '\n')
const builderPath = resolve(root, 'scripts/build-550c.mjs')
async function builder() {
  assert.ok(existsSync(builderPath), '550C deterministic factory generator is missing')
  return import('../scripts/build-550c.mjs')
}
async function artifact() {
  const { create550cFactory, PARTS } = await builder()
  const sources = Object.fromEntries(PARTS.map(path => [path, read('assets/550c-upstream/' + path)]))
  return { ...create550cFactory({ sources, adapter: read('src/client/550c-adapter.js') }), sources }
}
function storage(seed = {}) {
  const data = new Map(Object.entries(seed)); const writes = []
  return { data, writes, getItem: key => data.has(key) ? data.get(key) : null,
    setItem(key, value) { writes.push([key, String(value)]); data.set(key, String(value)) },
    removeItem(key) { writes.push([key, null]); data.delete(key) },
    clear() { throw new Error('factory must never clear storage') } }
}
function events(target = {}) {
  const listeners = new Map()
  return Object.assign(target, {
    addEventListener(type, fn) { const set = listeners.get(type) ?? new Set(); set.add(fn); listeners.set(type, set) },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn) },
    emit(type, event = {}) { for (const fn of [...(listeners.get(type) ?? [])]) fn(event) },
    listenerCount() { return [...listeners.values()].reduce((sum, list) => sum + list.size, 0) },
  })
}
function environment() {
  let made = 0; const nodes = []
  const node = tag => {
    made++
    const item = events({ tagName: tag.toUpperCase(), children: [], dataset: {}, style: { setProperty() {} },
      classList: { add() {}, remove() {} }, attributes: {}, removed: false,
      setAttribute(key, value) { this.attributes[key] = value }, removeAttribute(key) { delete this.attributes[key] },
      appendChild(child) { this.children.push(child); child.parent = this; return child },
      remove() { this.removed = true; if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this) },
      attachShadow() { const shadow = node('shadow'); shadow.host = this; return shadow },
      querySelector() { return null }, querySelectorAll() { return [] },
    })
    if (tag === 'iframe') item.contentWindow = { postMessage() {}, document: events({}) }
    nodes.push(item); return item
  }
  const document = events({ documentElement: { dataset: {} }, createElement: node,
    getElementById: id => nodes.find(x => !x.removed && x.id === id) ?? null,
    querySelector: () => null, querySelectorAll: () => [] })
  document.head = node('head'); document.body = node('body')
  const window = events({ document, location: { origin: 'http://localhost:49211' }, setTimeout, clearTimeout, setInterval, clearInterval })
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('used iframe storage instead of actual parent storage') } })
  const context = { window, document, console: { error() {}, info() {}, warn() {} }, URL, URLSearchParams,
    setTimeout, clearTimeout, setInterval, clearInterval, performance, getComputedStyle: () => ({ getPropertyValue: () => '#e8a020' }) }
  return { window, document, context, nodes, made: () => made }
}
function react(states = []) {
  let index = 0
  return { createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState(init) { const position = index++; return [position < states.length ? states[position] : typeof init === 'function' ? init() : init, () => {}] },
    useEffect() {}, useCallback: fn => fn, useMemo: fn => fn(), useRef: value => ({ current: value }) }
}
function flatten(tree) {
  if (tree === null || tree === undefined) return []
  if (Array.isArray(tree)) return tree.flatMap(flatten)
  return [tree, ...(typeof tree === 'object' ? (tree.children ?? []).flatMap(flatten) : [])]
}

test('550C generator is present and emits a parseable inert classic-script factory', async () => {
  const { code, report } = await artifact(); new Script(code)
  const env = environment(); const before = env.made()
  runInNewContext(code, env.context)
  assert.equal(typeof env.window.__DBN_550C_FACTORY__, 'function')
  const api = env.window.__DBN_550C_FACTORY__(null, { mode: 'engine', base: '/nexus/550c', storage: storage() })
  assert.equal(typeof api.start, 'function'); assert.equal(typeof api.dispose, 'function')
  assert.equal(env.made(), before, 'loading and constructing the factory must not mount nodes')
  assert.equal(env.window.listenerCount(), 0); assert.equal(env.window.__dsh550cState, undefined)
  assert.equal(report.parts.length, 13)
  api.dispose(); api.dispose()
})

test('complete vendored tracked inventory is byte-identical to its SHA-256 provenance', async () => {
  await builder()
  const provenance = JSON.parse(read('assets/550c-upstream/nexus-provenance.json'))
  assert.equal(provenance.upstream.commit, 'df7d202f62088897f476961ef87f408fb525b1ac')
  assert.equal(provenance.files.length, 86)
  for (const file of provenance.files) {
    const bytes = readFileSync(resolve(vendor, file.path))
    assert.equal(bytes.length, file.bytes, file.path + ' size')
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256, file.path + ' hash')
    assert.ok(!file.path.split('/').some(part => part === '.git' || part === 'node_modules'))
  }
  for (const path of ['README.md', 'README.en.md', 'CHANGELOG.md', 'CREDITS.md', 'LICENSE', 'scripts/build.mjs', 'scripts/verify.mjs', 'src/client.js', 'preview/ueg.html']) {
    assert.ok(provenance.files.some(file => file.path === path), path + ' is preserved')
  }
  assert.equal(readdirSync(resolve(vendor, 'preview/voice')).length, 10)
})

test('deterministic source transformations fail loudly on missing or duplicate anchors', async () => {
  const { transform550cSource } = await builder()
  const original = read('assets/550c-upstream/src/client.js')
  assert.throws(() => transform550cSource('src/client.js', original.replace("const React = require('react')", '')), /react|anchor|expected/i)
  assert.throws(() => transform550cSource('src/client.js', original + "\nconst React = require('react')"), /react|anchor|expected/i)
  const { code } = await artifact()
  assert.doesNotMatch(code, /require\(['"]react['"]\)|__ModuleLoader__|exports\.apply\s*=/)
  assert.match(code, /__dbn550cState/)
})

test('settings components read/write real parent storage without key migration and route previews to Nexus', async () => {
  const { code } = await artifact(); const env = environment(); runInNewContext(code, env.context)
  const prefs = storage({ 'dsh-550c-boot:mode': 'simple' }); const previews = []
  const api = env.window.__DBN_550C_FACTORY__(react(), { mode: 'settings', base: '/nexus/550c', storage: prefs, preview: kind => previews.push(kind) })
  const row = flatten(api.SettingsRow()); row.find(x => x?.type === 'button' && x.children[0] === '完整').props.onClick()
  row.find(x => x?.type === 'button' && x.children[0] === '预览').props.onClick()
  const login = flatten(api.LoginRow()); login.find(x => x?.props?.onPreview).props.onPreview()
  assert.deepEqual(prefs.writes, [['dsh-550c-boot:mode', 'full']])
  assert.deepEqual(previews, ['splash', 'ueg'])
  assert.equal(env.document.body.children.length, 0, 'settings previews never mount into the parent')
  assert.equal(env.window.__dsh550cState, undefined); api.dispose(); api.dispose()
  assert.equal(prefs.data.get('dsh-550c-boot:mode'), 'full')
})

test('settings installer uses real owner slots and disposes/re-enables its native graph', async () => {
  const { code } = await artifact(); const env = environment(); runInNewContext(code, env.context)
  const regs = new Map(); const injections = new Set(); let disposedSlots = 0
  const owner = { slots: {
    register(metadata, component) {
      const key = metadata.name + ':' + metadata.id
      assert.ok(!regs.has(key), 'no duplicate slot id ' + key)
      regs.set(key, { metadata, component })
      let alive = true; return () => { if (alive) { alive = false; regs.delete(key); disposedSlots++ } }
    },
    inject(name, callback) { const release = callback(); const row = { name, release }; injections.add(row); return () => { if (injections.delete(row)) release?.() } },
  } }
  const api = env.window.__DBN_550C_FACTORY__(react(), { mode: 'settings', base: '/nexus/550c', storage: storage() })
  const release = api.installSettings(owner); api.installSettings(owner)
  assert.ok([...regs.values()].some(x => x.metadata.name === 'settings.section' && x.metadata.id === '550c'))
  assert.ok([...regs.values()].some(x => x.metadata.name === 'settings.550c.anim.ueg'))
  assert.equal(env.window.__dbn550cState.applied, true)
  api.Panel550c({ renderSlot: () => null })
  assert.ok(env.document.head.children.length > 0)
  release(); api.dispose(); assert.equal(regs.size, 0); assert.equal(injections.size, 0)
  assert.equal(env.document.head.children.length, 0); assert.equal(env.window.__dbn550cState.applied, false)
  api.installSettings(owner); assert.ok(regs.size > 0); api.dispose(); assert.equal(regs.size, 0)
  assert.ok(disposedSlots > 0)
})

test('VersionRow retains upstream check but never offers standalone update/apply', async () => {
  const { code } = await artifact(); const env = environment(); runInNewContext(code, env.context)
  const api = env.window.__DBN_550C_FACTORY__(react(['0.5.2', { status: 'done', payload: { state: 'outdated', latest: '9.0.0', canApply: true } }, { status: 'idle' }, false]),
    { mode: 'settings', base: '/nexus/550c', storage: storage() })
  const tree = flatten(api.VersionRow()); const text = tree.filter(x => typeof x === 'string').join(' ')
  assert.match(text, /Nexus/); assert.doesNotMatch(text, /复制包名|立即更新|dsh-550c-boot@latest|插件 里装/)
  assert.ok(tree.some(x => x?.type === 'button' && x.children[0] === '检查更新'))
  api.dispose()
})

test('UEG signals ready once and done only after original fade; repeated start/dispose are harmless', async () => {
  const { code } = await artifact(); const env = environment(); runInNewContext(code, env.context)
  const signals = []; const prefs = storage({ 'dsh-550c-boot:login': 'ueg' })
  const api = env.window.__DBN_550C_FACTORY__(null, { mode: 'engine', base: '/nexus/550c/', storage: prefs,
    onReady: data => signals.push(['ready', data]), onDone: data => signals.push(['done', data]), onError: error => signals.push(['error', error.message]) })
  api.start(); api.start()
  const frames = env.nodes.filter(x => x.tagName === 'IFRAME'); assert.equal(frames.length, 1)
  const frame = frames[0]; assert.match(frame.src, /^\/nexus\/550c\/ueg\//)
  frame.emit('load'); frame.emit('load'); assert.equal(signals.length, 1); assert.equal(signals[0][0], 'ready')
  assert.equal(signals[0][1].captionSymbol, '#e8a020')
  env.window.emit('message', { source: {}, origin: 'http://localhost:49211', data: 'ueg:done' }); assert.equal(signals.length, 1)
  env.window.emit('message', { source: frame.contentWindow, origin: 'http://wrong', data: 'ueg:done' }); assert.equal(signals.length, 1)
  env.window.emit('message', { source: frame.contentWindow, origin: 'http://localhost:49211', data: 'ueg:done' })
  assert.equal(signals.length, 1, 'completion waits for the original 700ms fade')
  await new Promise(resolve => setTimeout(resolve, 730))
  assert.deepEqual(signals.map(x => x[0]), ['ready', 'done'])
  api.dispose(); api.dispose(); assert.equal(env.window.listenerCount(), 0); assert.equal(env.document.body.children.length, 0)
  assert.equal(prefs.writes.length, 0)
})

test('UEG teardown removes the nested frame immediately without a synthetic completion', async () => {
  const { code } = await artifact(); const env = environment(); runInNewContext(code, env.context)
  let done = 0; const api = env.window.__DBN_550C_FACTORY__(null, { mode: 'engine', base: '/nexus/550c', storage: storage(), onDone() { done++ } })
  api.start({ preview: 'ueg' }); api.dispose(); api.dispose()
  assert.equal(env.document.body.children.length, 0); assert.equal(env.window.listenerCount(), 0); assert.equal(done, 0)
  assert.equal(api.start(), false, 'a disposed playback factory cannot restart')
})

test('body-null startup and real UEG frame failure report one error without marking splash played', async () => {
  const { code } = await artifact()
  for (const missingBody of [true, false]) {
    const env = environment(); runInNewContext(code, env.context); const errors = []
    const api = env.window.__DBN_550C_FACTORY__(null, { mode: 'engine', base: '/nexus/550c', storage: storage(), onError: error => errors.push(error.message) })
    if (missingBody) env.document.body = null
    api.start({ preview: 'ueg' })
    if (!missingBody) { const frame = env.nodes.find(x => x.tagName === 'IFRAME'); frame.emit('error'); frame.emit('error') }
    assert.equal(errors.length, 1); assert.notEqual(env.window.__dbn550cState?.splashPlayed, true)
    api.dispose(); assert.equal(env.window.listenerCount(), 0)
  }
})

test('explicit splash startup errors are surfaced rather than completing successfully', async () => {
  const { code } = await artifact(); const env = environment(); runInNewContext(code, env.context)
  const signals = []; const api = env.window.__DBN_550C_FACTORY__(null, { mode: 'engine', base: '/nexus/550c', storage: storage(),
    onReady() { signals.push('ready') }, onDone() { signals.push('done') }, onError() { signals.push('error') } })
  api.start({ preview: 'splash' }); api.dispose()
  assert.deepEqual(signals, ['error']); assert.equal(env.document.body.children.length, 0)
})

function decodePackedQr(payload) {
  const [countText, packed] = payload.split(':'); const count = Number(countText)
  const bits = Buffer.from(packed, 'base64'); const scale = 4; const width = (count + 8) * scale
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255)
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
    const bit = y * count + x
    if (!(bits[bit >> 3] & (1 << (7 - (bit & 7))))) continue
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
      const at = (((y + 4) * scale + dy) * width + (x + 4) * scale + dx) * 4
      pixels[at] = pixels[at + 1] = pixels[at + 2] = 0
    }
  }
  return actualJsQr(pixels, width, width)
}
let qrDecoder
function actualJsQr(pixels, width, height) {
  if (!qrDecoder) { const context = {}; runInNewContext(read('assets/550c-upstream/preview/assets/jsqr.js'), context); qrDecoder = context.jsQR }
  return qrDecoder(pixels, width, height, { inversionAttempts: 'attemptBoth' })
}
async function generateQrInCleanSettings(text) {
  const { code } = await artifact(); const env = environment()
  env.window.btoa = value => Buffer.from(value, 'binary').toString('base64')
  runInNewContext(code, env.context)
  const prefs = storage({ 'dsh-550c-boot:login-qr-text': text })
  const api = env.window.__DBN_550C_FACTORY__(react(), { mode: 'settings', base: '/nexus/550c', storage: prefs })
  try {
    const qrElement = flatten(api.LoginRow()).find(x => x?.type?.name === 'QrRow')
    flatten(qrElement.type()).find(x => x?.type === 'button' && x.children[0] === '生成').props.onClick()
    const script = env.document.head.children.find(x => x.tagName === 'SCRIPT')
    assert.ok(script, 'clean VM must load the actual vendored encoder')
    runInNewContext(read('assets/550c-upstream/preview/assets/qrcode-gen.js') + '\nwindow.qrcode = qrcode', env.context)
    const defaultEncoder = env.window.qrcode.stringToBytes
    script.onload(); await new Promise(resolve => setImmediate(resolve))
    assert.equal(env.window.qrcode.stringToBytes, defaultEncoder, 'do not leave shared encoder state changed')
    assert.equal(prefs.data.get('dsh-550c-boot:login-qr-text'), text, 'content must remain complete')
    return prefs.data.get('dsh-550c-boot:login-qr')
  } finally { api.dispose() }
}
function renderDerivedQr(html, payload) {
  const rectangles = []; const canvas = { width: 0, height: 0, getContext() { return painter } }
  const painter = { fillStyle: '', fillRect(x, y, width, height) { rectangles.push({ x, y, width, height, color: this.fillStyle }) } }
  const box = { style: {}, textContent: '', appendChild(value) { assert.equal(value, canvas) } }
  const begin = html.indexOf('  const qrBox = '); const end = html.indexOf('  function readQrPayload() {', begin)
  assert.ok(begin > 0 && end > begin)
  const context = { document: { getElementById: () => box, createElement: tag => { assert.equal(tag, 'canvas'); return canvas } },
    atob: value => Buffer.from(value, 'base64').toString('binary'), payload }
  runInNewContext(html.slice(begin, end) + '\nresult = drawCustomQr(payload)', context)
  return { accepted: context.result, canvas, rectangles, pixels() {
    const pixels = new Uint8ClampedArray(canvas.width * canvas.height * 4)
    for (const rect of rectangles) {
      const color = rect.color === '#0b0d12' ? [11, 13, 18] : [238, 243, 248]
      for (let y = Math.max(0, Math.ceil(rect.y - 0.5)); y < Math.min(canvas.height, Math.ceil(rect.y + rect.height - 0.5)); y++) {
        for (let x = Math.max(0, Math.ceil(rect.x - 0.5)); x < Math.min(canvas.width, Math.ceil(rect.x + rect.width - 0.5)); x++) {
          const at = (y * canvas.width + x) * 4; pixels.set(color, at); pixels[at + 3] = 255
        }
      }
    }
    return pixels
  } }
}

test('QR UTF-8 Chinese and emoji round-trip through actual vendored jsQR in clean settings', async () => {
  for (const text of ['Nexus 中文 😀🚀', 'https://example.test/二维码?消息=你好🌏']) {
    const payload = await generateQrInCleanSettings(text)
    const decoded = decodePackedQr(payload)
    assert.ok(decoded, 'actual jsQR must decode the generated matrix')
    assert.equal(decoded.data, text)
    assert.deepEqual(Buffer.from(decoded.binaryData), Buffer.from(text, 'utf8'))
  }
})

test('QR large 400-ASCII payload survives actual derived renderer without decoration fallback', async t => {
  const started = performance.now(); const text = 'Nexus-QR-'.repeat(50).slice(0, 400)
  const payload = await generateQrInCleanSettings(text); const count = Number(payload.split(':')[0])
  assert.ok(count > 57, 'fixture must exercise the upstream cutoff')
  assert.equal(decodePackedQr(payload)?.data, text)
  const build = await builder(); const html = build.transform550cUeg(read('assets/550c-upstream/preview/ueg.html')).html
  const rendered = renderDerivedQr(html, payload)
  assert.equal(rendered.accepted, true, 'valid large matrices must not fall back to decorative dots')
  assert.ok(rendered.rectangles.every(rect => rect.width > 0 && rect.height > 0), 'every dark module needs drawable area')
  assert.equal(actualJsQr(rendered.pixels(), rendered.canvas.width, rendered.canvas.height)?.data, text)
  t.diagnostic(JSON.stringify({ modules: count, canvas: rendered.canvas.width, totalMs: Math.round(performance.now() - started) }))
})

test('QR all 40 legal versions render and actual version-40 jsQR round-trip stays bounded', async t => {
  const build = await builder(); const html = build.transform550cUeg(read('assets/550c-upstream/preview/ueg.html')).html
  for (let count = 21; count <= 177; count += 4) {
    const payload = count + ':' + Buffer.alloc(Math.ceil(count * count / 8), 255).toString('base64')
    const rendered = renderDerivedQr(html, payload)
    assert.equal(rendered.accepted, true, 'legal module count ' + count)
    assert.ok(rendered.canvas.width <= 740 && rendered.canvas.height <= 740, 'bounded backing canvas')
    assert.ok(rendered.rectangles.every(rect => rect.width > 0 && rect.height > 0))
  }
  for (const count of [20, 22, 56, 58, 178]) {
    assert.equal(renderDerivedQr(html, count + ':' + Buffer.alloc(Math.ceil(count * count / 8), 255).toString('base64')).accepted, false)
  }
  const started = performance.now(); const context = {}
  runInNewContext(read('assets/550c-upstream/preview/assets/qrcode-gen.js'), context)
  const qr = context.qrcode(40, 'M'); qr.addData('Nexus version 40', 'Byte'); qr.make()
  const encodedAt = performance.now()
  const count = qr.getModuleCount(); assert.equal(count, 177)
  const bits = Buffer.alloc(Math.ceil(count * count / 8))
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (qr.isDark(y, x)) { const bit = y * count + x; bits[bit >> 3] |= 1 << (7 - (bit & 7)) }
  const rendered = renderDerivedQr(html, count + ':' + bits.toString('base64'))
  const drawnAt = performance.now(); const pixels = rendered.pixels(); const rasterizedAt = performance.now()
  const decoded = actualJsQr(pixels, rendered.canvas.width, rendered.canvas.height); const finishedAt = performance.now()
  assert.equal(decoded?.data, 'Nexus version 40')
  t.diagnostic(JSON.stringify({ modules: count, canvas: rendered.canvas.width, rgbaBytes: pixels.byteLength,
    encodeMs: Math.round(encodedAt - started), packAndDrawMs: Math.round(drawnAt - encodedAt),
    testRasterMs: Math.round(rasterizedAt - drawnAt), decodeMs: Math.round(finishedAt - rasterizedAt), totalMs: Math.round(finishedAt - started) }))
})

test('fresh settings QR generation loads the real local dependency and cleans failed/owned scripts', async () => {
  const { code } = await artifact()
  for (const fail of [false, true]) {
    const env = environment(); env.window.btoa = value => Buffer.from(value, 'binary').toString('base64')
    runInNewContext(code, env.context)
    const prefs = storage({ 'dsh-550c-boot:login-qr-text': 'Nexus test QR' })
    const api = env.window.__DBN_550C_FACTORY__(react(), { mode: 'settings', base: '/nexus/550c', storage: prefs })
    const qrElement = flatten(api.LoginRow()).find(x => x?.type?.name === 'QrRow')
    assert.equal(typeof env.window.qrcode, 'undefined')
    const qrRow = flatten(qrElement.type())
    qrRow.find(x => x?.type === 'button' && x.children[0] === '生成').props.onClick()
    const script = env.document.head.children.find(x => x.tagName === 'SCRIPT')
    assert.ok(script); assert.equal(script.src, '/nexus/550c/ueg/assets/qrcode-gen.js')
    if (fail) script.onerror()
    else {
      runInNewContext(read('assets/550c-upstream/preview/assets/qrcode-gen.js') + '\nwindow.qrcode = qrcode', env.context)
      script.onload()
    }
    await new Promise(resolve => setImmediate(resolve))
    if (fail) assert.equal(prefs.writes.length, 0)
    else {
      assert.match(prefs.data.get('dsh-550c-boot:login-qr'), /^\d+:[A-Za-z0-9+/=]+$/)
      assert.equal(prefs.data.get('dsh-550c-boot:login-qr-text'), 'Nexus test QR')
    }
    api.dispose(); assert.equal(env.document.head.children.length, 0)
  }
})

test('derived UEG preserves original visuals and uses guarded real-parent QR/photo messages', async () => {
  const build = await builder()
  assert.equal(typeof build.transform550cUeg, 'function', 'derived QR bridge generator is missing')
  const original = read('assets/550c-upstream/preview/ueg.html')
  const derived = build.transform550cUeg(original)
  assert.ok(derived.html.includes('ueg:need-qr'))
  assert.match(derived.html, /event\.origin !== window\.location\.origin/)
  assert.doesNotMatch(derived.html, /window\.localStorage/)
  assert.equal(derived.html.match(/<style>[\s\S]*?<\/style>/)?.[0], original.match(/<style>[\s\S]*?<\/style>/)?.[0])
  assert.throws(() => build.transform550cUeg(original.replace('const qrCustom = drawCustomQr(readQrPayload())', '')), /anchor|expected/i)
  const qrStart = derived.html.indexOf('  const dbnQrMessage = ')
  const qrEnd = derived.html.indexOf('  // dbn550c QR bridge end', qrStart)
  assert.ok(qrStart > 0 && qrEnd > qrStart)
  const messages = []; const drawn = []; const target = events({ parent: {}, location: { origin: 'http://same-origin' } })
  target.parent.postMessage = (...args) => messages.push(args)
  runInNewContext(derived.html.slice(qrStart, qrEnd), { window: target, drawCustomQr: value => drawn.push(value) })
  const message = { source: target.parent, origin: target.location.origin, data: { type: 'ueg:qr', qr: '21:payload' } }
  target.emit('message', { ...message, source: {} }); target.emit('message', { ...message, origin: 'http://wrong' })
  assert.equal(drawn.length, 0); target.emit('message', message); assert.deepEqual(drawn, ['21:payload'])
  assert.deepEqual(messages, [['ueg:need-qr', 'http://same-origin']])
})



test('nested UEG photo and QR read the exact outer storage facade before any bridge messages', async () => {
  const build = await builder()
  const { html } = build.transform550cUeg(read('assets/550c-upstream/preview/ueg.html'))
  const reads = []
  const values = { 'dsh-550c-boot:login-photo': 'data:image/png;base64,PRIVATE', 'dsh-550c-boot:login-qr': '21:PRIVATE' }
  const facade = { getItem(key) { reads.push(key); return values[key] ?? null } }
  const target = { parent: { __DBN_550C_STORAGE__: facade } }
  Object.defineProperty(target, 'localStorage', { get() { throw new Error('nested native storage must not be read') } })
  const photo = { style: {} }
  const from = html.indexOf('    let photoValue = photo')
  const to = html.indexOf('    /* 桌面端', from)
  runInNewContext(html.slice(from, to), { window: target, photo: null, document: { getElementById: () => photo } })
  assert.equal(photo.style.backgroundImage, 'url("data:image/png;base64,PRIVATE")')
  const qrFrom = html.indexOf('  function readQrPayload()')
  const qrTo = html.indexOf('  const qrCustom = ', qrFrom)
  const qr = runInNewContext(html.slice(qrFrom, qrTo) + '\nreadQrPayload()', { window: target, location: { search: '' }, URLSearchParams })
  assert.equal(qr, '21:PRIVATE')
  assert.deepEqual(reads, ['dsh-550c-boot:login-photo', 'dsh-550c-boot:login-qr'])
})

test('BGM replacement releases the previous audio and context even while fading', async () => {
  const { transform550cSource } = await builder()
  const source = transform550cSource('src/music.js', read('assets/550c-upstream/src/music.js')).code
  const old = { paused: 0, loaded: 0, pause() { this.paused++ }, removeAttribute() {}, load() { this.loaded++ } }
  let disconnected = 0; let closed = 0; let revoked = 0
  const context = { dbnInstance: 'test', window: { clearTimeout }, console, URL: { revokeObjectURL() { revoked++ } } }
  runInNewContext(source + '\n' + [
    'bgmPlayer.audio = oldAudio;', 'bgmPlayer.fading = true;', 'bgmPlayer.url = "blob:old";',
    'bgmPlayer.source = { disconnect: onDisconnect };', 'bgmPlayer.gain = { disconnect: onDisconnect };',
    'bgmPlayer.context = { state: "running", close: onClose };',
    'stopBgmNow(true); stopBgmNow(true);',
  ].join('\n'), Object.assign(context, { oldAudio: old, onDisconnect() { disconnected++ }, onClose() { closed++; return Promise.resolve() } }))
  assert.equal(old.paused, 1); assert.equal(old.loaded, 1); assert.equal(disconnected, 2); assert.equal(closed, 1); assert.equal(revoked, 1)
})

test('splash done is emitted at original final disposal and duplicate finish/dispose are harmless', async () => {
  const { transform550cSource } = await builder()
  const client = transform550cSource('src/client.js', read('assets/550c-upstream/src/client.js')).code
  const start = client.indexOf('function createOverlaySession(')
  const end = client.indexOf('/**\n * 挂动画内容', start)
  const signals = []; const host = events({ classList: { add() {} }, remove() { signals.push('host removed') } })
  const dragBand = { remove() { signals.push('band removed') } }
  const window = events({ setTimeout, clearTimeout })
  const context = { window, host, dragBand, FADE_MS: 620, performance, liveOverlay: null, pluginTornDown: false,
    rememberSplashMs() {}, fadeOutBootMusic() {}, dbnOwnedNodes: new Set(), dbnHooks: { done: data => signals.push(data) } }
  const record = runInNewContext(client.slice(start, end) + '\ncreateOverlaySession("simple", host, dragBand)', context)
  record.finish('skipped'); record.finish('played')
  assert.equal(signals.length, 0)
  await new Promise(resolve => setTimeout(resolve, 690))
  record.dispose(); record.finish('played')
  assert.equal(signals.filter(x => typeof x === 'object').length, 1)
  assert.equal(signals.at(-1).phase, 'splash'); assert.equal(signals.at(-1).reason, 'skipped')
})

test('UEG real first-frame watchdog reports error once and removes nested nodes', { timeout: 14000 }, async () => {
  const { code } = await artifact(); const env = environment(); runInNewContext(code, env.context)
  const errors = []; const api = env.window.__DBN_550C_FACTORY__(null, { mode: 'engine', base: '/nexus/550c', storage: storage(), onError: error => errors.push(error.message) })
  api.start({ preview: 'ueg' })
  await new Promise(resolve => setTimeout(resolve, 12050))
  assert.equal(errors.length, 1); assert.match(errors[0], /watchdog/)
  assert.equal(env.document.body.children.length, 0); assert.equal(env.window.listenerCount(), 0)
  api.dispose(); api.dispose()
})

test('real nested UEG runtime errors are source/origin checked and forwarded once', async () => {
  const { code } = await artifact(); const env = environment(); runInNewContext(code, env.context)
  const errors = []; const api = env.window.__DBN_550C_FACTORY__(null, { mode: 'engine', base: '/nexus/550c', storage: storage(), onError: error => errors.push(error.message) })
  api.start({ preview: 'ueg' }); const frame = env.nodes.find(x => x.tagName === 'IFRAME')
  const message = { source: frame.contentWindow, origin: env.window.location.origin, data: { type: 'dbn550c:error', message: 'real nested startup exception' } }
  env.window.emit('message', { ...message, source: {} }); env.window.emit('message', { ...message, origin: 'http://wrong' })
  assert.equal(errors.length, 0)
  env.window.emit('message', message); env.window.emit('message', message)
  try { assert.deepEqual(errors, ['real nested startup exception']); assert.equal(env.document.body.children.length, 0) }
  finally { api.dispose() }
})

test('checked-in engine and derived page match deterministic builders and every inline script parses', async () => {
  const { code, report } = await artifact(); const build = await builder()
  assert.equal(read('lib/550c-engine.js'), code)
  const derived = build.transform550cUeg(read('assets/550c-upstream/preview/ueg.html'))
  assert.equal(read('assets/550c-upstream/nexus-ueg.html'), derived.html)
  assert.deepEqual(JSON.parse(read('assets/550c-upstream/nexus-transforms.json')).parts, report.parts)
  const scripts = [...derived.html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
  assert.ok(scripts.length >= 2)
  for (const [index, match] of scripts.entries()) new Script(match[1], { filename: 'derived-ueg-inline-' + index + '.js' })
})

test('UEG skip delegates Escape to the real nested document without bypassing its completion', async () => {
  const { code } = await artifact(); const env = environment(); runInNewContext(code, env.context)
  let done = 0; const api = env.window.__DBN_550C_FACTORY__(null, { mode: 'engine', base: '/nexus/550c', storage: storage(), onDone() { done++ } })
  api.start({ preview: 'ueg' }); const frame = env.nodes.find(x => x.tagName === 'IFRAME'); const events = []
  frame.contentWindow.KeyboardEvent = class { constructor(type, init) { this.type = type; Object.assign(this, init) } }
  frame.contentWindow.document.dispatchEvent = event => events.push(event)
  assert.equal(api.skip(), true)
  assert.equal(events.length, 1); assert.equal(events[0].type, 'keydown'); assert.equal(events[0].key, 'Escape')
  assert.equal(done, 0); assert.equal(env.document.body.children.length, 1)
  api.dispose(); assert.equal(done, 0)
})



