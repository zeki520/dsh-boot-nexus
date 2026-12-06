import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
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
function sharedLocks() {
  const queues = new Map(), active = new Set()
  const pump = name => {
    if (active.has(name)) return
    const queue = queues.get(name) || [], item = queue.shift()
    if (!item) return
    if (item.signal?.aborted) { item.reject(Object.assign(new Error('lock aborted'), { name: 'AbortError' })); pump(name); return }
    active.add(name); item.signal?.removeEventListener('abort', item.abort)
    Promise.resolve().then(() => item.work({ name })).then(item.resolve, item.reject).finally(() => { active.delete(name); pump(name) })
  }
  return { request(name, options, work) {
    return new Promise((resolve, reject) => {
      const queue = queues.get(name) || []; queues.set(name, queue)
      const item = { signal: options.signal, work, resolve, reject }
      item.abort = () => { const index = queue.indexOf(item); if (index >= 0) { queue.splice(index, 1); reject(Object.assign(new Error('lock aborted'), { name: 'AbortError' })) } }
      queue.push(item); item.signal?.addEventListener('abort', item.abort, { once: true }); pump(name)
    })
  } }
}
function environment({ seed = { unrelated: 'keep' }, fail, afterGet, afterSet, support = 'probably', locks = sharedLocks() } = {}) {
  const data = new Map(Object.entries(seed)); const writes = []; const readers = []; const nodes = []; const timers = new Map(); const urls = new Set(); const revoked = []
  let now = 100000; let timerId = 0; let urlId = 0
  const storage = { get length() { return data.size }, key(index) { return [...data.keys()][index] ?? null }, getItem(key) { const value = data.get(key) ?? null; afterGet?.(key, value); return value },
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
  const window = { document, navigator: { locks }, location: { origin: 'http://fixture.test' }, addEventListener() {}, removeEventListener() {},
    setTimeout(fn, ms) { const id = ++timerId; timers.set(id, { fn, at: now + ms }); return id }, clearTimeout(id) { timers.delete(id) }, setInterval() { throw new Error('import must not start an interval') }, clearInterval() {},
    btoa: value => Buffer.from(value, 'binary').toString('base64'), atob: value => Buffer.from(value, 'base64').toString('binary') }
  const objectUrls = { createObjectURL() { const url = 'blob:music-' + (++urlId); urls.add(url); return url }, revokeObjectURL(url) { revoked.push(url); urls.delete(url) } }
  const context = { window, document, FileReader: Reader, Blob, Uint8Array, URL: objectUrls, URLSearchParams, AbortController,
    Date: class extends Date { static now() { return now } }, console: { error() {} } }
  runInNewContext(create550cFactory({ sources, adapter: read('src/client/550c-adapter.js') }).code, context)
  const api = window.__DBN_550C_FACTORY__({ createElement() {}, useState() {} }, { mode: 'settings', base: '/nexus/550c', storage })
  const advance = async ms => { const target = now + ms; for (;;) { const next = [...timers].filter(([, timer]) => timer.at <= target).sort((a, b) => a[1].at - b[1].at)[0]; if (!next) break; now = next[1].at; timers.delete(next[0]); next[1].fn(); await flush() }; now = target; await flush() }
  const neutral = () => assert.deepEqual(Object.fromEntries(data), seed)
  return { api, settings: api.settings, seed, data, writes, readers, nodes, timers, urls, revoked, advance, neutral, storage, window, locks, spawn: () => window.__DBN_550C_FACTORY__({ createElement() {}, useState() {} }, { mode: 'settings', base: '/nexus/550c', storage }), elapse: ms => { now += ms }, clock: () => now }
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

const operationPrefix = prefix + 'bgm:op:v1:'
for (const boundary of ['payload', 'state']) for (const existing of [false, true]) for (const mode of ['before', 'silent', 'after']) test('quota ' + mode + ' at owned ' + boundary + ' publication preserves the ' + (existing ? 'existing' : 'first') + ' library', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: existing ? '[{"id":"keep","name":"Old","bytes":1}]' : '[]', [prefix + 'bgm:current']: existing ? 'keep' : '', [prefix + 'bgm:enabled']: '0', [prefix + 'login-user']: 'saved identity' }
  let once = true
  const env = environment({ seed, fail: key => once && (boundary === 'state' ? key === ownedState : key.startsWith(ownedData)) ? (once = false, mode) : undefined }); t.after(() => env.api.dispose())
  const result = await importTrack(env)
  assert.equal(once, false, 'the real immutable publication was attempted')
  if (mode === 'after') { assert.equal(result.state, 'resolved', 'persist-then-throw is already committed'); assert.equal(env.settings.read().tracks.length, existing ? 2 : 1) }
  else { assert.equal(result.state, 'rejected'); env.neutral(); assert.equal(env.settings.read().tracks.length, existing ? 1 : 0) }
  for (const [key, value] of Object.entries(seed)) assert.equal(env.data.get(key), value)
  released(env)
})

