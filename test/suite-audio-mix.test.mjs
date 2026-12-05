import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { buildSuitePlan } from '../src/host/suite.js'
import { buildSuiteShell } from '../src/host/suite-shell.js'

let rewriteSuiteAudio
try { ({ rewriteSuiteAudio } = await import('../src/host/suite-audio.js')) }
catch (error) { if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error }
const original = readFileSync(new URL('../assets/suite/lib/splash.js', import.meta.url), 'utf8')
const derived = () => rewriteSuiteAudio ? rewriteSuiteAudio(original) : original
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, String(actual) + ' != ' + expected)
const mix = { video: 0.25, suite: 0.2, music: 0.15, voice: 0.1, effects: 0.05 }
function between(source, from, to) { const i = source.indexOf(from), j = source.indexOf(to, i + from.length); assert.ok(i >= 0 && j > i, from + ' source span exists'); return source.slice(i, j) }
function prefix(source) { return source.includes('function dbnSuiteGain(') ? between(source, '  function dbnSuiteGain(', '  var audio =') : '' }
function context(gains = mix) {
  const nodes = [], timers = [], spoken = []
  class Param {
    constructor() { this.value = 0; this.calls = [] }
    setValueAtTime(value, t) { this.value = value; this.calls.push(['set', value, t]) }
    linearRampToValueAtTime(value, t) { this.value = value; this.calls.push(['linear', value, t]) }
    exponentialRampToValueAtTime(value, t) { if (!(value > 0)) throw new Error('exponential gain must be positive'); this.value = value; this.calls.push(['exp', value, t]) }
    setTargetAtTime(value, t, tc) { this.value = value; this.calls.push(['target', value, t, tc]) }
    cancelScheduledValues() {}
  }
  class AC {
    constructor() { this.currentTime = 0; this.sampleRate = 10; this.state = 'running'; this.destination = {}; }
    createGain() { const n = { kind: 'gain', gain: new Param(), connect() {}, disconnect() {} }; nodes.push(n); return n }
    createOscillator() { const n = { kind: 'osc', frequency: new Param(), connect() {}, disconnect() {}, start() {}, stop() {} }; nodes.push(n); return n }
    createBufferSource() { const n = { kind: 'buffer', connect() {}, disconnect() {}, start() { queueMicrotask(() => this.onended?.()) }, stop() {} }; nodes.push(n); return n }
    createBiquadFilter() { return { frequency: new Param(), Q: new Param(), gain: new Param(), connect() {} } }
    createBuffer(_channels, length) { return { getChannelData: () => new Float32Array(length), duration: 2 } }
    decodeAudioData() { return Promise.resolve({ duration: 2 }) }
  }
  const C = { sound: true, soundVolume: 0.5, voiceVolume: 0.9, voiceRate: 1, voicePitch: 1, sfx: 'audio', bedNoise: true,
    bgmEnabled: true, bgmFile: 'first.wav', bgmFile2: 'second.wav', bgmVolume: 0.5, bgmCrossfade: 1200, bgm2Loop: true }
  const window = { __DBN_SUITE_AUDIO_MIX__: gains, AudioContext: AC, SpeechSynthesisUtterance: function(text) { this.text = text }, speechSynthesis: { speak: u => spoken.push(u) } }
  return { C, window, nodes, timers, spoken, picked: { en: null, zh: null }, setMeter() {}, cfg: () => C,
    clamp01: (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0)), assetUrl: n => '/asset/' + n,
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }), setTimeout: (f, delay) => { timers.push({ f, delay }); return timers.length }, diagRun() {} }
}
function audio(source, env) { return runInNewContext(prefix(source) + between(source, '  var audio = (function () {', '  var voice = (function () {') + '\naudio', env) }

test('Suite audio adapter is a strict, fail-closed derived-source transformation', () => {
  assert.equal(typeof rewriteSuiteAudio, 'function', 'Suite audio derivative seam must exist')
  assert.throws(() => rewriteSuiteAudio('unsupported source'), /suite audio source mismatch/)
  assert.equal(readFileSync(new URL('../assets/suite/lib/splash.js', import.meta.url), 'utf8'), original)
})

test('original Suite synth and decoded effects apply one group gain and zero mix creates no synth graph', async () => {
  const source = derived(), env = context(), api = audio(source, env)
  api.hover()
  close(env.nodes.find(n => n.kind === 'gain').gain.calls.find(c => c[0] === 'exp')[1], 0.018 * 0.05)
  await api.ensureAsset('sfx-ticks-run'); api.tickRun()
  close(env.nodes.filter(n => n.kind === 'gain').at(-1).gain.value, 0.5 * 0.05)
  const silent = context({ ...mix, effects: 0 }), silentApi = audio(source, silent)
  silentApi.hover(); silentApi.sweep()
  assert.equal(silent.nodes.length, 0, 'zero effects never reaches an exponential envelope')
})

