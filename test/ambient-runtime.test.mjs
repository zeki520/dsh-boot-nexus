import test from 'node:test'
import assert from 'node:assert/strict'
import { createFakeDom, loadRuntime, makePlan } from './helpers/fake-dom.mjs'

const WALL = 'dbn-wallpaper'
const POINTER = 'dbn-pointer-effects'
const wallpaper = { enabled: true, image: '/local/one.png', color: '#123456', opacity: 0.4 }

function boot(overrides = {}, setup = () => {}) {
  const env = createFakeDom()
  env.doc.documentElement.appendChild(env.doc.body)
  const app = env.doc.createElement('main')
  app.id = 'host-app'
  app.style.backgroundColor = '#fefefe'
  app.setAttribute('data-host', 'untouched')
  env.doc.body.appendChild(app)
  env.doc.documentElement.style.backgroundColor = '#abcdef'
  const motionListeners = new Set()
  const mql = {
    matches: false,
    addEventListener(name, fn) { assert.equal(name, 'change'); motionListeners.add(fn) },
    removeEventListener(name, fn) { assert.equal(name, 'change'); motionListeners.delete(fn) },
  }
  env.win.matchMedia = () => mql
  env.setMotion = (matches) => { mql.matches = matches; for (const fn of [...motionListeners]) fn({ matches }) }
  env.motionListeners = motionListeners
  env.app = app
  setup(env)
  const internals = loadRuntime(env, { source: true })
  const plan = makePlan(overrides)
  const api = internals.dbnBootMain(env.win, env.doc, { plan, resident: true })
  return Object.assign(env, { api, plan, internals })
}

function all(root, id) {
  const found = []
  if (root.id === id) found.push(root)
  for (const child of root.children || []) found.push(...all(child, id))
  return found
}
function listenerCount(env) {
  return [...env.win._listeners.values(), ...env.doc.documentElement._listeners.values()].reduce((n, x) => n + x.length, 0) + env.motionListeners.size
}
function owned(env, id) {
  const node = env.doc.getElementById(id)
  assert.ok(node, id + ' is mounted by the actual runtime')
  return node
}
function saver(effect, extra = {}) {
  const env = boot({ saver: { enabled: true, idleMs: 1000, pointerEffect: effect }, ...extra })
  env.advance(1000)
  assert.equal(env.api.state, 'saver')
  return env
}
function move(env, x = 210, y = 130) { env.doc.dispatch('pointermove', { clientX: x, clientY: y, pointerType: 'mouse' }) }
function assertHost(env) {
  assert.equal(env.app.parentNode, env.doc.body)
  assert.deepEqual(env.app.style, { backgroundColor: '#fefefe' })
  assert.equal(env.app.getAttribute('data-host'), 'untouched')
  assert.deepEqual(env.doc.documentElement.style, { backgroundColor: '#abcdef' })
  assert.equal(env.doc.documentElement.children.filter(node => node.tagName === 'STYLE').length, 0)
}
function assertDisposed(env) {
  env.api.dispose(); env.api.dispose()
  assert.equal(env.doc.getElementById(WALL), null)
  assert.equal(env.doc.getElementById(POINTER), null)
  assert.equal(env.pending(), 0)
  assert.equal(listenerCount(env), 0)
  assertHost(env)
}

test('saved resident wallpaper consumes image/color/opacity in its own noninteractive backdrop', () => {
  const env = boot({ wallpaper })
  const layer = owned(env, WALL)
  assert.equal(env.api.state, 'revealed')
  assert.equal(env.doc.getElementById('dbn-root'), null, 'wallpaper does not create a boot dialog')
  assert.equal(layer.parentNode, env.doc.documentElement)
  assert.equal(layer.getAttribute('aria-hidden'), 'true')
  assert.equal(layer.style.pointerEvents, 'none')
  assert.equal(layer.style.zIndex, '-1', 'never paint over opaque host text or controls')
  assert.equal(layer.style.backgroundColor, '#123456')
  assert.equal(layer.style.opacity, '0.4')
  assert.equal(layer.firstChild.getAttribute('src'), '/local/one.png')
  assert.equal(layer.firstChild.style.objectFit, 'cover')
  assert.equal(env.pending(), 0, 'static wallpaper has no polling or rAF')
  assert.equal(env.win.localStorage.length + env.win.sessionStorage.length, 0)
  assertHost(env); assertDisposed(env)
})

