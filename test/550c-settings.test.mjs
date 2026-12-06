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
function environment(seed = {}, fail) {
  const data = new Map(Object.entries(seed)); const writes = []; const nodes = []
  const storage = { get length() { return data.size }, key: index => [...data.keys()][index] ?? null, getItem: key => data.get(key) ?? null,
    setItem(key, value) { if (fail?.(key, value)) throw new Error('quota fixture'); data.set(key, String(value)); writes.push([key, String(value)]) },
    removeItem(key) { data.delete(key); writes.push([key, null]) } }
  const node = tag => { const listeners = {}; const item = { tagName: tag.toUpperCase(), children: [], style: {}, dataset: {},
    addEventListener(type, fn) { listeners[type] = fn }, removeEventListener(type) { delete listeners[type] },
    emit(type) { listeners[type]?.() }, appendChild(child) { this.children.push(child); child.parent = this },
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this) },
    canPlayType: () => 'probably', pause() {}, load() {}, removeAttribute() {},
  }; nodes.push(item); return item }
  const document = { documentElement: { dataset: {} }, createElement: node, getElementById: () => null }
  document.head = node('head'); document.body = node('body')
  const queues = new Map()
  const locks = { request(name, options, work) { const previous = queues.get(name) || Promise.resolve(); const next = previous.catch(() => {}).then(() => { if (options.signal?.aborted) throw Object.assign(new Error('lock aborted'), { name: 'AbortError' }); return work({ name }) }); queues.set(name, next.catch(() => {})); return next } }
  const window = { document, navigator: { locks }, location: { origin: 'http://local.test' }, setTimeout, clearTimeout, setInterval, clearInterval,
    addEventListener() {}, removeEventListener() {}, btoa: text => Buffer.from(text, 'binary').toString('base64'), atob: text => Buffer.from(text, 'base64').toString('binary') }
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('wrong storage realm') } })
  const context = { window, document, console: { error() {} }, URL, URLSearchParams, Blob, Uint8Array, setTimeout, clearTimeout, setInterval, clearInterval }
  const { code } = create550cFactory({ sources, adapter: read('src/client/550c-adapter.js') })
  runInNewContext(code, context)
  const React = { createElement() {}, useState() {} }
  const api = window.__DBN_550C_FACTORY__(React, { mode: 'settings', base: '/nexus/550c', storage })
  assert.equal(typeof api.settings?.read, 'function', 'factory exposes the editor bridge')
  return { api, settings: api.settings, data, writes, window, context, nodes }
}
const plain = value => JSON.parse(JSON.stringify(value))

test('defaults are pure original preferences with the existing music library retained', () => {
  const tracks = [{ id: 'keep', name: 'saved song', bytes: 24 }]
  const seed = { [prefix + 'mode']: 'full', [prefix + 'scheme']: 'green', [prefix + 'login-user']: 'saved', [prefix + 'bgm:index']: JSON.stringify(tracks), [prefix + 'bgm:data:keep']: 'YWJj' }
  const env = environment(seed)
  const value = plain(env.settings.defaults())
  assert.equal(value.mode, 'simple'); assert.equal(value.scheme, 'amber'); assert.equal(value.user, '')
  assert.deepEqual(value.bgm, { enabled: false, volume: 0.6, fade: 1500, current: '' })
  assert.deepEqual(value.tracks, tracks)
  assert.deepEqual(Object.fromEntries(env.data), seed); assert.deepEqual(env.writes, [])
  env.api.dispose()
})

test('validate returns the same normalized snapshot as save without mutating any storage', async () => {
  const env = environment({ unrelated: 'keep', [prefix + 'login-user']: 'saved' })
  const input = { mode: 'full', scheme: 'cyan', card: { en: 'DRAFT' }, bgm: { enabled: true, volume: 9, fade: 2.5 } }
  const value = plain(env.settings.validate(input))
  assert.equal(value.user, 'saved'); assert.equal(value.card.en, 'DRAFT'); assert.equal(value.bgm.volume, 1); assert.equal(value.bgm.fade, 2500)
  assert.deepEqual(env.writes, []); assert.equal(env.settings.read().mode, 'simple')
  assert.throws(() => env.settings.validate({ mode: 'full', login: 'ueg' }), /互斥|exclusive/i)
  assert.throws(() => env.settings.validate({ bgm: { current: 'unknown' } }), /track/i)
  assert.deepEqual(env.writes, [])
  assert.deepEqual(plain(await env.settings.write(input)), value)
  env.api.dispose()
})


