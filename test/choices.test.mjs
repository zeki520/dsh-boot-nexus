import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveBootChoice } from '../src/host/choices.js'

test('legacy random remains a two-way clip/suite draw', () => {
  assert.equal(resolveBootChoice('random', max => { assert.equal(max, 2); return 0 }), 'clip')
  assert.equal(resolveBootChoice('random', max => { assert.equal(max, 2); return 1 }), 'suite')
})

test('random-all selects each engine from one uniform three-way draw', () => {
  for (const [draw, expected] of [[0, 'clip'], [1, 'suite'], [2, '550c']]) {
    assert.equal(resolveBootChoice('random-all', max => { assert.equal(max, 3); return draw }), expected)
  }
})

test('an explicit engine choice does not consume randomness', () => {
  assert.equal(resolveBootChoice('550c', () => assert.fail('unexpected random draw')), '550c')
})
