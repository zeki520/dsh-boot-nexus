import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { create550cFactory, PARTS } from '../scripts/build-550c.mjs'

const root = resolve(import.meta.dirname, '..')
const read = path => readFileSync(resolve(root, path), 'utf8')
const sources = Object.fromEntries(PARTS.map(path => [path, read('assets/550c-upstream/' + path)]))
const prefix = 'dsh-550c-boot:'
const bytes = new Uint8Array([82, 73, 70, 70, 8, 0, 0, 0, 87, 65, 86, 69, 1, 2, 3, 4])
const flush = () => new Promise(resolve => setImmediate(resolve))
const observe = promise => { const result = { state: 'pending' }; promise.then(value => Object.assign(result, { state: 'resolved', value }), error => Object.assign(result, { state: 'rejected', error })); return result }
const file = () => Object.assign(new Blob([bytes], { type: 'audio/wav' }), { name: 'Track.wav' })
const plainFile = () => ({ size: bytes.length, name: 'Track.wav', arrayBuffer: async () => bytes.buffer })
function cancellation() {
  const controller = new AbortController(); const listeners = new Set()
  const signal = { get aborted() { return controller.signal.aborted },
    addEventListener(type, fn, options) { if (type === 'abort') listeners.add(fn); controller.signal.addEventListener(type, fn, options) },
    removeEventListener(type, fn) { listeners.delete(fn); controller.signal.removeEventListener(type, fn) } }
  return { signal, listeners, abort: () => controller.abort() }
}
function environment({ seed = { unrelated: 'keep' }, fail, afterGet, afterSet, support = 'probably' } = {}) {
  const data = new Map(Object.entries(seed)); const writes = []; const readers = []; const nodes = []; const timers = new Map(); const urls = new Set(); const revoked = []
  let now = 100000; let timerId = 0; let urlId = 0
  const storage = { getItem(key) { const value = data.get(key) ?? null; afterGet?.(key, value); return value },
    setItem(key, value) { const action = fail?.(key, value); if (action === 'before') throw new Error('quota fixture'); if (action !== 'silent') { data.set(key, String(value)); writes.push([key, String(value)]); afterSet?.(key, String(value)) }; if (action === 'after') throw new Error('quota fixture') },
    removeItem(key) { data.delete(key); writes.push([key, null]) } }
  const node = tag => { const listeners = new Map(); const item = { tagName: tag.toUpperCase(), style: {}, dataset: {}, children: [], listeners, pauses: 0, loads: 0,
    appendChild(child) { this.children.push(child); child.parent = this; return child }, remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this) },
    addEventListener(type, fn) { listeners.set(type, fn) }, removeEventListener(type, fn) { if (listeners.get(type) === fn) listeners.delete(type) },
    emit(type) { listeners.get(type)?.() }, canPlayType: () => support,
    pause() { this.pauses++ }, load() { this.loads++ }, removeAttribute(name) { if (name === 'src') this.src = '' },
  }; nodes.push(item); return item }
  class Reader {
    constructor() { this.readyState = 0; this.onload = null; this.onerror = null; this.onabort = null; this.aborts = 0; readers.push(this) }
    readAsArrayBuffer() { this.readyState = 1 }
    finish(value = bytes.buffer) { this.readyState = 2; this.result = value; this.onload?.() }
    fail() { this.readyState = 2; this.onerror?.() }
    abort() { this.aborts++; this.readyState = 2; this.onabort?.() }
  }
  const document = { documentElement: { dataset: {} }, createElement: node, getElementById: () => null }
  document.head = node('head'); document.body = node('body')
  const window = { document, location: { origin: 'http://fixture.test' }, addEventListener() {}, removeEventListener() {},
    setTimeout(fn, ms) { const id = ++timerId; timers.set(id, { fn, at: now + ms }); return id }, clearTimeout(id) { timers.delete(id) }, setInterval() { throw new Error('import must not start an interval') }, clearInterval() {},
    btoa: value => Buffer.from(value, 'binary').toString('base64'), atob: value => Buffer.from(value, 'base64').toString('binary') }
  const objectUrls = { createObjectURL() { const url = 'blob:music-' + (++urlId); urls.add(url); return url }, revokeObjectURL(url) { revoked.push(url); urls.delete(url) } }
  const context = { window, document, FileReader: Reader, Blob, Uint8Array, URL: objectUrls, URLSearchParams, AbortController,
    Date: class extends Date { static now() { return now } }, console: { error() {} } }
  runInNewContext(create550cFactory({ sources, adapter: read('src/client/550c-adapter.js') }).code, context)
  const api = window.__DBN_550C_FACTORY__({ createElement() {}, useState() {} }, { mode: 'settings', base: '/nexus/550c', storage })
  const advance = async ms => { const target = now + ms; for (;;) { const next = [...timers].filter(([, timer]) => timer.at <= target).sort((a, b) => a[1].at - b[1].at)[0]; if (!next) break; now = next[1].at; timers.delete(next[0]); next[1].fn(); await flush() }; now = target; await flush() }
  const neutral = () => assert.deepEqual(Object.fromEntries(data), seed)
  return { api, settings: api.settings, seed, data, writes, readers, nodes, timers, urls, revoked, advance, neutral, elapse: ms => { now += ms }, clock: () => now }
}
const decoder = env => env.nodes.filter(node => node.tagName === 'AUDIO' && node.src).at(-1)
const aborted = result => { assert.equal(result.state, 'rejected'); assert.equal(result.error?.name, 'AbortError') }
function released(env, cancel) {
  assert.equal(env.timers.size, 0); assert.equal(env.urls.size, 0)
  for (const reader of env.readers) { assert.equal(reader.onload, null); assert.equal(reader.onerror, null); assert.equal(reader.onabort, null) }
  for (const audio of env.nodes.filter(node => node.tagName === 'AUDIO' && node.pauses)) { assert.equal(audio.src, ''); assert.equal(audio.listeners.size, 0); assert.equal(audio.pauses, 1); assert.equal(audio.loads, 1) }
  if (cancel) assert.equal(cancel.listeners.size, 0)
}
async function loaded(env) { assert.equal(env.readers.length, 1, 'a real file uses an abortable FileReader'); env.readers[0].finish(); await flush(); const audio = decoder(env); assert.ok(audio, 'metadata is probed from a blob URL'); return audio }