test('disabled wallpaper creates no owned layer and transparent color-only wallpaper keeps zero opacity', () => {
  const off = boot({ wallpaper: { ...wallpaper, enabled: false } })
  assert.equal(off.doc.getElementById(WALL), null); assertDisposed(off)
  const env = boot({ wallpaper: { enabled: true, image: '', color: '#654321', opacity: 0 } })
  const layer = owned(env, WALL)
  assert.equal(layer.children.length, 0)
  assert.equal(layer.style.backgroundColor, '#654321')
  assert.equal(layer.style.opacity, '0')
  assertDisposed(env)
})

test('wallpaper decode failure releases image callbacks/src while retaining the configured fallback color', () => {
  const env = boot({ wallpaper })
  const layer = owned(env, WALL)
  const image = layer.firstChild
  image.dispatch('error')
  assert.equal(image.parentNode, null)
  assert.equal(image.getAttribute('src'), null)
  assert.equal((image._listeners.get('error') || []).length, 0)
  assert.equal(layer.style.backgroundColor, '#123456')
  assert.equal(env.pending(), 0)
  assertDisposed(env)
})

test('initially hidden wallpaper remains unloaded until visible and pagehide removes every owned resource', () => {
  const env = boot({ wallpaper }, ({ doc }) => { doc.hidden = true; doc.visibilityState = 'hidden' })
  assert.equal(env.doc.getElementById(WALL), null)
  env.doc.hidden = false; env.doc.visibilityState = 'visible'; env.doc.dispatch('visibilitychange')
  owned(env, WALL)
  env.win.dispatch('pagehide', { persisted: false })
  assert.equal(env.doc.getElementById(WALL), null)
  assert.equal(env.api.state, 'disposed')
  assertDisposed(env)
})

test('draft preview replaces only its wallpaper and on end restores exactly one saved backdrop', async () => {
  const env = boot({ wallpaper })
  const saved = owned(env, WALL)
  const oldImage = saved.firstChild
  const draft = makePlan({ wallpaper: { ...wallpaper, image: '/local/draft.png', color: '#778899', opacity: 0.7 } })
  assert.equal((await env.api.preview({ plan: draft })).started, true)
  assert.equal(saved.parentNode, null)
  assert.equal(oldImage.getAttribute('src'), null)
  assert.equal(owned(env, WALL).firstChild.getAttribute('src'), '/local/draft.png')
  assert.equal(all(env.doc.documentElement, WALL).length, 1)
  env.win.__BOOT_NEXUS__.skip()
  assert.equal(owned(env, WALL).firstChild.getAttribute('src'), '/local/one.png')
  assert.equal(all(env.doc.documentElement, WALL).length, 1)
  assert.equal(env.win.localStorage.length + env.win.sessionStorage.length, 0)
  env.win.__BOOT_NEXUS__.dispose(); assertDisposed(env)
})

test('a disabled-wallpaper draft removes the saved image until the preview completes', async () => {
  const env = boot({ wallpaper })
  const image = owned(env, WALL).firstChild
  await env.api.preview({ plan: makePlan({ wallpaper: { ...wallpaper, enabled: false } }) })
  assert.equal(env.doc.getElementById(WALL), null)
  assert.equal(image.getAttribute('src'), null)
  env.win.__BOOT_NEXUS__.skip()
  owned(env, WALL)
  env.win.__BOOT_NEXUS__.dispose(); assertDisposed(env)
})

for (const effect of ['ripples', 'attract', 'lens']) {
  test(effect + ' consumes real pointer coordinates without replacing saver media; deliberate input wakes and releases it', () => {
    const env = saver(effect)
    const layer = owned(env, POINTER)
    const video = owned(env, 'dbn-saver').firstChild
    assert.equal(layer.parentNode, owned(env, 'dbn-root'))
    assert.equal(layer.getAttribute('data-effect'), effect)
    assert.equal(layer.style.pointerEvents, 'none')
    move(env)
    assert.equal(env.api.state, 'saver', 'movement drives the enabled decoration')
    env.advance(16)
    assert.ok(layer.children.length > 0, 'the effect has rendered owned geometry')
    assert.ok(layer.children.some(node => typeof node.style.transform === 'string' && node.style.transform.includes('210')))
    assert.equal(owned(env, 'dbn-saver').firstChild, video)
    assert.equal(video.paused, false)
    env.doc.dispatch('pointerdown')
    assert.equal(env.api.state, 'revealed')
    assert.equal(layer.parentNode, null)
    assert.equal(env.doc.getElementById(POINTER), null)
    assertDisposed(env)
  })
}

