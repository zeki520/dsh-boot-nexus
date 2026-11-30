import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { PLUGIN_VERSION } from '../src/shared/constants.js'
import { normalize, toRuntimePlan } from '../src/host/config.js'
import { createFakeDom, loadRuntime, makePlan } from './helpers/fake-dom.mjs'

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

test('host release plan reports the installed package version', () => {
  const plan = toRuntimePlan(normalize({}), { version: PLUGIN_VERSION })
  assert.equal(plan.version, version)
})

test('browser runtime API reports the installed package version', () => {
  const env = createFakeDom()
  const internals = loadRuntime(env)
  const api = internals.dbnBootMain(env.win, env.doc, { plan: makePlan() })
  try { assert.equal(api.version, version) } finally { api.dispose() }
})