test('successful music import preserves existing metadata, current and disabled preference and releases resources', async t => {
  const old = { id: 'keep', name: 'Saved.wav', mime: 'audio/wav', bytes: 3, duration: 1, createdAt: 1, extension: true }
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: JSON.stringify([old]), [prefix + 'bgm:data:keep']: 'YWJj', [prefix + 'bgm:current']: 'keep', [prefix + 'bgm:enabled']: '0', [prefix + 'login-user']: 'saved identity' }
  const env = environment({ seed }); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file())); const audio = await loaded(env); audio.duration = 2.75; audio.emit('loadedmetadata'); await flush()
  assert.equal(result.state, 'resolved'); assert.equal(result.value.mime, 'audio/wav'); assert.equal(result.value.bytes, 16); assert.equal(result.value.duration, 2.75)
  const value = JSON.parse(JSON.stringify(env.settings.read())); assert.deepEqual(value.tracks[0], old); assert.equal(value.tracks.length, 2); assert.equal(value.bgm.current, 'keep'); assert.equal(value.bgm.enabled, false); assert.equal(value.user, 'saved identity')
  assert.equal(JSON.parse(records(env)[0][1]).data, 'UklGRggAAABXQVZFAQIDBA=='); for (const [key, raw] of Object.entries(seed)) assert.equal(env.data.get(key), raw); released(env)
})

test('music commit merges a fresh library snapshot rather than overwriting tracks added while decoding', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file())); const audio = await loaded(env)
  env.data.set(prefix + 'bgm:index', JSON.stringify([{ id: 'external', name: 'Other tab', bytes: 1 }])); env.data.set(prefix + 'bgm:current', 'external'); env.data.set(prefix + 'bgm:enabled', '0')
  audio.duration = 1; audio.emit('loadedmetadata'); await flush(); assert.equal(result.state, 'resolved'); const value = env.settings.read()
  assert.deepEqual(Array.from(value.tracks, track => track.id), ['external', result.value.id]); assert.equal(value.bgm.current, 'external'); assert.equal(value.bgm.enabled, false); released(env)
})

// Prepare/lock waiting obey the entire deadline. The final atomic set itself is non-preemptible.
for (const boundary of ['prepare read', 'publication', 'read-back']) for (const elapsed of [7999, 8000, 8001]) test('music synchronous ' + boundary + ' at ' + elapsed + 'ms has an explicit commit boundary', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[ ]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '0' }
  let armed = false, once = true
  const spend = () => { if (armed && once) { once = false; env.elapse(elapsed) } }
  const env = environment({ seed, fail: key => { if (boundary === 'publication' && key === ownedState) spend() }, afterGet: (key, value) => {
    if (boundary === 'prepare read' && key === prefix + 'bgm:current') spend()
    if (boundary === 'read-back' && key === ownedState && value !== null) spend()
  } }); t.after(() => env.api.dispose())
  const start = env.clock(), result = observe(env.settings.importMusic(file())), audio = await loaded(env); armed = true; audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(once, false); assert.equal(env.clock() - start, elapsed)
  if (boundary === 'prepare read' && elapsed >= 8000) { assert.equal(result.state, 'rejected'); assert.match(result.error.message, /8 秒|8秒|timeout/i); env.neutral() }
  else { assert.equal(result.state, 'resolved'); assert.equal(env.settings.read().tracks.length, 1); assert.equal(records(env).length, 1) }
  released(env)
})

for (const stage of ['prepare', 'publish', 'persist-then-throw']) test('immutable import preserves an external winner during ' + stage, async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '1' }
  const winner = { [prefix + 'bgm:data:B']: 'Qg==', [prefix + 'bgm:index']: '[ {"id":"B","name":"Other tab","bytes":1} ]', [prefix + 'bgm:current']: 'B', [prefix + 'bgm:enabled']: '0' }
  let armed = false, injected = false
  const replace = () => { if (armed && !injected) { injected = true; for (const [key, value] of Object.entries(winner)) env.data.set(key, value) } }
  const env = environment({ seed, afterGet: key => { if (stage === 'prepare' && key === prefix + 'bgm:current') replace() }, fail: key => {
    if (stage !== 'prepare' && key === ownedState) { replace(); if (stage === 'persist-then-throw') return 'after' }
  } }); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file())), audio = await loaded(env); armed = true; audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(injected, true); assert.equal(result.state, 'resolved'); for (const [key, value] of Object.entries(winner)) assert.equal(env.data.get(key), value)
  const read = env.settings.read(); assert.deepEqual(Array.from(read.tracks, track => track.id), ['B', result.value.id]); assert.equal(read.bgm.current, 'B'); assert.equal(read.bgm.enabled, false); released(env)
})
for (const preference of ['current', 'enabled']) test('immutable import retains a concurrent legacy ' + preference + ' preference', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '1' }, key = prefix + 'bgm:' + preference, value = preference === 'current' ? 'B-current' : '0'; let injected = false
  const env = environment({ seed, fail: name => { if (!injected && name === ownedState) { injected = true; env.data.set(key, value) } } }); t.after(() => env.api.dispose()); const result = await importTrack(env)
  assert.equal(injected, true); assert.equal(result.state, 'resolved'); assert.equal(env.data.get(key), value); assert.equal(env.settings.read().bgm[preference], preference === 'current' ? 'B-current' : false); released(env)
})
test('music import permits an unrelated external preference while committing only a unique record', async t => {
  let injected = false; const env = environment({ afterSet: key => { if (!injected && key === ownedState) { injected = true; env.data.set('unrelated', 'external value') } } }); t.after(() => env.api.dispose()); const result = await importTrack(env)
  assert.equal(injected, true); assert.equal(result.state, 'resolved'); assert.equal(env.data.get('unrelated'), 'external value'); assert.equal(env.settings.read().tracks.length, 1); released(env)
})