test('random resolves to one supported effect per saver appearance and none retains movement wake', () => {
  const env = saver('random')
  const layer = owned(env, POINTER)
  const effect = layer.getAttribute('data-effect')
  assert.ok(['ripples', 'attract', 'lens'].includes(effect))
  move(env); env.advance(16); move(env, 260, 150); env.advance(16)
  assert.equal(layer.getAttribute('data-effect'), effect)
  assertDisposed(env)
  const off = saver('none')
  assert.equal(off.doc.getElementById(POINTER), null)
  move(off); assert.equal(off.api.state, 'revealed'); assertDisposed(off)
})

for (const mode of ['on', 'auto']) {
  test('reduced-motion ' + mode + ' suppresses pointer animation and preserves movement wake', () => {
    const env = boot({ boot: { reducedMotion: mode }, saver: { enabled: true, idleMs: 1000, pointerEffect: 'ripples' } }, ({ setMotion }) => setMotion(true))
    env.advance(1000)
    assert.equal(env.api.state, 'saver')
    assert.equal(env.doc.getElementById(POINTER), null)
    move(env); assert.equal(env.api.state, 'revealed')
    assertDisposed(env)
  })
}

test('live OS reduced-motion change clears already queued pointer frames and unregisters on wake', () => {
  const env = saver('ripples', { boot: { reducedMotion: 'auto' } })
  owned(env, POINTER)
  assert.equal(env.motionListeners.size, 1)
  move(env); env.advance(16)
  env.setMotion(true)
  assert.equal(env.doc.getElementById(POINTER), null)
  assert.equal(env.motionListeners.size, 1)
  move(env)
  assert.equal(env.api.state, 'revealed')
  assert.equal(env.motionListeners.size, 0)
  assertDisposed(env)
})

test('pointer bursts coalesce to one frame, stay bounded, and park once the last decoration fades', () => {
  const env = saver('ripples')
  const layer = owned(env, POINTER)
  const baseline = env.pending()
  for (let i = 0; i < 1000; i++) move(env, 210, 130)
  assert.equal(env.pending(), baseline + 1, 'one pending frame for the burst')
  env.advance(16)
  assert.ok(layer.children.length > 0 && layer.children.length <= 12)
  env.advance(1200)
  assert.equal(layer.children.length, 0)
  assert.equal(env.pending(), baseline, 'idle screen keeps no perpetual animation loop')
  assertDisposed(env)
})

test('hide tears down pointer/backdrop resources; visible resumes saved wallpaper with a fresh idle deadline', () => {
  const env = saver('lens', { wallpaper, boot: { reducedMotion: 'auto' } })
  const layer = owned(env, POINTER)
  const image = owned(env, WALL).firstChild
  move(env)
  env.doc.hidden = true; env.doc.visibilityState = 'hidden'; env.doc.dispatch('visibilitychange')
  assert.equal(env.api.state, 'revealed')
  assert.equal(layer.parentNode, null)
  assert.equal(env.doc.getElementById(POINTER), null)
  assert.equal(env.doc.getElementById(WALL), null)
  assert.equal(image.getAttribute('src'), null)
  assert.equal(env.motionListeners.size, 0)
  assert.equal(env.pending(), 0)
  env.doc.hidden = false; env.doc.visibilityState = 'visible'; env.doc.dispatch('visibilitychange')
  owned(env, WALL)
  env.advance(999); assert.equal(env.api.state, 'revealed')
  env.advance(1); assert.equal(env.api.state, 'saver'); owned(env, POINTER)
  env.win.dispatch('pagehide', { persisted: true })
  assert.equal(env.api.state, 'disposed')
  assertDisposed(env)
})

test('twenty saver enter/exit cycles do not accumulate frames, nodes or event handlers', () => {
  const env = boot({ wallpaper, boot: { reducedMotion: 'auto' }, saver: { enabled: true, idleMs: 1000, pointerEffect: 'attract' } })
  owned(env, WALL)
  const baseline = listenerCount(env)
  for (let i = 0; i < 20; i++) {
    env.advance(1000); owned(env, POINTER)
    move(env); env.advance(16)
    env.doc.dispatch('keydown', { key: 'Escape' })
    assert.equal(env.api.state, 'revealed')
    assert.equal(env.doc.getElementById(POINTER), null)
    assert.equal(all(env.doc.documentElement, WALL).length, 1)
    assert.equal(listenerCount(env), baseline)
    assert.equal(env.pending(), 1, 'only the next saved idle deadline remains')
  }
  assertDisposed(env)
})