test('pre-aborted music import is neutral and creates no reader or decoder', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const cancel = cancellation(); cancel.abort()
  const result = observe(env.settings.importMusic(file(), { signal: cancel.signal })); await flush()
  aborted(result); assert.equal(env.readers.length, 0); assert.equal(env.nodes.length, 2); env.neutral(); released(env, cancel)
})

test('music cancel aborts the real file reader once and ignores captured late loads', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const cancel = cancellation()
  const result = observe(env.settings.importMusic(file(), { signal: cancel.signal }))
  assert.equal(env.readers.length, 1, 'real file reading must be abortable'); const reader = env.readers[0]; const late = reader.onload
  cancel.abort(); cancel.abort(); await flush(); aborted(result); assert.equal(reader.aborts, 1); released(env, cancel); env.neutral()
  late?.(); await flush(); assert.equal(env.nodes.filter(node => node.tagName === 'AUDIO').length, 0); env.neutral()
  const next = observe(env.settings.importMusic({ size: 1, arrayBuffer: async () => new Uint8Array([0]).buffer })); await flush(); assert.equal(next.state, 'rejected', 'cancel releases the single-import lock')
})

test('music cancel releases metadata audio and blob URL before a late success can commit', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const cancel = cancellation()
  const result = observe(env.settings.importMusic(file(), { signal: cancel.signal })); const audio = await loaded(env); const late = audio.listeners.get('loadedmetadata')
  cancel.abort(); await flush(); aborted(result); assert.equal(env.revoked.length, 1); assert.equal(audio.pauses, 1); released(env, cancel); env.neutral()
  audio.duration = 2; late?.(); await flush(); env.neutral()
})

test('music import has one 8-second deadline covering reading and metadata together', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file()))
  assert.equal(env.readers.length, 1, 'bounded file reading starts before decoding'); await env.advance(7900)
  const audio = await loaded(env); await env.advance(99); assert.equal(result.state, 'pending'); await env.advance(1)
  assert.equal(result.state, 'rejected'); assert.match(result.error.message, /8 秒|8秒|timeout/i); assert.equal(audio.pauses, 1); env.neutral(); released(env)
})

