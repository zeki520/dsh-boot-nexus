import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createFakeDom, loadRuntime } from './helpers/fake-dom.mjs'
import { create550cFactory, transform550cSource, transform550cUeg, PARTS } from '../scripts/build-550c.mjs'

// Isolated native-consumer tests; these assert actual emitted volume values, not audible/native-GUI acceptance.
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const sources = Object.fromEntries(PARTS.map(path => [path, read('assets/550c-upstream/' + path)]))
const factory = () => create550cFactory({ sources, adapter: read('src/client/550c-adapter.js') }).code
function musicEnvironment(graph) {
  const prefix = 'dsh-550c-boot:'
  const data = new Map([[prefix + 'bgm:index', JSON.stringify([{ id: 'keep', name: 'Keep', mime: 'audio/wav', bytes: 3 }])],
    [prefix + 'bgm:data:keep', 'YWJj'], [prefix + 'bgm:volume', '0.6']])
  const writes = [], nodes = [], contexts = []
  const storage = { getItem: key => data.get(key) ?? null, setItem(key, value) { writes.push(key); data.set(key, String(value)) }, removeItem(key) { writes.push(key); data.delete(key) } }
  const node = tag => {
    const listeners = new Map()
    const item = { tagName: tag.toUpperCase(), style: {}, dataset: {}, children: [], volume: 1,
      addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name),
      appendChild(child) { this.children.push(child) }, remove() {}, removeAttribute() {}, load() {}, pause() {}, play: () => Promise.resolve(), canPlayType: () => 'probably' }
    nodes.push(item); return item
  }
  const document = { documentElement: { dataset: {} }, createElement: node, getElementById: () => null, head: node('head'), body: node('body') }
  const window = { document, location: { origin: 'http://local.test' }, setTimeout, clearTimeout, setInterval, clearInterval,
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, atob: value => Buffer.from(value, 'base64').toString('binary') }
  if (graph) window.AudioContext = class {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; contexts.push(this) }
    createMediaElementSource() { return { connect() {}, disconnect() {} } }
    createGain() { return this.gainNode = { gain: { value: 1 }, connect() {}, disconnect() {} } }
    close() { this.state = 'closed'; return Promise.resolve() }
  }
  const context = { window, document, URL, URLSearchParams, Blob, Uint8Array, CustomEvent: class {}, console: { error() {} }, setTimeout, clearTimeout, setInterval, clearInterval }
  runInNewContext(factory(), context)
  const api = window.__DBN_550C_FACTORY__({ createElement() {}, useState() {} }, { mode: 'settings', storage, base: '/nexus/550c' })
  return { api, nodes, contexts, data, writes, prefix }
}
for (const graph of [false, true]) test('native BGM preview multiplies original preference exactly once with ' + (graph ? 'WebAudio' : 'element fallback'), () => {
  const h = musicEnvironment(graph)
  try {
    h.api.settings.previewMusic('keep', { music: 0.25 })
    const audio = h.nodes.findLast(node => node.tagName === 'AUDIO')
    assert.ok(audio?.src?.startsWith('blob:'), 'the real native track loader created its audio')
    if (graph) { assert.equal(audio.volume, 1); assert.equal(h.contexts.at(-1).gainNode.gain.value, 0.15) }
    else assert.equal(audio.volume, 0.15)
    h.api.settings.previewMusic('keep', { music: 0 })
    const muted = h.nodes.findLast(node => node.tagName === 'AUDIO')
    assert.equal(graph ? h.contexts.at(-1).gainNode.gain.value : muted.volume, 0)
    h.api.settings.previewMusic('keep', { music: 1 })
    const restored = h.nodes.findLast(node => node.tagName === 'AUDIO')
    assert.equal(graph ? h.contexts.at(-1).gainNode.gain.value : restored.volume, 0.6)
    assert.equal(h.data.get(h.prefix + 'bgm:volume'), '0.6'); assert.deepEqual(h.writes, [])
  } finally { h.api.dispose() }
  assert.ok(h.contexts.every(context => context.state === 'closed'))
})

