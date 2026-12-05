import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize, toRuntimePlan, validateConfig } from '../src/host/config.js'
import { CONFIG_FIELDS, DEFAULTS } from '../src/shared/config-schema.js'
import { createIsolatedHost } from '../scripts/verify-host-550c.mjs'

const unity = { masterVolume: 1, muted: false, videoVolume: 1, suiteVolume: 1, musicVolume: 1, voiceVolume: 1, effectsVolume: 1 }
const audio = { ...unity, masterVolume: 0.5, videoVolume: 0.5, suiteVolume: 0.4, musicVolume: 0.3, voiceVolume: 0.2, effectsVolume: 0.1 }

test('legacy config gains additive unity defaults without changing any original level', () => {
  const source = { boot: { volume: 0.3 }, saver: { volume: 0.7 }, legacy: { keep: true } }
  const saved = normalize(source)
  assert.deepEqual(saved.audio, unity)
  assert.equal(saved.boot.volume, 0.3); assert.equal(saved.saver.volume, 0.7)
  assert.deepEqual(source, { boot: { volume: 0.3 }, saver: { volume: 0.7 }, legacy: { keep: true } })
  assert.deepEqual(normalize(saved), saved)
  assert.deepEqual(DEFAULTS.audio, unity)
})

test('single audio schema validates bounded ratios and object shape with exact field paths', () => {
  assert.deepEqual(validateConfig({ audio }), [])
  assert.equal(CONFIG_FIELDS['audio.musicVolume']?.default, 1)
  assert.equal(CONFIG_FIELDS['audio.musicVolume']?.unit, 'ratio')
  assert.equal(CONFIG_FIELDS['audio.muted']?.type, 'boolean')
  for (const value of [null, [], 1, 'x']) assert.ok(validateConfig({ audio: value }).some(i => i.path === 'audio'))
  for (const value of [-0.1, 1.1, NaN, Infinity, '0.5']) assert.ok(validateConfig({ audio: { musicVolume: value } }).some(i => i.path === 'audio.musicVolume'))
  assert.ok(validateConfig({ audio: { muted: 1 } }).some(i => i.path === 'audio.muted'))
})

test('saved audio preferences normalize idempotently and mute never erases remembered source ratios', () => {
  const saved = normalize({ audio })
  assert.deepEqual(saved.audio, audio)
  assert.deepEqual(normalize(saved), saved)
  const muted = normalize({ ...saved, audio: { ...saved.audio, muted: true } })
  assert.equal(muted.audio.musicVolume, 0.3); assert.equal(muted.audio.masterVolume, 0.5)
  assert.deepEqual(normalize({ ...muted, audio: { ...muted.audio, muted: false } }).audio, audio)
})

test('runtime plan multiplies legacy video levels exactly once and carries distinct source gains without changing config', () => {
  const config = normalize({ audio, boot: { volume: 0.6 }, saver: { volume: 0.4 } })
  const before = JSON.stringify(config)
  const plan = toRuntimePlan(config)
  assert.equal(plan.boot.volume, 0.15); assert.equal(plan.saver.volume, 0.1)
  assert.deepEqual(plan.audioMix, { video: 0.25, suite: 0.2, music: 0.15, voice: 0.1, effects: 0.05 })
  const muted = toRuntimePlan({ ...config, audio: { ...config.audio, muted: true } })
  assert.equal(muted.boot.volume, 0); assert.equal(muted.saver.volume, 0)
  assert.deepEqual(muted.audioMix, { video: 0, suite: 0, music: 0, voice: 0, effects: 0 })
  assert.equal(JSON.stringify(config), before)
})

test('actual Host draft preview carries mixer gains into the 550C act without saving audio or changing digest', { timeout: 90000 }, async t => {
  const host = await createIsolatedHost(); t.after(() => host.close())
  const before = await host.json('/dsh-boot-nexus/config')
  const response = await host.request('/dsh-boot-nexus/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config: { ...before.config, audio }, engine: '550c' }) })
  assert.equal(response.status, 200); const result = await response.json()
  assert.deepEqual(result.plan.engine550c.audioMix, { video: 0.25, suite: 0.2, music: 0.15, voice: 0.1, effects: 0.05 })
  assert.deepEqual(result.plan.acts[0].engine.audioMix, result.plan.engine550c.audioMix)
  assert.deepEqual((await host.json('/dsh-boot-nexus/config')).config, before.config)
  assert.equal((await host.json('/dsh-boot-nexus/config')).digest, before.digest)
})

test('audio known preferences stay canonical while future siblings merge and survive normalization', () => {
  const source = { audio: { masterVolume: 0.4, futureBus: { gain: 0.2 } }, extensions: { audio: { retained: 11 }, unrelated: { keep: true } } }
  const snapshot = JSON.stringify(source), config = normalize(source)
  assert.equal(config.audio.masterVolume, 0.4)
  assert.deepEqual(config.extensions.audio, { retained: 11, futureBus: { gain: 0.2 } })
  assert.deepEqual(config.extensions.unrelated, { keep: true })
  assert.deepEqual(normalize(normalize(config)), config)
  assert.equal(JSON.stringify(source), snapshot)
})

test('tolerant legacy audio reads clamp ratios but never bake mute into stored preferences', () => {
  const config = normalize({ audio: { masterVolume: 8, muted: true, videoVolume: -1, musicVolume: 'bad', voiceVolume: 0.25 } })
  assert.equal(config.audio.masterVolume, 1)
  assert.equal(config.audio.videoVolume, 0)
  assert.equal(config.audio.musicVolume, 1)
  assert.equal(config.audio.voiceVolume, 0.25)
  assert.equal(config.audio.muted, true)
  assert.equal(toRuntimePlan(config).audioMix.voice, 0)
  assert.deepEqual(normalize({ audio: null }).audio, unity)
})