test('music read timeout aborts reader and leaves all saved values unchanged', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file()))
  await env.advance(8000); assert.equal(result.state, 'rejected'); assert.match(result.error.message, /8 秒|8秒|timeout/i)
  assert.equal(env.readers[0]?.aborts, 1); env.neutral(); released(env)
})

for (const stage of ['read', 'metadata']) test('factory disposal interrupts pending music ' + stage + ' without late writes', async () => {
  const env = environment(); const result = observe(env.settings.importMusic(file())); let late
  if (stage === 'metadata') { const audio = await loaded(env); late = audio.listeners.get('loadedmetadata'); audio.duration = 2 }
  else { assert.equal(env.readers.length, 1); late = env.readers[0].onload }
  env.api.dispose(); env.api.dispose(); await flush(); aborted(result); assert.match(result.error.message, /disposed/i); released(env); env.neutral()
  late?.(); await flush(); env.neutral()
})

test('fallback arrayBuffer cancellation settles immediately and a late buffer stays neutral', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const cancel = cancellation(); let resume
  const result = observe(env.settings.importMusic({ size: bytes.length, arrayBuffer: () => new Promise(resolve => { resume = resolve }) }, { signal: cancel.signal }))
  cancel.abort(); await flush(); aborted(result); resume(bytes.buffer); await flush(); env.neutral(); assert.equal(env.nodes.filter(node => node.tagName === 'AUDIO').length, 0); released(env, cancel)
})

for (const failure of ['read', 'metadata', 'duration']) test('music ' + failure + ' failure releases resources and preserves storage', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file()))
  if (failure === 'read') { assert.equal(env.readers.length, 1); env.readers[0].fail() }
  else { const audio = await loaded(env); audio.duration = failure === 'duration' ? Infinity : 0; audio.emit(failure === 'metadata' ? 'error' : 'loadedmetadata') }
  await flush(); assert.equal(result.state, 'rejected'); env.neutral(); released(env)
})

for (const key of ['data', 'index', 'current', 'enabled']) for (const mode of ['after', 'silent']) test('quota ' + mode + ' at music ' + key + ' rolls back the complete first-import transaction', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '0', [prefix + 'bgm:volume']: '0.2', [prefix + 'login-user']: 'saved identity' }
  let once = true; const target = prefix + 'bgm:' + (key === 'data' ? 'data:' : key)
  const env = environment({ seed, fail: candidate => once && (key === 'data' ? candidate.startsWith(target) : candidate === target) ? (once = false, mode) : undefined }); t.after(() => env.api.dispose())
  const result = observe(env.settings.importMusic(plainFile())); await flush(); const audio = decoder(env); assert.ok(audio); audio.duration = 2.75; audio.emit('loadedmetadata'); await flush()
  assert.equal(result.state, 'rejected'); env.neutral(); released(env)
})

test('successful music import preserves existing metadata, current and disabled preference and releases resources', async t => {
  const old = { id: 'keep', name: 'Saved.wav', mime: 'audio/wav', bytes: 3, duration: 1, createdAt: 1, extension: true }
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: JSON.stringify([old]), [prefix + 'bgm:data:keep']: 'YWJj', [prefix + 'bgm:current']: 'keep', [prefix + 'bgm:enabled']: '0', [prefix + 'login-user']: 'saved identity' }
  const env = environment({ seed }); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file())); const audio = await loaded(env); audio.duration = 2.75; audio.emit('loadedmetadata'); await flush()
  assert.equal(result.state, 'resolved'); assert.equal(result.value.mime, 'audio/wav'); assert.equal(result.value.bytes, 16); assert.equal(result.value.duration, 2.75)
  const value = JSON.parse(JSON.stringify(env.settings.read())); assert.deepEqual(value.tracks[0], old); assert.equal(value.tracks.length, 2); assert.equal(value.bgm.current, 'keep'); assert.equal(value.bgm.enabled, false); assert.equal(value.user, 'saved identity')
  assert.equal(env.data.get(prefix + 'bgm:data:' + result.value.id), 'UklGRggAAABXQVZFAQIDBA=='); released(env)
})