test('music commit rechecks the total cap after a concurrent library change', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file())); const audio = await loaded(env)
  const full = JSON.stringify([{ id: 'external', name: 'Full library', bytes: 3686 * 1024 }]); env.data.set(prefix + 'bgm:index', full); env.data.set(prefix + 'bgm:data:external', Buffer.alloc(3774464).toString('base64'))
  audio.duration = 1; audio.emit('loadedmetadata'); await flush(); assert.equal(result.state, 'rejected'); assert.match(result.error.message, /满|上限/)
  assert.equal(env.data.get(prefix + 'bgm:index'), full); assert.equal(env.writes.length, 0); released(env)
})

// These three cases were observed RED against adapter SHA 9c02f4c2... before the protocol change.
// Injection now occurs at the real v2 state commit: legacy keys never enter compensation.
test('residual CAS: B published inside the final set survives the import publication', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '0' }
  const winner = { [prefix + 'bgm:data:B']: 'Qg==', [prefix + 'bgm:index']: '[{"id":"B","name":"B committed","bytes":1}]', [prefix + 'bgm:current']: 'B', [prefix + 'bgm:enabled']: '0' }; let injected = false
  const env = environment({ seed, fail: key => { if (!injected && key === ownedState) { injected = true; for (const [name, value] of Object.entries(winner)) env.data.set(name, value) } } }); t.after(() => env.api.dispose())
  const result = await importTrack(env); assert.equal(injected, true); assert.equal(result.state, 'resolved')
  for (const [name, value] of Object.entries(winner)) assert.equal(env.data.get(name), value, 'A never overwrites or compensates a legacy B key')
  assert.deepEqual(Array.from(env.settings.read().tracks, track => track.id), ['B', result.value.id]); released(env)
})
test('residual CAS: B current changed after the last getter survives a failed unpublished append', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '0' }; let armed = false, injected = false
  const env = environment({ seed, afterGet: (key, value) => { if (armed && !injected && key === prefix + 'bgm:current' && value === '') { injected = true; env.data.set(key, 'B-current') } }, fail: key => key === ownedState ? 'before' : undefined }); t.after(() => env.api.dispose())
  const result = observe(env.settings.importMusic(file())), audio = await loaded(env); armed = true; audio.duration = 1; audio.emit('loadedmetadata'); await flush()
  assert.equal(injected, true); assert.equal(result.state, 'rejected'); assert.equal(env.data.get(prefix + 'bgm:current'), 'B-current'); assert.deepEqual(Object.fromEntries(env.data), { ...seed, [prefix + 'bgm:current']: 'B-current' }); released(env)
})
test('residual CAS: identical-byte ABA adoption keeps B data index current and the published op', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: '[]', [prefix + 'bgm:current']: '', [prefix + 'bgm:enabled']: '0' }; let adopted = false, id, index
  const env = environment({ seed, fail: key => !adopted && key === ownedState ? 'after' : undefined, afterSet: (key, value) => {
    if (!adopted && key === ownedState) {
      adopted = true; const current = JSON.parse(value), track = current.tracks.at(-1); id = track.id; index = JSON.stringify([track]); const payload = JSON.parse(env.data.get(ownedData + id))
      const winner = { [prefix + 'bgm:data:' + id]: payload.data, [prefix + 'bgm:index']: index, [prefix + 'bgm:current']: id, [key]: value }
      for (const [name, raw] of Object.entries(winner)) { env.data.set(name, raw); env.data.delete(name); env.data.set(name, raw) }
    }
  } }); t.after(() => env.api.dispose()); const result = await importTrack(env)
  assert.equal(adopted, true); assert.equal(result.state, 'resolved', 'an already published complete operation survives proxy throw')
  assert.equal(env.data.get(prefix + 'bgm:data:' + id), 'UklGRggAAABXQVZFAQIDBA=='); assert.equal(env.data.get(prefix + 'bgm:index'), index); assert.equal(env.data.get(prefix + 'bgm:current'), id); assert.equal(records(env).length, 1); released(env)
})

const legacySeed = () => ({ unrelated: 'keep', [prefix + 'bgm:index']: '[ {"id":"legacy","name":"Original","bytes":1,"custom":true} ]', [prefix + 'bgm:data:legacy']: 'eA==', [prefix + 'bgm:current']: 'legacy', [prefix + 'bgm:enabled']: '0' })
const records = env => [...env.data].filter(([key]) => key.startsWith(ownedData))
async function importTrack(env, name = 'Track.wav') {
  const value = file(); value.name = name
  const result = observe(env.settings.importMusic(value)); const reader = env.readers.filter(item => item.readyState === 1).at(-1); assert.ok(reader); reader.finish(); await flush()
  const audio = decoder(env); assert.ok(audio); audio.duration = 1; audio.emit('loadedmetadata'); await flush(); return result
}

test('immutable music: imported originals are additive and both legacy native ids and bytes survive restart', async t => {
  const seed = legacySeed(), env = environment({ seed }); t.after(() => env.api.dispose())
  const result = await importTrack(env); assert.equal(result.state, 'resolved')
  for (const [key, value] of Object.entries(seed)) assert.equal(env.data.get(key), value, 'import never rewrites an existing legacy key')
  assert.equal(records(env).length, 1, 'one owned payload is referenced by the atomic state commit')
  const operation = JSON.parse(records(env)[0][1]); assert.equal(operation.format, 'nexus-550c-audio/v2'); assert.equal(operation.data, 'UklGRggAAABXQVZFAQIDBA==')
  const restarted = environment({ seed: Object.fromEntries(env.data) }); t.after(() => restarted.api.dispose())
  const read = restarted.settings.read(); assert.deepEqual(Array.from(read.tracks, track => track.id), ['legacy', result.value.id]); assert.equal(read.bgm.current, 'legacy'); assert.equal(read.tracks[0].custom, true)
})

