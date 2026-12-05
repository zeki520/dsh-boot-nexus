import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { create550cFactory, PARTS } from '../scripts/build-550c.mjs'

const root = resolve(import.meta.dirname, '..')
const read = path => readFileSync(resolve(root, path), 'utf8')
const sources = Object.fromEntries(PARTS.map(path => [path, read('assets/550c-upstream/' + path)]))
const flush = () => new Promise(resolve => setImmediate(resolve))
const observe = promise => {
  const result = { state: 'pending' }
  promise.then(value => Object.assign(result, { state: 'resolved', value }), error => Object.assign(result, { state: 'rejected', error }))
  return result
}
function cancellation() {
  const controller = new AbortController(); const listeners = new Set()
  const signal = { get aborted() { return controller.signal.aborted },
    addEventListener(type, fn, options) { if (type === 'abort') listeners.add(fn); controller.signal.addEventListener(type, fn, options) },
    removeEventListener(type, fn) { listeners.delete(fn); controller.signal.removeEventListener(type, fn) } }
  return { signal, abort: () => controller.abort(), listeners }
}
function environment({ decoder = () => ({ data: 'Nexus 中文 😀' }) } = {}) {
  const nodes = []; const readers = []; const images = []; const canvases = []; const timers = new Map(); const calls = []
  const seed = { unrelated: 'keep', 'dsh-550c-boot:login-qr-text': 'saved' }; const data = new Map(Object.entries(seed)); const writes = []
  const storage = { getItem: key => data.get(key) ?? null, setItem(key, value) { writes.push([key, value]); data.set(key, value) }, removeItem(key) { writes.push([key, null]); data.delete(key) } }
  let timerId = 0
  const node = tag => { const item = { tagName: tag.toUpperCase(), children: [], style: {}, dataset: {}, onload: null, onerror: null,
    appendChild(child) { this.children.push(child); child.parent = this; return child },
    remove() { this.removed = true; if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this) } }
    if (tag === 'canvas') { item.width = 0; item.height = 0; item.getContext = () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }) }); canvases.push(item) }
    nodes.push(item); return item }
  class Reader {
    constructor() { this.onload = null; this.onerror = null; this.onabort = null; this.readyState = 0; this.aborts = 0; readers.push(this) }
    readAsDataURL() { this.readyState = 1 }
    finish() { this.readyState = 2; this.result = 'data:image/png;base64,AA=='; this.onload?.() }
    fail() { this.readyState = 2; this.onerror?.() }
    abort() { this.aborts++; this.readyState = 2; this.onabort?.() }
  }
  class Picture {
    constructor() { this.width = 1000; this.height = 500; this.onload = null; this.onerror = null; this.src = ''; images.push(this) }
    removeAttribute(name) { if (name === 'src') this.src = '' }
    finish() { this.onload?.() }
    fail() { this.onerror?.() }
  }
  const document = { documentElement: { dataset: {} }, createElement: node, getElementById: () => null }
  document.head = node('head'); document.body = node('body')
  const window = { document, location: { origin: 'http://fixture.test' }, addEventListener() {}, removeEventListener() {},
    setTimeout(fn) { const id = ++timerId; timers.set(id, fn); return id }, clearTimeout(id) { timers.delete(id) },
    setInterval() { throw new Error('QR must not start an interval') }, clearInterval() {},
    btoa: value => Buffer.from(value, 'binary').toString('base64'), atob: value => Buffer.from(value, 'base64').toString('binary') }
  if (decoder) window.jsQR = (...args) => { calls.push({ width: args[1], height: args[2], options: args[3] }); return decoder(...args) }
  const context = { window, document, FileReader: Reader, Image: Picture, console: { error() {} }, URL, URLSearchParams, Uint8Array, Uint8ClampedArray, AbortController }
  const { code } = create550cFactory({ sources, adapter: read('src/client/550c-adapter.js') })
  runInNewContext(code, context)
  const api = window.__DBN_550C_FACTORY__({ createElement() {}, useState() {} }, { mode: 'settings', base: '/nexus/550c', storage })
  const next = async () => { const entry = timers.entries().next().value; if (entry) { timers.delete(entry[0]); entry[1]() } await flush() }
  const neutral = () => { assert.deepEqual(writes, []); assert.deepEqual(Object.fromEntries(data), seed) }
  return { api, settings: api.settings, window, document, nodes, readers, images, canvases, timers, calls, next, neutral }
}
function aborted(result) { assert.equal(result.state, 'rejected'); assert.equal(result.error?.name, 'AbortError') }
function released(env, signal) {
  for (const reader of env.readers) { assert.equal(reader.onload, null); assert.equal(reader.onerror, null); assert.equal(reader.onabort, null) }
  for (const image of env.images) { assert.equal(image.onload, null); assert.equal(image.onerror, null); assert.equal(image.src, '') }
  for (const canvas of env.canvases) { assert.equal(canvas.width, 0); assert.equal(canvas.height, 0) }
  assert.equal(env.timers.size, 0); if (signal) assert.equal(signal.listeners.size, 0); env.neutral()
}
async function imageLoaded(env, reader = env.readers.at(-1)) { reader.finish(); await flush(); const image = env.images.at(-1); image.finish(); await flush() }