test('music commit merges a fresh library snapshot rather than overwriting tracks added while decoding', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file())); const audio = await loaded(env)
  env.data.set(prefix + 'bgm:index', JSON.stringify([{ id: 'external', name: 'Other tab', bytes: 1 }])); env.data.set(prefix + 'bgm:current', 'external'); env.data.set(prefix + 'bgm:enabled', '0')
  audio.duration = 1; audio.emit('loadedmetadata'); await flush(); assert.equal(result.state, 'resolved'); const value = env.settings.read()
  assert.deepEqual(Array.from(value.tracks, track => track.id), ['external', result.value.id]); assert.equal(value.bgm.current, 'external'); assert.equal(value.bgm.enabled, false); released(env)
})

// Synchronous storage can consume the whole deadline before a timer callback gets control.
for (const boundary of ['data write', 'last enable write', 'journal read', 'post-write read']) for (const elapsed of [7999, 8000, 8001]) test('music synchronous ' + boundary + ' at ' + elapsed + 'ms respects the whole deadline', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[ ]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '0', [prefix + 'bgm:volume']: '0.2', [prefix + 'login-user']: 'saved identity' }
  let once = true; let armed = false
  const spend = () => { if (armed && once) { once = false; env.elapse(elapsed) } }
  const env = environment({ seed,
    fail: key => { if (boundary === 'data write' && key.startsWith(prefix + 'bgm:data:')) spend() },
    afterSet: key => { if (boundary === 'last enable write' && key === prefix + 'bgm:enabled') spend() },
    afterGet: (key, value) => {
      if (boundary === 'journal read' && key.startsWith(prefix + 'bgm:data:') && value === null) spend()
      if (boundary === 'post-write read' && key === prefix + 'bgm:enabled' && value === '1') spend()
    },
  }); t.after(() => env.api.dispose())
  const start = env.clock(), result = observe(env.settings.importMusic(file())), audio = await loaded(env); armed = true
  audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(once, false, 'the requested synchronous boundary was reached')
  assert.equal(env.clock() - start, elapsed, 'real factory Date.now sees synchronous storage time without timer dispatch')
  if (elapsed < 8000) { assert.equal(result.state, 'resolved'); assert.equal(env.settings.read().tracks.length, 1) }
  else { assert.equal(result.state, 'rejected'); assert.match(result.error.message, /8 秒|8秒|timeout/i); env.neutral() }
  released(env)
})

// Another tab publishes B while A writes its unique data key, before A would replace index/current/enabled.
test('music commit detects an external winner after data write and preserves its raw preferences', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '1' }
  const external = { id: 'external-id', name: 'Other tab', mime: 'audio/wav', bytes: 1, duration: 1 }
  const winner = { [prefix + 'bgm:data:external-id']: 'eA==', [prefix + 'bgm:index']: JSON.stringify([external]), [prefix + 'bgm:current']: 'external-id', [prefix + 'bgm:enabled']: '0' }
  let once = true
  const env = environment({ seed, fail: key => { if (once && key.startsWith(prefix + 'bgm:data:')) { once = false; for (const [name, value] of Object.entries(winner)) env.data.set(name, value) } } }); t.after(() => env.api.dispose())
  const result = observe(env.settings.importMusic(file())), audio = await loaded(env)
  audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(result.state, 'rejected'); assert.match(result.error.message, /changed|conflict|重试|变更/i)
  assert.deepEqual(Object.fromEntries(env.data), { ...seed, ...winner }, 'only the import-owned data is undone; external raw bytes survive')
  released(env)
})

test('music conflict between the fresh index read and journal preserves the external raw snapshot', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '1' }
  const winner = { [prefix + 'bgm:data:external-id']: 'eA==', [prefix + 'bgm:index']: '[ {"id":"external-id","name":"Other tab","bytes":1} ]', [prefix + 'bgm:current']: 'external-id', [prefix + 'bgm:enabled']: '0' }
  let armed = false
  const env = environment({ seed, afterGet: key => { if (armed && key === prefix + 'bgm:index') { armed = false; for (const [name, value] of Object.entries(winner)) env.data.set(name, value) } } }); t.after(() => env.api.dispose())
  const result = observe(env.settings.importMusic(file())), audio = await loaded(env); armed = true
  audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(result.state, 'rejected'); assert.match(result.error.message, /changed|conflict|重试|变更/i)
  assert.deepEqual(Object.fromEntries(env.data), { ...seed, ...winner }); released(env)
})

