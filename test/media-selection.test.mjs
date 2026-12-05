import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { CONFIG_FIELDS, DEFAULTS, normalize, toRuntimePlan, validateConfig } from '../src/host/config.js'

const source = readFileSync(new URL('../src/runtime/30-media.js', import.meta.url), 'utf8')
function picker() {
  const math = Object.create(Math); math.random = () => 0
  let storageCalls = 0
  const context = { Math: math, localStorage: { getItem() { storageCalls++; throw new Error('selection must stay memory-only') }, setItem() { storageCalls++; throw new Error('selection must stay memory-only') } } }
  runInNewContext(source, context)
  return { pick: context.dbnPickMedia, unchanged: () => assert.equal(storageCalls, 0) }
}
function plan(avoidRepeat, overrides = {}) {
  const entries = [{ id: 'a', name: 'first.mp4' }, { id: 'b', name: 'second.mp4' }]
  return { boot: { clip: 'auto', ...overrides.boot }, saver: { pool: 'auto', ...overrides.saver },
    media: { clips: entries, savers: entries, disabledClips: [], disabledSavers: [], avoidRepeat, ...overrides.media } }
}
function freeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(freeze) } return value }

test('repeat avoidance is additive, opt-in and described by the single config schema', () => {
  assert.equal(CONFIG_FIELDS['media.avoidRepeat']?.type, 'boolean')
  assert.equal(DEFAULTS.media.avoidRepeat, false)
  assert.equal(normalize({}).media.avoidRepeat, false)
  assert.deepEqual(validateConfig({ media: { avoidRepeat: true } }), [])
  assert.equal(validateConfig({ media: { avoidRepeat: 'yes' } })[0]?.path, 'media.avoidRepeat')
})

test('normalization and runtime plans preserve the opt-in flag and unknown media extensions without changing saved input', () => {
  const raw = { media: { avoidRepeat: true, disabledClips: ['old-id'], futurePool: 12 }, extensions: { media: { retained: 11 } } }
  const before = JSON.stringify(raw), config = normalize(raw)
  assert.equal(config.media.avoidRepeat, true)
  assert.deepEqual(config.extensions.media, { retained: 11, futurePool: 12 })
  assert.deepEqual(normalize(config), config)
  assert.equal(toRuntimePlan(config).media.avoidRepeat, true)
  assert.deepEqual(config.media.disabledClips, ['old-id'])
  assert.equal(JSON.stringify(raw), before)
})

test('default random selection keeps the original independent-draw behavior', () => {
  const env = picker(), current = freeze(plan(false))
  assert.equal(env.pick(current, 'clips').id, 'a')
  assert.equal(env.pick(current, 'clips').id, 'a')
  env.unchanged()
})

test('opt-in random selection avoids the immediately preceding item without mutating a frozen plan or storage', () => {
  const env = picker(), current = freeze(plan(true)), before = JSON.stringify(current)
  assert.deepEqual(Array.from({ length: 6 }, () => env.pick(current, 'clips').id), ['a', 'b', 'a', 'b', 'a', 'b'])
  assert.equal(JSON.stringify(current), before); env.unchanged()
})

test('repeat history is independent per pool and per plan so draft previews never change another session draw', () => {
  const env = picker(), saved = freeze(plan(true)), preview = freeze(plan(true))
  assert.equal(env.pick(saved, 'clips').id, 'a')
  assert.equal(env.pick(saved, 'savers').id, 'a')
  assert.equal(env.pick(preview, 'clips').id, 'a')
  assert.equal(env.pick(saved, 'clips').id, 'b')
  assert.equal(env.pick(saved, 'savers').id, 'b')
  assert.equal(env.pick(preview, 'clips').id, 'b'); env.unchanged()
})

test('an explicit fixed selection stays fixed even with repeat avoidance enabled', () => {
  const env = picker(), current = freeze(plan(true, { boot: { clip: 'b' }, saver: { pool: 'second.mp4' } }))
  for (let i = 0; i < 3; i++) { assert.equal(env.pick(current, 'clips').id, 'b'); assert.equal(env.pick(current, 'savers').id, 'b') }
  env.unchanged()
})

test('disabled names and IDs, empty pools and one-item pools remain authoritative', () => {
  const env = picker(), one = freeze(plan(true, { media: { disabledClips: ['second.mp4'], disabledSavers: ['a'] } }))
  for (let i = 0; i < 3; i++) { assert.equal(env.pick(one, 'clips').id, 'a'); assert.equal(env.pick(one, 'savers').id, 'b') }
  assert.equal(env.pick(freeze(plan(true, { media: { clips: [] } })), 'clips'), null)
  assert.equal(env.pick(freeze(plan(true, { media: { disabledClips: ['a', 'b'] } })), 'clips'), null); env.unchanged()
})

test('a missing fixed item falls back to the same eligible nonrepeating pool', () => {
  const env = picker(), current = freeze(plan(true, { boot: { clip: 'missing' } }))
  assert.equal(env.pick(current, 'clips').id, 'a')
  assert.equal(env.pick(current, 'clips').id, 'b'); env.unchanged()
})