test('immutable music: rename remove and selection are immediate operations without rewriting legacy raw keys', async t => {
  const seed = legacySeed(), env = environment({ seed }); t.after(() => env.api.dispose()); const imported = await importTrack(env)
  assert.equal(imported.state, 'resolved'); const id = imported.value.id
  assert.equal((await env.settings.renameMusic('legacy', ' Preserved identity ')).tracks[0].name, 'Preserved identity')
  assert.equal((await env.settings.write({ bgm: { current: id, enabled: true } })).bgm.current, id)
  const after = await env.settings.removeMusic(id); assert.equal(after.tracks.length, 1); assert.equal(after.bgm.current, 'legacy')
  for (const [key, value] of Object.entries(seed)) assert.equal(env.data.get(key), value, 'legacy originals remain byte-for-byte unchanged even after native editing')
  const restarted = environment({ seed: Object.fromEntries(env.data) }); t.after(() => restarted.api.dispose()); const read = restarted.settings.read()
  assert.equal(read.tracks[0].name, 'Preserved identity'); assert.equal(read.tracks[0].custom, true); assert.equal(read.bgm.current, 'legacy'); assert.equal(read.bgm.enabled, true)
})

test('immutable music: a failed unpublished append preserves every previously committed record and legacy byte', async t => {
  const seed = legacySeed(); let armed = false
  const env = environment({ seed, fail: key => armed && key.startsWith(ownedData) ? 'before' : undefined }); t.after(() => env.api.dispose())
  const first = await importTrack(env); assert.equal(first.state, 'resolved'); const committed = Object.fromEntries(env.data); armed = true
  const failed = await importTrack(env); assert.equal(failed.state, 'rejected'); assert.deepEqual(Object.fromEntries(env.data), committed); assert.equal(env.settings.read().tracks.length, 2); released(env)
})

for (const reason of ['timeout', 'abort', 'dispose']) test('immutable music: queued import ' + reason + ' never publishes after the holder releases', async t => {
  const env = environment(); t.after(() => env.api.dispose()); let release
  const holder = env.locks.request('nexus-550c-music-v1:' + prefix + 'bgm:index', {}, () => new Promise(resolve => { release = resolve })); await flush()
  const cancel = cancellation(), result = observe(env.settings.importMusic(file(), { signal: cancel.signal })), audio = await loaded(env); audio.duration = 1; audio.emit('loadedmetadata'); await flush(); assert.equal(result.state, 'pending')
  if (reason === 'timeout') await env.advance(8000)
  else if (reason === 'abort') { cancel.abort(); await flush() }
  else { env.api.dispose(); await flush() }
  assert.equal(result.state, 'rejected'); env.neutral(); released(env, cancel)
  release(); await holder; await flush(); env.neutral()
})

test('immutable music: two cooperating factories serialize fresh cap checks and only one fills the remaining capacity', async t => {
  const seed = { unrelated: 'keep', [prefix + 'bgm:index']: JSON.stringify([{ id: 'legacy', bytes: 3774448 }]), [prefix + 'bgm:data:legacy']: Buffer.alloc(3774448).toString('base64') }, env = environment({ seed }), second = env.spawn(); t.after(() => { env.api.dispose(); second.dispose() })
  const left = observe(env.settings.importMusic(file())), right = observe(second.settings.importMusic(file())); env.readers.forEach(reader => reader.finish()); await flush()
  const audio = env.nodes.filter(node => node.tagName === 'AUDIO' && node.src); assert.equal(audio.length, 2); for (const node of audio) { node.duration = 1; node.emit('loadedmetadata') }; await flush(); await flush()
  assert.deepEqual([left.state, right.state].sort(), ['rejected', 'resolved']); assert.match((left.error || right.error).message, /满|上限/)
  assert.equal(env.settings.read().tracks.reduce((sum, track) => sum + track.bytes, 0), 3774464); assert.equal(second.settings.read().tracks.length, 2); assert.equal(records(env).length, 1); released(env)
})

test('immutable music: missing Web Locks fails closed and never substitutes a realm-only lock', async t => {
  const env = environment({ locks: null }); t.after(() => env.api.dispose()); const result = observe(env.settings.importMusic(file())); await flush(); assert.equal(env.readers.length, 0)
  assert.equal(result.state, 'rejected'); assert.match(result.error.message, /Web Locks/); env.neutral(); released(env)
})

test('immutable music: malformed foreign and unsupported-version records do not hide legacy originals', async t => {
  const seed = { ...legacySeed(), [operationPrefix + 'broken']: '{', [operationPrefix + 'foreign']: JSON.stringify({ format: 'nexus-550c-music/v2', token: 'foreign', order: 1, kind: 'remove', id: 'legacy' }), [operationPrefix + 'invalid']: JSON.stringify({ format: 'nexus-550c-music/v1', token: 'invalid', order: 2, kind: 'import', track: { id: 'bad', bytes: 9999999 }, data: 'eA==' }) }
  const env = environment({ seed }); t.after(() => env.api.dispose()); assert.deepEqual(Array.from(env.settings.read().tracks, track => track.id), ['legacy']); env.neutral()
  assert.equal(env.settings.musicStorage().unknownRaw, true)
  const result = observe(env.settings.importMusic(file())); await flush(); assert.equal(result.state, 'rejected'); assert.equal(env.readers.length, 0); for (const [key, value] of Object.entries(seed)) assert.equal(env.data.get(key), value)
  const restarted = environment({ seed: Object.fromEntries(env.data) }); t.after(() => restarted.api.dispose()); assert.equal(restarted.settings.read().tracks.length, 1); released(env)
})