for (const changed of ['current', 'enabled']) test('music commit guards an external ' + changed + ' preference even if its own index is unchanged', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '1' }
  const key = prefix + 'bgm:' + changed, value = changed === 'current' ? 'external-choice' : '0'; let armed = true
  const env = environment({ seed, afterSet: name => { if (armed && name.startsWith(prefix + 'bgm:data:')) { armed = false; env.data.set(key, value) } } }); t.after(() => env.api.dispose())
  const result = observe(env.settings.importMusic(file())), audio = await loaded(env)
  audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(result.state, 'rejected'); assert.deepEqual(Object.fromEntries(env.data), { ...seed, [key]: value }); released(env)
})

for (const stage of ['index', 'current', 'enabled']) test('music rollback after external winner at ' + stage + ' keeps only externally changed raw values', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '0' }
  const winner = { [prefix + 'bgm:data:external-id']: 'eA==', [prefix + 'bgm:index']: '[ {"id":"external-id","name":"Other tab","bytes":1} ]', [prefix + 'bgm:current']: 'external-id', [prefix + 'bgm:enabled']: '0' }
  let armed = true
  const env = environment({ seed, afterSet: key => { if (armed && key === prefix + 'bgm:' + stage) { armed = false; for (const [name, value] of Object.entries(winner)) env.data.set(name, value) } } }); t.after(() => env.api.dispose())
  const result = observe(env.settings.importMusic(file())), audio = await loaded(env)
  audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(result.state, 'rejected'); assert.deepEqual(Object.fromEntries(env.data), { ...seed, ...winner }); released(env)
})

test('music quota compensation skips externally replaced index/current/enabled and data bytes', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '0' }
  const winner = { [prefix + 'bgm:index']: '[{"id":"external-id","bytes":1}]', [prefix + 'bgm:current']: 'external-id', [prefix + 'bgm:enabled']: '0', [prefix + 'bgm:data:external-id']: 'eA==' }
  let ownData; let armed = true
  const env = environment({ seed, fail: key => { if (armed && key === prefix + 'bgm:enabled') return 'after' }, afterSet: key => {
    if (key.startsWith(prefix + 'bgm:data:')) ownData = key
    if (armed && key === prefix + 'bgm:enabled') { armed = false; for (const [name, value] of Object.entries(winner)) env.data.set(name, value); env.data.set(ownData, 'ZXh0ZXJuYWw=') }
  } }); t.after(() => env.api.dispose())
  const result = observe(env.settings.importMusic(file())), audio = await loaded(env)
  audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(result.state, 'rejected'); assert.deepEqual(Object.fromEntries(env.data), { ...seed, ...winner, [ownData]: 'ZXh0ZXJuYWw=' }); released(env)
})

test('music import permits an unrelated external preference while committing its own keys', async t => {
  let armed = true
  const env = environment({ afterSet: key => { if (armed && key.startsWith(prefix + 'bgm:data:')) { armed = false; env.data.set('unrelated', 'external value') } } }); t.after(() => env.api.dispose())
  const result = observe(env.settings.importMusic(file())), audio = await loaded(env)
  audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(result.state, 'resolved'); assert.equal(env.data.get('unrelated'), 'external value'); assert.equal(env.settings.read().tracks.length, 1); released(env)
})

test('music commit rechecks the total cap after a concurrent library change', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file())); const audio = await loaded(env)
  const full = JSON.stringify([{ id: 'external', name: 'Full library', bytes: 3686 * 1024 }]); env.data.set(prefix + 'bgm:index', full)
  audio.duration = 1; audio.emit('loadedmetadata'); await flush(); assert.equal(result.state, 'rejected'); assert.match(result.error.message, /满|上限/)
  assert.equal(env.data.get(prefix + 'bgm:index'), full); assert.equal(env.writes.length, 0); released(env)
})
