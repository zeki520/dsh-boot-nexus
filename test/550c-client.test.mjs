import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { createFakeDom } from './helpers/fake-dom.mjs'

const source = await readFile(new URL('../src/client/index.js', import.meta.url), 'utf8')
async function flush() { for (let i = 0; i < 12; i++) await Promise.resolve() }
function fixture({ deferred = false, scriptFails = false, withoutRuntime = false, deferRuntime = false, delayedSlots = false } = {}) {
  const env = createFakeDom()
  env.doc.head = env.doc.createElement('head')
  env.doc.documentElement.appendChild(env.doc.head)
  const cleanups = [], calls = [], failures = []
  const React = { createElement(type, props) { return { type, props } }, useState() {} }
  const entries = new Set(), watchers = new Set()
  const declared = new Set(delayedSlots ? [] : ['plugins.item', 'plugins.bundle.config', 'settings.section'])
  const slots = {
    inject(name, callback) {
      const watcher = { name, callback, cleanup: null }
      watchers.add(watcher)
      if (declared.has(name)) watcher.cleanup = callback()
      return () => { watchers.delete(watcher); watcher.cleanup?.() }
    },
    register(options, component) {
      const entry = { options, component }
      entries.add(entry)
      return () => entries.delete(entry)
    },
  }
  function declare(name) {
    declared.add(name)
    for (const watcher of watchers) if (watcher.name === name && !watcher.cleanup) watcher.cleanup = watcher.callback()
  }
  const owner = {
    slots,
    effect(fn) { const cleanup = fn(); if (typeof cleanup === 'function') cleanups.push(cleanup); return cleanup },
    get() { return this.slots },
  }
  const ctx = { ...owner, inject(names, cb) { assert.deepEqual(Array.from(names), ['slots']); return cb(owner) } }
  let factory = null, resolveConfig
  env.win.__ModuleLoader__ = { load(entry) { factory = entry.factory } }
  const runtime = { clientReady() {}, preview(options) { calls.push(['preview', options]) }, dispose() { calls.push(['runtime-dispose']); delete env.win.__BOOT_NEXUS__ } }
  if (!withoutRuntime) env.win.__BOOT_NEXUS__ = runtime
  const descriptor = { base: '/dsh-boot-nexus/550c/token', nonce: 'nonce' }
  const configPromise = deferred ? new Promise(resolve => { resolveConfig = resolve }) : Promise.resolve({ engine550c: descriptor })
  const fetch = url => Promise.resolve({ ok: true, json: () => String(url).endsWith('/config') ? configPromise : Promise.resolve({ enabled: true, engine550c: descriptor, boot: {}, acts: [] }) })
  env.win.fetch = fetch
  const append = env.doc.head.appendChild.bind(env.doc.head)
  env.doc.head.appendChild = el => {
    append(el)
    if (el.tagName === 'SCRIPT') {
      calls.push(['script', el.src])
      if (el.src.endsWith('/boot.js')) {
        env.win.__DBN_START__ = plan => { calls.push(['restart', plan]); env.win.__BOOT_NEXUS__ = runtime; return runtime }
        if (!deferRuntime) Promise.resolve().then(() => el.onload?.())
        return el
      }
      env.win.__DBN_550C_FACTORY__ = (actualReact, options) => {
        calls.push(['factory', actualReact, options])
        return { settings: { read() { return { mode: 'full' } }, write(value) { return value } }, installSettings(actualOwner) { calls.push(['settings', actualOwner]); return () => {} }, dispose() { calls.push(['settings-dispose']) } }
      }
      Promise.resolve().then(() => scriptFails ? el.onerror?.(new Error('asset failed')) : el.onload?.())
    }
    return el
  }
  vm.runInNewContext(source, { window: env.win, document: env.doc, fetch, AbortController, console: { warn(...args) { failures.push(args) }, error(...args) { failures.push(args) } } })
  const api = factory(name => { assert.equal(name, 'react'); return React })
  api.apply(ctx)
  return { ...env, React, owner, entries, watchers, declare, calls, failures, descriptor, runtime, cleanups, resolveConfig, apply: () => api.apply(ctx), dispose() { for (const cleanup of cleanups.splice(0).reverse()) cleanup() } }
}

test('bundle detail exposes the existing configuration card under its package key', () => {
  const env = fixture({ deferred: true })
  try {
    const bundle = [...env.entries].find(entry => entry.options.name === 'plugins.bundle.config' && entry.options.key === 'dsh-boot-nexus')
    assert.ok(bundle, 'the installed bundle detail must expose the configuration card')
    const legacy = [...env.entries].find(entry => entry.options.name === 'plugins.item')
    assert.equal(bundle.component, legacy.component, 'reuse the original card rather than a replacement layout')
    const runtime = bundle.options.inject().runtime
    assert.equal(runtime, env.React)
    const page = bundle.component({ runtime, view: 'page' })
    assert.equal(page.type.name, 'BootNexusCard')
  } finally { env.dispose() }
})