test('settings bridge reads original defaults without mounting or writing', () => {
  const env = environment(); const value = plain(env.settings.read())
  assert.equal(value.mode, 'simple'); assert.equal(value.scheme, 'amber'); assert.equal(value.login, 'off')
  assert.equal(value.voice, 'off'); assert.equal(value.autoplay, 'on'); assert.equal(value.speed, 'normal')
  assert.deepEqual(value.card, { en: '', post: '', level: 'LEVEL 3 · 生活区通行', issuer: 'UEG 联合政府 · 身份管理局', valid: '本次会话 · 随登出失效', scope: '550C 终端 · 只读查询', bio: '虹膜 · 指纹' })
  assert.deepEqual(value.bgm, { enabled: false, volume: 0.6, fade: 1500, current: '' })
  assert.deepEqual(value.tracks, []); assert.equal(env.writes.length, 0); assert.equal(env.nodes.length, 2)
  env.api.dispose()
})

test('settings write normalizes numeric preferences and preserves unrelated and omitted keys', async () => {
  const env = environment({ unrelated: 'keep', [prefix + 'login-user']: 'old', [prefix + 'splash-ms:full']: '17000' })
  const value = await env.settings.write({ mode: 'full', scheme: 'cyan', card: { en: 'USER' }, bgm: { volume: 9, fade: 2.5, enabled: true } })
  assert.equal(value.bgm.volume, 1); assert.equal(value.bgm.fade, 2500); assert.equal(value.bgm.enabled, true)
  assert.equal(value.user, 'old'); assert.equal(value.card.en, 'USER'); assert.equal(env.data.get('unrelated'), 'keep')
  assert.equal(env.data.get(prefix + 'splash-ms:full'), '17000'); assert.equal(env.settings.read().bgm.enabled, true); assert.equal(env.data.has(prefix + 'bgm:enabled'), false, 'the legacy preference is retained as input, not rewritten')
  await assert.rejects(env.settings.write({ mode: 'broken' }), /mode/i)
  await assert.rejects(env.settings.write({ mode: 'full', login: 'ueg' }), /互斥|exclusive/i)
  env.api.dispose()
})

test('settings write rolls back earlier and attempted keys when any storage write fails', async () => {
  let once = true
  const seed = { unrelated: 'keep', [prefix + 'mode']: 'simple' }
  const env = environment(seed, key => key === prefix + 'scheme' && once && (once = false, true))
  await assert.rejects(env.settings.write({ mode: 'full', scheme: 'green', user: 'new' }), /quota fixture/)
  assert.deepEqual(Object.fromEntries(env.data), seed)
  env.api.dispose()
})

test('music library rename and remove preserve metadata and move current to next track', async () => {
  const tracks = [{ id: 'a', name: 'old', mime: 'audio/wav', bytes: 40, duration: 1, createdAt: 2 }, { id: 'b', name: 'next', extra: true }]
  const env = environment({ [prefix + 'bgm:index']: JSON.stringify(tracks), [prefix + 'bgm:current']: 'a', [prefix + 'bgm:data:a']: 'YWJj' })
  assert.equal((await env.settings.renameMusic('a', ' new ')).tracks[0].name, 'new')
  assert.equal(env.settings.read().tracks[0].duration, 1)
  const after = await env.settings.removeMusic('a'); assert.equal(after.bgm.current, 'b'); assert.equal(after.tracks[0].extra, true)
  assert.equal(env.data.get(prefix + 'bgm:data:a'), 'YWJj', 'remove is a tombstone, not deletion of legacy originals'); assert.equal(after.tracks.some(track => track.id === 'a'), false)
  assert.throws(() => env.settings.previewMusic('missing'), /track|曲目/i)
  env.api.dispose()
})