test('pre-aborted QR imports reject without loading a script or reading the file', async t => {
  const env = environment({ decoder: null }); t.after(() => env.api.dispose()); const cancel = cancellation(); cancel.abort()
  const result = observe(env.settings.decodeQr({}, { signal: cancel.signal })); await flush()
  aborted(result); assert.equal(env.readers.length, 0); assert.equal(env.nodes.filter(node => node.tagName === 'SCRIPT').length, 0); released(env, cancel)
})

test('abort really stops FileReader and late reader callbacks never create an Image', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const cancel = cancellation()
  const result = observe(env.settings.decodeQr({}, { signal: cancel.signal })); const reader = env.readers[0]; const lateLoad = reader.onload
  cancel.abort(); cancel.abort(); await flush(); aborted(result); assert.equal(reader.aborts, 1); released(env, cancel)
  lateLoad?.(); await flush(); assert.equal(env.images.length, 0); assert.equal(env.calls.length, 0)
})

test('abort releases an in-flight Image and late image callbacks never decode', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const cancel = cancellation()
  const result = observe(env.settings.decodeQr({}, { signal: cancel.signal })); env.readers[0].finish(); await flush()
  const image = env.images[0]; const lateLoad = image.onload; cancel.abort(); await flush(); aborted(result); released(env, cancel)
  lateLoad?.(); await flush(); assert.equal(env.calls.length, 0); assert.equal(env.canvases.length, 0)
})

test('QR retries yield between original scales and abort cancels the remaining jsQR work', async t => {
  const env = environment({ decoder: () => null }); t.after(() => env.api.dispose()); const cancel = cancellation()
  const result = observe(env.settings.decodeQr({}, { signal: cancel.signal })); await imageLoaded(env)
  assert.equal(env.calls.length, 1, 'the UI gets a cancellation turn before trying the next scale'); assert.equal(env.timers.size, 1)
  cancel.abort(); await flush(); aborted(result); released(env, cancel); await env.next(); assert.equal(env.calls.length, 1)
})

test('abort during a synchronous decoder prevents accepting its now-obsolete successful result', async t => {
  const cancel = cancellation(); const env = environment({ decoder: () => { cancel.abort(); return { data: 'obsolete' } } }); t.after(() => env.api.dispose())
  const result = observe(env.settings.decodeQr({}, { signal: cancel.signal })); await imageLoaded(env)
  aborted(result); assert.equal(env.calls.length, 1); released(env, cancel)
})

test('dispose aborts every active QR job and repeating dispose/abort has no further effects', async () => {
  const env = environment(); const cancel = cancellation(); const first = observe(env.settings.decodeQr({}, { signal: cancel.signal }))
  env.readers[0].finish(); await flush(); const second = observe(env.settings.decodeQr({})); const pendingReader = env.readers[1]
  env.api.dispose(); env.api.dispose(); cancel.abort(); await flush()
  aborted(first); aborted(second); assert.equal(pendingReader.aborts, 1); assert.equal(env.calls.length, 0); released(env, cancel)
})

test('optional signal retains original QR scales/parameters/text and releases resources after success', async t => {
  let attempt = 0; const env = environment({ decoder: () => ++attempt === 2 ? { data: 'Nexus 中文 😀' } : null }); t.after(() => env.api.dispose())
  const result = observe(env.settings.decodeQr({})); await imageLoaded(env); await env.next()
  assert.equal(result.state, 'resolved'); assert.equal(result.value, 'Nexus 中文 😀')
  assert.deepEqual(env.calls.map(call => [call.width, call.height, call.options.inversionAttempts]), [[900, 450, 'attemptBoth'], [700, 350, 'attemptBoth']]); released(env)
})

test('read failures keep the native error while releasing caller listeners and reader handlers', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const cancel = cancellation(); const result = observe(env.settings.decodeQr({}, { signal: cancel.signal }))
  env.readers[0].fail(); await flush(); assert.equal(result.state, 'rejected'); assert.match(result.error.message, /读取图片失败/); released(env, cancel); cancel.abort(); assert.equal(env.readers[0].aborts, 0)
})

test('image failures keep the native error and release its data URL and handlers', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const cancel = cancellation(); const result = observe(env.settings.decodeQr({}, { signal: cancel.signal }))
  env.readers[0].finish(); await flush(); env.images[0].fail(); await flush()
  assert.equal(result.state, 'rejected'); assert.match(result.error.message, /图片解析失败/); assert.equal(env.calls.length, 0); released(env, cancel)
})

test('abort while shared QR script loads settles promptly and late script load never reads the file', async t => {
  const env = environment({ decoder: null }); t.after(() => env.api.dispose()); const cancel = cancellation(); const result = observe(env.settings.decodeQr({}, { signal: cancel.signal }))
  const script = env.nodes.find(node => node.tagName === 'SCRIPT'); const loaded = script.onload; cancel.abort(); await flush(); aborted(result)
  env.window.jsQR = () => ({ data: 'late' }); loaded?.(); await flush(); assert.equal(env.readers.length, 0); assert.equal(cancel.listeners.size, 0); env.neutral()
})

test('aborting one import leaves another owner job usable and detaches its own listeners after success', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const a = cancellation(); const b = cancellation()
  const first = observe(env.settings.decodeQr({}, { signal: a.signal })); const second = observe(env.settings.decodeQr({}, { signal: b.signal }))
  a.abort(); await imageLoaded(env, env.readers[1]); aborted(first); assert.equal(second.state, 'resolved'); assert.equal(second.value, 'Nexus 中文 😀')
  released(env, a); assert.equal(b.listeners.size, 0); b.abort(); assert.equal(second.state, 'resolved')
})
