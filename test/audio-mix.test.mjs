import test from 'node:test'
import assert from 'node:assert/strict'

// Catch removal or wrong wiring of any gain, accidental default attenuation,
// mute preference mutation, unbounded gains, and inherited configuration.
let resolveAudioMix
try { ({ resolveAudioMix } = await import('../src/shared/audio-mix.js')) }
catch (error) { if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error }

test('audio gain mixing preserves legacy levels and applies one bounded master/type multiplier', async (t) => {
  assert.equal(typeof resolveAudioMix, 'function', 'the shared audio gain seam must exist')
  await t.test('absent preferences preserve every original source level', () => {
    assert.deepEqual(resolveAudioMix(), { video: 1, suite: 1, music: 1, voice: 1, effects: 1 })
    assert.deepEqual(resolveAudioMix({}), { video: 1, suite: 1, music: 1, voice: 1, effects: 1 })
  })
  await t.test('one master gain multiplies every distinct source without cross-group bleed', () => {
    assert.deepEqual(resolveAudioMix({ masterVolume: 0.5, videoVolume: 0.8, suiteVolume: 0.6, musicVolume: 0.4, voiceVolume: 0.2, effectsVolume: 0.1 }),
      { video: 0.4, suite: 0.3, music: 0.2, voice: 0.1, effects: 0.05 })
  })
  await t.test('mute affects output without overwriting remembered ratios', () => {
    const original = Object.freeze({ masterVolume: 0.8, musicVolume: 0.5, muted: true })
    assert.deepEqual(resolveAudioMix(original), { video: 0, suite: 0, music: 0, voice: 0, effects: 0 })
    assert.deepEqual(original, { masterVolume: 0.8, musicVolume: 0.5, muted: true })
    assert.deepEqual(resolveAudioMix({ ...original, muted: false }), { video: 0.8, suite: 0.8, music: 0.4, voice: 0.8, effects: 0.8 })
  })
  await t.test('defensive playback mixing clamps numeric levels and ignores nonnumeric values', () => {
    assert.deepEqual(resolveAudioMix({ masterVolume: 0.4, videoVolume: Infinity, suiteVolume: -0.2, musicVolume: 2, voiceVolume: '0.5', effectsVolume: NaN }),
      { video: 0.4, suite: 0, music: 0.4, voice: 0.4, effects: 0.4 })
    assert.deepEqual(resolveAudioMix({ masterVolume: 0 }), { video: 0, suite: 0, music: 0, voice: 0, effects: 0 })
  })
  await t.test('untrusted object shapes and inherited fields never silently change playback gain', () => {
    for (const value of [null, false, [], '0.2', Object.create({ masterVolume: 0, muted: true })]) {
      assert.deepEqual(resolveAudioMix(value), { video: 1, suite: 1, music: 1, voice: 1, effects: 1 })
    }
    assert.deepEqual(resolveAudioMix({ muted: 'true' }), { video: 1, suite: 1, music: 1, voice: 1, effects: 1 })
  })
})