test('all boot configuration stays in the plugin page without Settings navigation entries', async () => {
  const env = fixture()
  try {
    await flush()
    assert.equal([...env.entries].some(entry => entry.options.name === 'settings.section'), false)
    assert.equal(env.calls.some(call => call[0] === 'settings'), false, 'do not install the upstream Settings page')
    assert.ok(env.win.__DBN_550C_EDITOR__?.settings, 'publish the settings bridge for the native Nexus card')
  } finally { env.dispose() }
  assert.equal(env.win.__DBN_550C_EDITOR__, undefined, 'withdraw the owned editor after disabling')
})

test('card entries survive late slot declarations and clean up across replacement and re-enable', () => {
  const env = fixture({ deferred: true, delayedSlots: true })
  try {
    assert.equal(env.entries.size, 0)
    env.declare('plugins.bundle.config')
    env.declare('settings.section')
    env.declare('plugins.item')
    assert.equal(env.entries.size, 2, 'both plugin entry points must become visible after declaration')
    env.apply()
    assert.equal(env.entries.size, 2, 'replacement must withdraw the previous group')
    env.dispose()
    assert.equal(env.entries.size, 0)
    assert.equal(env.watchers.size, 0, 'disabled owners must leave no late slot subscriptions')
    env.apply()
    assert.equal(env.entries.size, 2)
  } finally { env.dispose() }
})

test('client loads the 550C editor with original storage without registering Settings pages', async () => {
  const env = fixture()
  await flush()
  const factory = env.calls.find(call => call[0] === 'factory')
  assert.ok(factory, 'native factory must load')
  assert.equal(factory[1], env.React)
  assert.equal(factory[2].storage, env.win.localStorage)
  assert.equal(factory[2].mode, 'settings')
  assert.equal(factory[2].base, env.descriptor.base)
  assert.equal(env.calls.some(call => call[0] === 'settings'), false)
  assert.equal(env.win.__DBN_550C_EDITOR__.settings.read().mode, 'full')
  factory[2].preview('ueg')
  assert.equal(env.calls.find(call => call[0] === 'preview')[1].engine, '550c')
  assert.equal(env.calls.find(call => call[0] === 'preview')[1].preview, 'ueg')
  env.dispose()
  assert.ok(env.calls.some(call => call[0] === 'settings-dispose'))
  assert.ok(env.calls.some(call => call[0] === 'runtime-dispose'))
})

test('late settings response after disabling never mounts an orphan script or settings page', async () => {
  const env = fixture({ deferred: true })
  env.dispose()
  env.resolveConfig({ engine550c: env.descriptor })
  await flush()
  assert.equal(env.calls.some(call => call[0] === 'factory'), false)
  assert.equal(env.calls.some(call => call[0] === 'script'), false)
})

test('preview rebuilds a real Nexus instance after disable and re-enable', async () => {
  const env = fixture()
  await flush()
  env.dispose()
  assert.equal(env.win.__BOOT_NEXUS__, undefined)
  env.apply()
  await flush()
  const factory = env.calls.filter(call => call[0] === 'factory').at(-1)
  await factory[2].preview('ueg')
  await flush()
  const restart = env.calls.find(call => call[0] === 'restart')
  assert.ok(restart, 'runtime bootstrap must be available after re-enabling')
  assert.equal(restart[1].choice, '550c')
  assert.equal(restart[1].acts[0].engine.preview, 'ueg')
  env.dispose()
})

test('preview works when session policy skipped the initial runtime', async () => {
  const env = fixture({ withoutRuntime: true })
  await flush()
  const factory = env.calls.find(call => call[0] === 'factory')
  await factory[2].preview('splash')
  await flush()
  assert.equal(env.calls.find(call => call[0] === 'restart')[1].acts[0].engine.preview, 'splash')
  env.dispose()
})

test('disable cancels a preview runtime load without creating a late overlay', async () => {
  const env = fixture({ withoutRuntime: true, deferRuntime: true })
  await flush()
  const preview = env.calls.find(call => call[0] === 'factory')[2].preview('ueg')
  await flush()
  const script = env.doc.head.children.find(node => node.src.endsWith('/boot.js'))
  assert.ok(script)
  assert.equal(script.getAttribute('data-dbn-manual'), 'true')
  env.dispose()
  assert.equal(await preview, false)
  assert.equal(script.parentNode, null)
  assert.equal(env.calls.some(call => call[0] === 'restart'), false)
  assert.equal(env.win.__BOOT_NEXUS__, undefined)
})

test('missing engine asset is diagnosed without blocking the existing Nexus card', async () => {
  const env = fixture({ scriptFails: true })
  await flush()
  assert.ok(env.failures.some(args => args.join(' ').includes('550c')))
  assert.equal(env.calls.some(call => call[0] === 'settings'), false)
  env.dispose()
})