test('immutable music: invalid record metadata is ignored rather than reaching native and React consumers', t => {
  const seed = { ...legacySeed() }, track = { id: 'bad', name: { hidden: 'not renderable' }, mime: 'audio/wav', bytes: 1, duration: 1, createdAt: 1 }
  seed[operationPrefix + 'invalid-metadata'] = JSON.stringify({ format: 'nexus-550c-music/v1', token: 'invalid-metadata', order: 1, kind: 'import', track, data: 'eA==' })
  const env = environment({ seed }); t.after(() => env.api.dispose()); assert.deepEqual(Array.from(env.settings.read().tracks, track => track.id), ['legacy']); env.neutral()
})
test('immutable music: Storage without enumeration fails before an invisible record can be published', async t => {
  const env = environment(); t.after(() => env.api.dispose()); delete env.storage.key
  const result = observe(env.settings.importMusic(file())); await flush(); assert.equal(env.readers.length, 0); assert.equal(result.state, 'rejected'); assert.match(result.error.message, /enumerat|Storage/i); env.neutral(); released(env)
})

test('physical raw cap: repeated removal and replacement retain at most 3774464 original bytes', async t => {
  const env = environment(); t.after(() => env.api.dispose())
  const payload = new Uint8Array(1887233); payload.set(bytes)
  const retained = () => [...env.data].reduce((sum, [key, value]) => {
    if (key.startsWith(prefix + 'bgm:data:') || key.startsWith(ownedData)) return sum + Buffer.from(key.startsWith(ownedData) ? JSON.parse(value).data : value, 'base64').length
    if (!key.startsWith(operationPrefix)) return sum
    const operation = JSON.parse(value)
    return sum + (operation.kind === 'import' ? Buffer.from(operation.data, 'base64').length : 0)
  }, 0)
  for (let cycle = 0; cycle < 3; cycle++) {
    const input = Object.assign(new Blob([payload], { type: 'audio/wav' }), { name: 'Replacement-' + cycle + '.wav' })
    const result = observe(env.settings.importMusic(input)); const reader = env.readers.filter(item => item.readyState === 1).at(-1); assert.ok(reader)
    reader.finish(payload.buffer); await flush(); const audio = decoder(env); assert.ok(audio); audio.duration = 1; audio.emit('loadedmetadata'); await flush()
    assert.equal(result.state, 'resolved', 'removal must make room for a later replacement')
    assert.ok(retained() <= 3774464, 'physically retained original audio bytes exceed the unchanged raw cap after replacement ' + cycle + ': ' + retained())
    await env.settings.renameMusic(result.value.id, 'Renamed replacement ' + cycle); await env.settings.removeMusic(result.value.id)
    assert.equal(env.settings.read().tracks.length, 0); released(env)
  }
})

const ownedPrefix = prefix + 'bgm:nexus:v2:'
const ownedState = ownedPrefix + 'state'
const ownedData = ownedPrefix + 'data:'

test('owned music: a single state commit and separate original survive rename current and restart', async t => {
  const seed = legacySeed(), env = environment({ seed }); t.after(() => env.api.dispose())
  const result = await importTrack(env); assert.equal(result.state, 'resolved')
  const payloads = [...env.data].filter(([key]) => key.startsWith(ownedData))
  assert.equal(payloads.length, 1, 'validated original is stored separately in the owned namespace')
  assert.equal(JSON.parse(payloads[0][1]).data, 'UklGRggAAABXQVZFAQIDBA=='); const original = JSON.parse(payloads[0][1]); assert.equal(original.fingerprint, createHash('sha256').update(original.id + ':' + original.data).digest('hex')); assert.ok(env.data.get(ownedState))
  const renamed = env.settings.renameMusic(result.value.id, ' new name '); assert.equal(typeof renamed.then, 'function'); await renamed
  const written = env.settings.write({ bgm: { current: result.value.id, enabled: true } }); assert.equal(typeof written.then, 'function'); await written
  const restarted = environment({ seed: Object.fromEntries(env.data) }); t.after(() => restarted.api.dispose())
  assert.equal(restarted.settings.read().bgm.current, result.value.id); assert.equal(restarted.settings.read().tracks.at(-1).name, 'new name')
  for (const [key, value] of Object.entries(seed)) assert.equal(env.data.get(key), value)
  assert.equal([...env.data].filter(([key]) => key.startsWith(ownedPrefix)).length, 2, 'metadata mutations update one bounded record')
})

for (const method of ['write', 'renameMusic', 'removeMusic']) test('owned music: ' + method + ' waits for the shared import lock and times out without late writes', async t => {
  const env = environment({ seed: legacySeed() }); t.after(() => env.api.dispose()); let release
  const holder = env.locks.request('nexus-550c-music-v1:' + prefix + 'bgm:index', {}, () => new Promise(resolve => { release = resolve })); await flush()
  const promise = method === 'write' ? env.settings.write({ user: 'late', bgm: { enabled: true } }) : method === 'renameMusic' ? env.settings.renameMusic('legacy', 'late') : env.settings.removeMusic('legacy')
  assert.equal(typeof promise.then, 'function', 'every persistent mutation has a real Promise contract')
  const result = observe(promise); await flush(); assert.equal(result.state, 'pending'); env.neutral()
  await env.advance(8000); assert.equal(result.state, 'rejected'); assert.match(result.error.message, /8 秒|8秒|timeout/i); env.neutral(); released(env)
  release(); await holder; await flush(); env.neutral()
})