test('QR generation uses the original encoder and never persists before write', async () => {
  const env = environment()
  runInNewContext(read('assets/550c-upstream/preview/assets/qrcode-gen.js') + '\nwindow.qrcode = qrcode', env.context)
  const result = await env.settings.makeQr('  Nexus 中文 😀  ')
  assert.equal(result.text, 'Nexus 中文 😀'); assert.match(result.payload, /^\d+:[A-Za-z0-9+/=]+$/); assert.equal(env.writes.length, 0)
  await env.settings.write({ qrText: result.text, qrPayload: result.payload })
  assert.equal(env.settings.read().qrPayload, result.payload)
  await assert.rejects(env.settings.makeQr('x'.repeat(401)), /400|太长/)
  env.api.dispose()
})

test('music import retains native type and size validation and reports explicit errors', async () => {
  const env = environment()
  await assert.rejects(env.settings.importMusic({ size: 3686 * 1024 + 1 }), /上限/)
  await assert.rejects(env.settings.importMusic({ size: 1, arrayBuffer: async () => new Uint8Array([0]).buffer }), /格式/)
  assert.equal(env.writes.length, 0); env.api.dispose()
})

test('disposed settings reject mutations and pending imports cannot persist after disposal', async () => {
  const env = environment(); let resume
  const pending = env.settings.importMusic({ size: 1, arrayBuffer: () => new Promise(resolve => { resume = resolve }) })
  env.api.dispose(); resume(new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 65, 86, 69]).buffer)
  await assert.rejects(pending, /disposed/i)
  await assert.rejects(env.settings.write({ user: 'late' }), /disposed/i)
  await assert.rejects(env.settings.removeMusic('a'), /disposed/i)
  await assert.rejects(env.settings.renameMusic('a', 'late'), /disposed/i)
  await assert.rejects(env.settings.makeQr('late'), /disposed/i)
  assert.equal(env.writes.length, 0); assert.equal(env.nodes.length, 2, 'no new asset nodes after disposal')
})

test('native metadata import selects and enables the first track and keeps later selections', async () => {
  const env = environment()
  const bytes = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 65, 86, 69, 1, 2, 3, 4])
  const file = { size: bytes.length, name: 'Track.wav', arrayBuffer: async () => bytes.buffer }
  const pending = env.settings.importMusic(file)
  await new Promise(resolve => setImmediate(resolve))
  const audio = env.nodes.filter(node => node.tagName === 'AUDIO').at(-1)
  assert.ok(audio?.src?.startsWith('blob:'), 'native metadata decoder uses the file bytes')
  audio.duration = 2.75; audio.emit('loadedmetadata')
  const track = await pending
  assert.equal(track.name, 'Track.wav'); assert.equal(track.mime, 'audio/wav'); assert.equal(track.duration, 2.75)
  assert.equal(env.settings.read().bgm.current, track.id); assert.equal(env.settings.read().bgm.enabled, true)
  const imported = JSON.parse(env.data.get(prefix + 'bgm:nexus:v2:data:' + track.id))
  assert.equal(imported.data, Buffer.from(bytes).toString('base64'))
  await env.settings.write({ bgm: { enabled: false } })
  const second = env.settings.importMusic({ ...file, name: 'Second.wav' })
  await new Promise(resolve => setImmediate(resolve))
  const nextAudio = env.nodes.filter(node => node.tagName === 'AUDIO').at(-1)
  nextAudio.duration = 1; nextAudio.emit('loadedmetadata')
  const secondTrack = await second
  assert.notEqual(secondTrack.id, track.id); assert.equal(env.settings.read().bgm.current, track.id)
  assert.equal(env.settings.read().bgm.enabled, false); assert.equal(env.settings.read().tracks.length, 2)
  env.api.dispose()
})