function gateFunction(name, end) {
  const code = transform550cSource('src/login-gate.js', sources['src/login-gate.js']).code
  const from = code.indexOf('  function ' + name + '('), to = code.indexOf(end, from)
  assert.ok(from >= 0 && to > from)
  return code.slice(from, to)
}
test('native gate beep scales its original envelope and zero gain creates no oscillator/context', () => {
  const source = gateFunction('blip', '\n  /**')
  for (const ratio of [1, 0.2, 0]) {
    let contexts = 0; const gains = [], ramps = []
    const window = { AudioContext: class {
      constructor() { contexts++; this.currentTime = 10; this.destination = {} }
      createOscillator() { return { frequency: {}, connect() { return { connect() {} } }, start() {}, stop() {} } }
      createGain() { const gain = { exponentialRampToValueAtTime(value, at) { ramps.push([value, at]) } }; gains.push(gain); return { gain } }
    } }
    runInNewContext('let audio = null; const theme = {id:"ueg"};\n' + source + '\nblip(620,90)', { window, dbnAudioGain: () => ratio })
    assert.equal(contexts, ratio === 0 ? 0 : 1)
    if (ratio) { assert.equal(gains[0].value, 0.05 * ratio); assert.deepEqual(ramps[0], [0.0001 * ratio, 10.09]) }
  }
})
test('native speech gain preserves sequencing and muted speech emits no utterance', () => {
  const source = gateFunction('speak', '\n  function present(')
  for (const ratio of [1, 0.25, 0]) {
    const spoken = [], timers = []; let done = 0
    const window = { SpeechSynthesisUtterance: class { constructor(text) { this.text = text; this.volume = 1 } },
      speechSynthesis: { speak: utterance => spoken.push(utterance) }, setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length } }
    runInNewContext('let timer, disposed = false; const speedId = "normal"; const stepMs = () => 250;\n' + source + '\nspeak("hello", onDone)', { window, dbnAudioGain: () => ratio, onDone() { done++ } })
    assert.equal(spoken.length, ratio === 0 ? 0 : 1)
    if (ratio) { assert.equal(spoken[0].volume, ratio); spoken[0].onend(); timers[0].fn(); assert.equal(done, 1) }
    else { assert.equal(timers[0].ms, 250); timers[0].fn(); assert.equal(done, 1) }
  }
})
test('derived UEG WAV consumer applies voice gain and mute before playing with no parent preference writes', () => {
  const { html } = transform550cUeg(read('assets/550c-upstream/preview/ueg.html'))
  const from = html.indexOf('  function playLine('), to = html.indexOf('  function unlock(', from)
  assert.ok(from >= 0 && to > from)
  for (const ratio of [1, 0.2, 0]) {
    const sounds = []
    const context = { window: { parent: { __DBN_550C_AUDIO_MIX__: { voice: ratio } } }, performance,
      Audio: class { constructor(src) { this.src = src; this.volume = 1; sounds.push(this) } play() { this.played = true; return Promise.resolve() } } }
    runInNewContext('const AUDIO_ON = true, VOICE_DIR = "/voice/", VOICE_VARIANT = "female"; let activeAudio = null, pendingLine = 0, pendingUntil = 0;\n' + html.slice(from, to) + '\nplayLine(1)', context)
    assert.equal(sounds.length, ratio === 0 ? 0 : 1)
    if (ratio) { assert.equal(sounds[0].volume, ratio); assert.equal(sounds[0].played, true) }
  }
})

test('actual 550C renderer sends its resolved playback gain only to its owned origin', () => {
  const env = createFakeDom(); env.win.location.origin = 'http://local.test'
  const internals = loadRuntime(env, { source: true }); const sent = []
  const mix = { video: 0.1, suite: 0.2, music: 0.3, voice: 0.4, effects: 0.5 }
  const renderer = internals.dbnCreate550cRenderer({ doc: env.doc, win: env.win, clock: { after() { return () => {} } },
    engine: { url: '/nexus/550c/token/frame', nonce: 'nonce', audioMix: mix }, ephemeral: true,
    engineSettings: { mode: 'off' }, onDone() {}, onError(error) { throw error } })
  renderer.el.contentWindow = { postMessage: (data, origin) => sent.push({ data, origin }) }
  renderer.start(); renderer.el.dispatch('load')
  assert.equal(sent.length, 1); assert.equal(sent[0].origin, 'http://local.test')
  assert.ok(sent[0].data.detail.audioMix, 'renderer must carry the actual resolved gain into init')
  assert.deepEqual(JSON.parse(JSON.stringify(sent[0].data.detail.audioMix)), mix)
  renderer.dispose(); renderer.el.dispatch('load'); assert.equal(sent.length, 1, 'no late init after disposal')
  assert.equal(renderer.el.src, 'about:blank', 'the existing renderer destroys its owned realm rather than posting dispose')
})