for (const method of ['write', 'renameMusic', 'removeMusic']) test('owned music: ' + method + ' fails closed without Web Locks', async t => {
  const env = environment({ seed: legacySeed(), locks: null }); t.after(() => env.api.dispose())
  await assert.rejects(Promise.resolve().then(() => method === 'write' ? env.settings.write({ user: 'late' }) : method === 'renameMusic' ? env.settings.renameMusic('legacy', 'late') : env.settings.removeMusic('legacy')), /Web Locks/)
  env.neutral()
})

test('owned music: deleting a legacy item retains its original raw budget including unindexed originals', async t => {
  const full = Buffer.alloc(3774464).toString('base64'), seed = { ...legacySeed(), [prefix + 'bgm:data:legacy']: full, [prefix + 'bgm:data:unindexed']: 'eA==' }
  const env = environment({ seed }); t.after(() => env.api.dispose()); await env.settings.removeMusic('legacy')
  assert.equal(env.settings.read().tracks.length, 0); assert.equal(env.data.get(prefix + 'bgm:data:legacy'), full)
  const rejected = observe(env.settings.importMusic(file())); await flush()
  assert.equal(env.readers.length, 0, 'physical admission uses all retained originals before reading another file')
  assert.equal(rejected.state, 'rejected'); assert.match(rejected.error.message, /满|上限|raw|容量/)
  assert.equal(env.settings.musicStorage().rawBytes, 3774465); assert.equal(env.data.get(prefix + 'bgm:data:unindexed'), 'eA==')
})

test('owned music: failed own-payload deletion remains in raw usage and later locked cleanup frees replacement room', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const result = await importTrack(env); assert.equal(result.state, 'resolved')
  const remove = env.storage.removeItem; let blocked = true
  env.storage.removeItem = key => { if (key.startsWith(ownedData) && blocked) throw new Error('delete fixture'); return remove(key) }
  await env.settings.removeMusic(result.value.id)
  assert.equal(env.settings.read().tracks.length, 0); assert.equal(env.settings.musicStorage().rawBytes, 16)
  assert.equal([...env.data.keys()].filter(key => key.startsWith(ownedData)).length, 1)
  blocked = false; const replacement = await importTrack(env); assert.equal(replacement.state, 'resolved'); assert.equal(env.settings.musicStorage().rawBytes, 16)
  assert.equal([...env.data.keys()].filter(key => key.startsWith(ownedData)).length, 1); released(env)
})

test('owned music: corrupt state is read-only and never authorizes orphan or legacy collection', async t => {
  const seed = { ...legacySeed(), [ownedState]: '{broken', [ownedData + 'orphan']: 'eA==' }, env = environment({ seed }); t.after(() => env.api.dispose())
  assert.deepEqual(Array.from(env.settings.read().tracks, track => track.id), ['legacy'])
  await assert.rejects(Promise.resolve().then(() => env.settings.write({ user: 'new' })), /corrupt|损坏/i)
  env.neutral(); assert.equal(env.settings.musicStorage().corrupt, true)
})

test('owned music: restart collects only unreferenced owned payloads under the shared lock', async t => {
  const prior = environment({ seed: legacySeed() }); const imported = await importTrack(prior); assert.equal(imported.state, 'resolved'); const seed = Object.fromEntries(prior.data); prior.api.dispose(); delete seed[ownedState]; const orphan = Object.keys(seed).find(key => key.startsWith(ownedData))
  const env = environment({ seed }); t.after(() => env.api.dispose()); let release
  const holder = env.locks.request('nexus-550c-music-v1:' + prefix + 'bgm:index', {}, () => new Promise(resolve => { release = resolve })); await flush()
  const pending = env.settings.write({}); await flush(); assert.equal(env.data.get(orphan), seed[orphan])
  release(); await holder; await pending
  assert.equal(env.data.has(orphan), false); for (const [key, value] of Object.entries(legacySeed())) assert.equal(env.data.get(key), value)
  const usage = env.settings.musicStorage(); assert.equal(usage.rawBytes, 1); assert.equal(usage.rawLimit, 3774464); assert.equal(usage.quotaBytes, null)
  assert.ok(usage.physicalUtf8Bytes > usage.rawBytes); assert.ok(usage.physicalUtf16Bytes >= usage.physicalUtf8Bytes)
})

for (const aba of [false, true]) test('owned revision: A host rejection never restores over B' + (aba ? ' after byte-identical ABA' : ''), async t => {
  const env = environment({ seed: legacySeed() }), other = env.spawn(); t.after(() => { env.api.dispose(); other.dispose() })
  const original = env.settings.read(), a = await env.settings.write({ user: 'A' })
  assert.ok(Number.isSafeInteger(a.receipt?.revision), 'write returns an ownership receipt without putting it in the preference JSON')
  await other.settings.write({ user: 'B' }); if (aba) await other.settings.write({ user: 'A' })
  const committed = Object.fromEntries(env.data)
  await assert.rejects(env.settings.write(original, { expectedRevision: a.receipt.revision }), /conflict|revision/i)
  assert.deepEqual(Object.fromEntries(env.data), committed); assert.equal(env.settings.read().user, aba ? 'A' : 'B')
})

test('owned revision: uncontended host rejection can restore only its own accepted revision', async t => {
  const env = environment({ seed: legacySeed() }); t.after(() => env.api.dispose()); const before = env.settings.read(), written = await env.settings.write({ user: 'A' })
  assert.equal(Object.keys(written).includes('receipt'), false)
  const restored = await env.settings.write(before, { expectedRevision: written.receipt.revision })
  assert.equal(restored.user, before.user); assert.ok(restored.receipt.revision > written.receipt.revision)
})