test('Suite decoded voice and bed preserve original timing while applying their own final gains', async () => {
  const env = context(), api = audio(derived(), env)
  await api.ensureAsset('line-1'); const duration = await api.playAssetAndWait('line-1', undefined, 'none')
  assert.equal(duration, 2000)
  close(env.nodes.filter(n => n.kind === 'gain').at(-1).gain.value, 0.1)
  api.bedStart()
  close(env.nodes.filter(n => n.kind === 'gain').at(-1).gain.calls.find(c => c[0] === 'linear')[1], 0.05)
  api.bedStop()
  assert.ok(env.timers.some(t => t.delay === 2200), 'original bed fade-out duration remains')
})

test('both Suite speech constructors multiply original voice level rather than changing remembered preferences', () => {
  const source = derived(), env = context(), before = JSON.stringify(env.C)
  const utter = between(source, '    function utter(text, lang) {', '    /** 一句话')
  const build = between(source, '    function buildUtter(text, lang) {', '    return {\n      supported:')
  const api = runInNewContext(prefix(source) + utter + build + '\n({utter,buildUtter})', env)
  assert.equal(api.utter('test', 'en'), true); close(env.spoken[0].volume, 0.09)
  close(api.buildUtter('test2', 'en').volume, 0.09)
  assert.equal(JSON.stringify(env.C), before)
})

test('Suite BGM uses one music gain through fade-in, duck, crossfade and stop', async () => {
  const source = derived(), env = context(), api = audio(source, env); env.audio = api
  const bgm = runInNewContext(prefix(source) + between(source, '  var bgm = (function () {', '  /* v2.15.0：iframe 启动模板') + '\nbgm', env)
  bgm.start(); await new Promise(resolve => setImmediate(resolve))
  const first = env.nodes.filter(n => n.kind === 'gain').at(-1)
  close(first.gain.calls.find(c => c[0] === 'linear')[1], 0.075)
  bgm.duck(true); close(first.gain.calls.at(-1)[1], 0.075 * 0.35)
  bgm.duck(false); close(first.gain.calls.at(-1)[1], 0.075)
  bgm.toSecond(); await new Promise(resolve => setImmediate(resolve))
  const second = env.nodes.filter(n => n.kind === 'gain').at(-1)
  close(second.gain.calls.find(c => c[0] === 'linear')[1], 0.075)
  assert.ok(env.timers.some(t => t.delay === 1280), 'crossfade stop retains the original 1200 + 80 ms')
  bgm.stop(); close(second.gain.calls.at(-1)[1], 0)
})

test('Suite video and timeline audio apply video/voice/effects gain exactly once before legacy fades and FX', () => {
  const source = derived(), env = context(); env.C.act1VideoSound = true; env.TIMELINE_ACT = 1; env.vnode = {}
  runInNewContext(prefix(source) + between(source, '        var vSoundOn =', '        vnode.autoplay ='), env)
  assert.equal(env.vnode.muted, false); close(env.vnode.volume, 0.25)
  const cueSource = between(source, '        var vol = cue.vol === undefined', '        if (vol <= 0.001) return')
  for (const [bus, expected] of [['voice', 0.045], ['sfx', 0.0225], ['music', 0.0675]]) {
    env.cue = { vol: 0.9, bus }; env.TEMPLATE = { audioBuses: { [bus]: { vol: 0.5 } } }
    close(runInNewContext(prefix(source) + '(function () {\n' + cueSource + '\nreturn vol\n})()', env), expected)
  }
})

test('Suite plan and frame carry fresh playback-only scoped gains without rewriting original Suite volumes', () => {
  const suiteRoot = fileURLToPath(new URL('../assets/suite/', import.meta.url)), home = fileURLToPath(new URL('../test/fixtures/nonexistent-home/', import.meta.url))
  const config = { audio: { masterVolume: 0.5, suiteVolume: 0.4, videoVolume: 0.5, musicVolume: 0.3, voiceVolume: 0.2, effectsVolume: 0.1 }, extensions: { suite: { soundVolume: 0.6, voiceVolume: 0.8, bgmVolume: 0.7 } } }
  const before = JSON.stringify(config)
  const plan = buildSuitePlan({ home, suiteRoot, routeBase: '/nexus', token: 'token', nonce: 'nonce', act1: 'archive-warm', act2: 'none', config })
  assert.equal(plan.ok, true)
  const expected = { video: 0.1, suite: 0.2, music: 0.06, voice: 0.04, effects: 0.02 }
  assert.deepEqual(Object.keys(plan.audioMix).sort(), Object.keys(expected).sort())
  for (const [kind, value] of Object.entries(expected)) close(plan.audioMix[kind], value)
  assert.deepEqual([plan.config.soundVolume, plan.config.voiceVolume, plan.config.bgmVolume], [0.6, 0.8, 0.7])
  const html = buildSuiteShell({ ...plan }), window = { addEventListener() {} }
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], { window, document: { readyState: 'loading', addEventListener() {} } })
  assert.deepEqual(JSON.parse(JSON.stringify(window.__DBN_SUITE_AUDIO_MIX__)), plan.audioMix)
  const muted = buildSuitePlan({ home, suiteRoot, routeBase: '/nexus', token: 'token', nonce: 'nonce', act1: 'archive-warm', act2: 'none', config: { ...config, audio: { ...config.audio, muted: true } } })
  assert.deepEqual(muted.audioMix, { video: 0, suite: 0, music: 0, voice: 0, effects: 0 })
  assert.equal(JSON.stringify(config), before)
})

// Execute the served source's whole cue path, not only its volume-expression span.
function wholeCue(mode, fadeIn = 0) {
  const source = derived(), events = [], gains = [], timers = [], sounds = []
  class Sound {
    constructor() { this.readyState = 1; this.volume = 1; sounds.push(this) }
    play() { events.push({ type: 'play', volume: this.volume }); return Promise.resolve() }
    pause() {}
  }
  const window = { __DBN_SUITE_AUDIO_MIX__: mix }
  if (mode === 'throwing') window.AudioContext = class { constructor() { events.push({ type: 'fault' }); throw new Error('injected AudioContext construction failure') } }
  if (mode === 'graph') window.AudioContext = class {
    constructor() { this.state = 'running'; this.destination = {} }
    createMediaElementSource() { return { connect() {} } }
    createGain() { const n = { gain: { value: 0 }, connect() {} }; gains.push(n); return n }
  }
  let now = 0
  const env = { window, Audio: Sound, FX_PRESETS: { radio: {} }, TEMPLATE: { audioBuses: { voice: { vol: 0.5 } } },
    activeAudio: [], assetUrl: n => '/local/' + n, performance: { now: () => now },
    setTimeout(fn, delay) { timers.push({ fn, delay }); return timers.length },
    setInterval(fn, delay) { timers.push({ fn, delay }); return timers.length }, clearInterval() {} }
  const playCue = runInNewContext(prefix(source) + between(source, '    function buildFxChain(', '    return new Promise(function (resolve) {') + '\nplayCue', env)
  playCue({ slot: 'fixture.wav', vol: 0.8, fx: mode === 'plain' ? 'none' : 'radio', bus: 'voice', t: 0, fadeIn }, 0)
  return { events, gains, timers, sounds, tick(ms) { now = ms; for (const t of timers.slice()) if (t.delay === 30) t.fn() } }
}
for (const mode of ['unavailable', 'throwing']) {
  test('Suite whole FX fallback preserves resolved element output when WebAudio is ' + mode, () => {
    const h = wholeCue(mode), play = h.events.find(e => e.type === 'play')
    assert.ok(play, 'the actual cue must reach its media output')
    if (mode === 'throwing') assert.equal(h.events.filter(e => e.type === 'fault').length, 1)
    close(play.volume, 0.04)
  })
  test('Suite whole FX fallback starts silently and retains fade-in when WebAudio is ' + mode, () => {
    const h = wholeCue(mode, 200), play = h.events.find(e => e.type === 'play')
    assert.ok(play)
    if (mode === 'throwing') assert.equal(h.events.filter(e => e.type === 'fault').length, 1)
    assert.equal(play.volume, 0)
    h.tick(100); close(h.sounds[0].volume, 0.02)
  })
}
test('Suite whole FX graph applies the group gain once and honors fade-in at its graph sink', () => {
  const h = wholeCue('graph')
  close(h.events.find(e => e.type === 'play').volume * h.gains[0].gain.value, 0.04)
  const faded = wholeCue('graph', 200)
  assert.equal(faded.events.find(e => e.type === 'play').volume * faded.gains[0].gain.value, 0)
  faded.tick(100); close(faded.gains[0].gain.value, 0.02)
  const plain = wholeCue('plain')
  close(plain.events.find(e => e.type === 'play').volume, 0.04)
})