for (const fault of ['enumeration', 'read', 'malformed']) test('owned usage: ' + fault + ' is unknown and blocks growth but permits metadata', async t => {
  const env = environment({ seed: legacySeed() }); t.after(() => env.api.dispose())
  if (fault === 'enumeration') env.storage.key = () => null
  if (fault === 'read') { const get = env.storage.getItem; env.storage.getItem = key => { if (key === prefix + 'bgm:data:legacy') throw new Error('read fixture'); return get(key) } }
  if (fault === 'malformed') env.data.set(prefix + 'bgm:data:legacy', 'not base64')
  const usage = env.settings.musicStorage(); assert.equal(usage.unknownRaw, true); assert.equal(usage.remainingRawBytes, 0); assert.equal(usage.overLimit, false)
  const result = observe(env.settings.importMusic(file())); await flush(); assert.equal(result.state, 'rejected'); assert.equal(env.readers.length, 0)
  await env.settings.write({ user: 'metadata remains usable' }); assert.equal(env.settings.read().user, 'metadata remains usable')
})

test('owned usage: equal bytes at separate keys, hidden originals and historical audio each consume raw budget', async t => {
  const seed = { ...legacySeed(), [prefix + 'bgm:data:unindexed']: 'eA==', [operationPrefix + 'historical']: JSON.stringify({ kind: 'import', data: 'eA==' }) }
  const env = environment({ seed }); t.after(() => env.api.dispose()); await env.settings.removeMusic('legacy')
  const usage = env.settings.musicStorage(); assert.equal(usage.rawBytes, 3); assert.equal(usage.legacyRawBytes, 2); assert.equal(usage.experimentalRawBytes, 1); assert.equal(usage.remainingRawBytes, 3774461)
  for (const [key, value] of Object.entries(seed)) assert.equal(env.data.get(key), value)
})

test('owned cleanup: over-limit originals allow owned removal and metadata but never legacy raw deletion', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const imported = await importTrack(env); assert.equal(imported.state, 'resolved')
  const external = Buffer.alloc(3774464).toString('base64'); env.data.set(prefix + 'bgm:data:unindexed', external)
  assert.equal(env.settings.musicStorage().overLimit, true); await env.settings.write({ user: 'over-limit metadata' }); assert.equal(env.settings.read().user, 'over-limit metadata')
  await env.settings.removeMusic(imported.value.id); assert.equal(env.settings.musicStorage().overLimit, false); assert.equal(env.settings.musicStorage().rawBytes, 3774464); assert.equal(env.data.get(prefix + 'bgm:data:unindexed'), external)
})

for (const behavior of ['before', 'after']) test('owned cleanup: delete-' + behavior + '-throw reports retained bytes and retry status from fresh reads', async t => {
  const env = environment(); t.after(() => env.api.dispose()); const imported = await importTrack(env), remove = env.storage.removeItem
  env.storage.removeItem = key => { if (key.startsWith(ownedData)) { if (behavior === 'after') remove(key); throw new Error('delete fixture') }; return remove(key) }
  await env.settings.removeMusic(imported.value.id); const usage = env.settings.musicStorage()
  assert.equal(usage.rawBytes, behavior === 'before' ? 16 : 0); assert.equal(usage.cleanupPending, behavior === 'before' ? 1 : 0)
  env.storage.removeItem = remove; await env.settings.write({}); assert.equal(env.settings.musicStorage().cleanupPending, 0); assert.equal(env.settings.musicStorage().rawBytes, 0)
})

for (const phase of ['payload', 'state']) test('owned commit: unreadable ' + phase + ' read-back is unknown and retains the original', async t => {
  let armed = false; const env = environment({ afterSet: key => { if (phase === 'state' ? key === ownedState : key.startsWith(ownedData)) armed = true } }); t.after(() => env.api.dispose())
  const get = env.storage.getItem; env.storage.getItem = key => { if (armed && (phase === 'state' ? key === ownedState : key.startsWith(ownedData))) { armed = false; throw new Error('readback fixture') }; return get(key) }
  const result = await importTrack(env); assert.equal(result.state, 'rejected'); assert.equal(result.error.unknown, true); assert.equal(records(env).length, 1)
  assert.equal(env.settings.read().tracks.length, phase === 'state' ? 1 : 0); assert.equal(env.settings.musicStorage().rawBytes, 16)
})

for (const operation of ['write', 'rename', 'remove']) test('owned ' + operation + ': snapshot failure after verified state commit reports committed partial state without rolling back', async t => {
  let armed = false
  const env = environment({ seed: legacySeed(), afterSet: key => { if (key === ownedState) armed = true } }); t.after(() => env.api.dispose())
  const get = env.storage.getItem; env.storage.getItem = key => { if (armed && key === prefix + 'mode') { armed = false; throw new Error('fixture snapshot read failed') }; return get(key) }
  const pending = operation === 'write' ? env.settings.write({ user: 'Native commit accepted' }) : operation === 'rename' ? env.settings.renameMusic('legacy', 'Renamed') : env.settings.removeMusic('legacy')
  const result = observe(pending); await flush()
  assert.equal(result.state, 'rejected'); assert.equal(result.error.unknown, true); assert.equal(result.error.committed, true)
  const accepted = env.settings.read(); if (operation === 'write') assert.equal(accepted.user, 'Native commit accepted'); else if (operation === 'rename') assert.equal(accepted.tracks[0].name, 'Renamed'); else assert.equal(accepted.tracks.length, 0)
  assert.equal(JSON.parse(env.data.get(ownedState)).revision, 1)
  for (const [key, value] of Object.entries(legacySeed())) assert.equal(env.data.get(key), value)
  released(env)
})

for (const readNumber of [1, 2]) test('owned cleanup retry: post-hide payload read ' + readNumber + ' failure retains counted original and resolves the committed removal', async t => {
  let armed = false, published = false, reads = 0
  const env = environment({ seed: legacySeed(), afterSet: key => { if (armed && key === ownedState) published = true } }); t.after(() => env.api.dispose())
  const imported = await importTrack(env); assert.equal(imported.state, 'resolved')
  const key = ownedData + imported.value.id, original = env.data.get(key), get = env.storage.getItem
  env.storage.getItem = name => { if (published && name === key && ++reads === readNumber) throw new Error('cleanup read fixture'); return get(name) }
  armed = true
  const result = observe(env.settings.removeMusic(imported.value.id)); await flush()
  assert.equal(result.state, 'resolved', 'a cleanup read failure must not report a verified hidden-state commit as an uncommitted failure')
  assert.deepEqual(Array.from(result.value.tracks, track => track.id), ['legacy'])
  assert.equal(env.data.get(key), original); assert.equal(env.settings.musicStorage().rawBytes, 17); assert.equal(env.settings.musicStorage().cleanupPending, 1)
  env.storage.getItem = get; await env.settings.write({})
  assert.equal(env.data.has(key), false); assert.equal(env.settings.musicStorage().rawBytes, 1); assert.equal(env.settings.musicStorage().cleanupPending, 0)
  for (const [name, value] of Object.entries(legacySeed())) assert.equal(env.data.get(name), value)
  released(env)
})

test('owned cleanup retry: a large replacement collects a previously undeletable original before rejecting raw admission', async t => {
  const env = environment({ seed: legacySeed() }); t.after(() => env.api.dispose())
  const original = new Uint8Array(1887233); original.set(bytes)
  const start = async () => {
    const input = Object.assign(new Blob([original], { type: 'audio/wav' }), { name: 'Retry-large.wav' })
    const result = observe(env.settings.importMusic(input)); await flush()
    assert.equal(result.state, 'pending', 'import must retry eligible cleanup under the common lock before declaring the recoverable raw budget full')
    const reader = env.readers.filter(item => item.readyState === 1).at(-1); assert.ok(reader); reader.finish(original.buffer); await flush()
    const audio = decoder(env); assert.ok(audio); audio.duration = 1; audio.emit('loadedmetadata'); await flush()
    assert.equal(result.state, 'resolved'); return result.value
  }
  const imported = await start(), remove = env.storage.removeItem; let blocked = true
  env.storage.removeItem = key => { if (blocked && key.startsWith(ownedData)) throw new Error('delete fixture'); return remove(key) }
  await env.settings.removeMusic(imported.id)
  assert.equal(env.settings.musicStorage().cleanupPending, 1); assert.equal(env.settings.musicStorage().rawBytes, original.length + 1)
  blocked = false; const replacement = await start()
  assert.notEqual(replacement.id, imported.id); assert.equal(env.data.has(ownedData + imported.id), false)
  assert.equal(records(env).length, 1); assert.equal(env.settings.musicStorage().rawBytes, original.length + 1); assert.equal(env.settings.musicStorage().cleanupPending, 0)
  for (const [name, value] of Object.entries(legacySeed())) assert.equal(env.data.get(name), value)
  released(env)
})

for (const interruption of ['abort', 'timeout', 'dispose']) test('owned cleanup preflight: queued capacity recovery respects ' + interruption + ' before reading or deleting', async t => {
  const env = environment(); let release
  t.after(() => { release?.(); env.api.dispose() })
  const imported = await importTrack(env), key = ownedData + imported.value.id, remove = env.storage.removeItem
  env.storage.removeItem = name => { if (name === key) throw new Error('delete fixture'); return remove(name) }
  await env.settings.removeMusic(imported.value.id); env.storage.removeItem = remove
  env.data.set(prefix + 'bgm:data:unindexed', Buffer.alloc(3774464 - bytes.length).toString('base64'))
  assert.equal(env.settings.musicStorage().rawBytes, 3774464); assert.equal(env.settings.musicStorage().cleanupPending, 1)
  const held = env.locks.request('nexus-550c-music-v1:' + prefix + 'bgm:index', {}, () => new Promise(resolve => { release = resolve }))
  await flush(); assert.equal(typeof release, 'function')
  const before = Object.fromEntries(env.data), cancel = cancellation()
  const result = observe(env.settings.importMusic(file(), { signal: cancel.signal })); await flush()
  assert.equal(result.state, 'pending', 'recoverable capacity must queue for the common lock rather than reject before GC')
  assert.equal(env.readers.filter(reader => reader.readyState === 1).length, 0, 'recovery waits for the lock before allocating a reader')
  if (interruption === 'abort') cancel.abort()
  else if (interruption === 'dispose') env.api.dispose()
  else await env.advance(8000)
  await flush(); assert.equal(result.state, 'rejected')
  if (interruption === 'timeout') assert.match(result.error.message, /8 秒|8秒|timeout/i)
  else aborted(result)
  release(); await held; await flush()
  assert.deepEqual(Object.fromEntries(env.data), before, 'an interrupted queued GC cannot remove any retained original after release')
  released(env, cancel)
})

