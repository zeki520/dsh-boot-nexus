import test from 'node:test'
import assert from 'node:assert/strict'
import { createFakeDom, loadRuntime, makePlan } from './helpers/fake-dom.mjs'

const HINT = 'dbn-saver-hint'
const BREAK = 'dbn-saver-break'
function boot(saver = {}, options = {}) {
  const env = createFakeDom()
  env.doc.documentElement.appendChild(env.doc.body)
  env.win.innerWidth = options.width || 640
  env.win.innerHeight = options.height || 360
  env.canvases = []
  env.captureFails = false
  env.storageWrites = []
  for (const name of ['localStorage', 'sessionStorage']) {
    const original = env.win[name].setItem.bind(env.win[name])
    env.win[name].setItem = (key, value) => { env.storageWrites.push([name, key, value]); original(key, value) }
  }
  const create = env.doc.createElement.bind(env.doc)
  env.doc.createElement = function (tag) {
    const node = create(tag)
    if (String(tag).toLowerCase() === 'canvas') {
      const context = { calls: [], clears: 0,
        clearRect() { this.clears++ },
        drawImage(...args) {
          if (env.captureFails && args[0].tagName === 'VIDEO') throw new Error('frame not decoded')
          if (env.renderFails && args[0].tagName === 'CANVAS') throw new Error('draw failed')
          this.calls.push({ args, attached: args[0].parentNode !== null })
        },
      }
      node.getContext = kind => { assert.equal(kind, '2d'); return context }
      node.context = context
      env.canvases.push(node)
    }
    return node
  }
  const listeners = new Set()
  const motion = { matches: options.reduce === true,
    addEventListener(type, fn) { assert.equal(type, 'change'); listeners.add(fn) },
    removeEventListener(type, fn) { assert.equal(type, 'change'); listeners.delete(fn) },
  }
  env.win.matchMedia = () => motion
  env.motionListeners = listeners
  env.setMotion = value => { motion.matches = value; for (const fn of [...listeners]) fn({ matches: value }) }
  if (options.parkFrames) {
    let id = 0
    env.win.requestAnimationFrame = () => ++id
    env.win.cancelAnimationFrame = () => {}
  }
  const runtime = loadRuntime(env, { source: true })
  const plan = makePlan({ boot: { reducedMotion: options.reducedMotion || 'off' },
    saver: { enabled: true, idleMs: 1000, pointerEffect: 'none', breakStyle: 'particles', ...saver },
    media: options.image ? { savers: [{ id: 'saver-image', name: 'portrait.png', kind: 'image', mime: 'image/png' }] } : {} })
  env.api = runtime.dbnBootMain(env.win, env.doc, { plan, resident: true })
  env.plan = plan
  env.advance(1000)
  assert.equal(env.api.state, 'saver')
  return env
}
function owned(env, id) {
  const node = env.doc.getElementById(id)
  assert.ok(node, id + ' is rendered by the source runtime')
  return node
}
function click(env) { env.doc.dispatch('pointerdown', { clientX: 150, clientY: 110 }) }
function released(env) {
  assert.equal(env.doc.getElementById(BREAK), null)
  assert.equal(env.doc.getElementById(HINT), null)
  for (const canvas of env.canvases) {
    assert.equal(canvas.parentNode, null)
    assert.equal(canvas.width, 0, 'release pixel backing store')
    assert.equal(canvas.height, 0, 'release pixel backing store')
  }
  assert.equal(env.motionListeners.size, 0)
}
function dispose(env) {
  env.api.dispose(); env.api.dispose()
  released(env)
  assert.equal(env.pending(), 0)
  assert.equal(env.storageWrites.length, 0)
}

test('saver hint renders readable noninteractive guidance independently of disabled pointer effects and leaves on wake', () => {
  const env = boot({ hint: true, breakEffect: false })
  const hint = owned(env, HINT)
  assert.equal(hint.textContent, '点击或按任意键继续')
  assert.equal(hint.style.pointerEvents, 'none')
  assert.equal(hint.parentNode, env.doc.getElementById('dbn-root'))
  const media = env.doc.getElementById('dbn-saver').firstChild
  assert.equal(media.parentNode, env.doc.getElementById('dbn-saver'))
  click(env)
  assert.equal(env.api.state, 'revealed')
  assert.equal(env.doc.getElementById(HINT), null)
  dispose(env)
})

test('disabled saver hint creates no guidance DOM or independent timer', () => {
  const env = boot({ hint: false, breakEffect: false })
  assert.equal(env.doc.getElementById(HINT), null)
  click(env)
  assert.equal(env.pending(), 1, 'only fresh saver idle deadline remains')
  dispose(env)
})

for (const kind of ['particles', 'fall', 'glitch']) {
  test(kind + ' captures the current renderer before release, actually draws distinct frame slices, and never delays unlock', () => {
    const env = boot({ breakEffect: true, breakStyle: kind })
    const video = env.doc.getElementById('dbn-saver').firstChild
    click(env)
    const canvas = owned(env, BREAK)
    assert.equal(canvas.getAttribute('data-style'), kind)
    assert.equal(canvas.parentNode, env.doc.documentElement)
    assert.equal(canvas.style.pointerEvents, 'none')
    assert.equal(env.api.state, 'revealed')
    assert.equal(env.api.phase, 'off')
    assert.equal(env.doc.documentElement.classList.contains('dbn-lock'), false)
    assert.equal(video.parentNode, null, 'original media/audio is released immediately')
    assert.equal(env.doc.getElementById(HINT), null)
    const captures = env.canvases.flatMap(node => node.context.calls).filter(call => call.args[0] === video)
    assert.equal(captures.length, 1)
    assert.equal(captures[0].attached, true, 'snapshot precedes renderer dispose')
    env.advance(16)
    const draws = canvas.context.calls.filter(call => call.args[0].tagName === 'CANVAS')
    assert.ok(draws.length > 1 && draws.length <= 256, 'bounded actual frame work')
    for (const { args } of draws) {
      assert.equal(args.length, 9, 'draw real captured media subrectangles')
      if (kind === 'particles') assert.ok(args[3] < canvas.width && args[4] < canvas.height)
      if (kind === 'fall') assert.ok(args[3] < canvas.width && args[4] === canvas.height)
      if (kind === 'glitch') assert.ok(args[3] === canvas.width && args[4] < canvas.height)
    }
    env.advance(800)
    released(env)
    assert.equal(env.pending(), 1)
    dispose(env)
  })
}

for (const saver of [{ breakEffect: false }, { breakStyle: 'unrecognized' }]) {
  test('disabled/unknown exit effect preserves immediate media teardown without allocating a snapshot: ' + JSON.stringify(saver), () => {
    const env = boot(saver)
    click(env)
    assert.equal(env.api.state, 'revealed')
    assert.equal(env.canvases.length, 0)
    dispose(env)
  })
}

for (const mode of ['on', 'auto']) {
  test('reduced motion ' + mode + ' keeps static hint while suppressing all break-frame work even with no pointer owner', () => {
    const env = boot({ hint: true }, { reducedMotion: mode, reduce: true })
    owned(env, HINT)
    click(env)
    assert.equal(env.canvases.length, 0)
    assert.equal(env.api.state, 'revealed')
    dispose(env)
  })
}

test('random break style is resolved for each dismissal rather than installation or pointer motion', () => {
  const env = boot({ breakStyle: 'random' })
  const old = Math.random
  try {
    for (const [value, expected] of [[0, 'particles'], [0.4, 'fall'], [0.9, 'glitch']]) {
      let reads = 0
      Math.random = () => { reads++; return value }
      click(env)
      assert.equal(owned(env, BREAK).getAttribute('data-style'), expected)
      assert.equal(reads, 1)
      Math.random = old
      env.advance(1000)
      assert.equal(env.api.state, 'saver')
    }
  } finally { Math.random = old }
  dispose(env)
})

for (const failure of ['captureFails', 'renderFails']) {
  test(failure + ' never leaves a captured bitmap, overlay, lock, or delayed wake', () => {
    const env = boot()
    env[failure] = true
    click(env)
    if (failure === 'renderFails') { owned(env, BREAK); env.advance(16) }
    assert.equal(env.api.state, 'revealed')
    assert.equal(env.doc.documentElement.classList.contains('dbn-lock'), false)
    released(env)
    assert.equal(env.pending(), 1)
    dispose(env)
  })
}

test('a deliberate key dismissal runs the configured exit while movement-only wake allocates no break work', () => {
  const key = boot({ breakStyle: 'fall' })
  key.doc.dispatch('keydown', { key: 'Escape' })
  assert.equal(owned(key, BREAK).getAttribute('data-style'), 'fall')
  assert.equal(key.api.state, 'revealed')
  dispose(key)
  const movement = boot()
  movement.doc.dispatch('pointermove', { clientX: 150, clientY: 90 })
  assert.equal(movement.api.state, 'revealed')
  assert.equal(movement.canvases.length, 0)
  dispose(movement)
})

test('hidden, pagehide and explicit dispose cancel an already rendering break and all canvas backing stores', () => {
  for (const reason of ['hidden', 'pagehide', 'dispose']) {
    const env = boot()
    click(env); owned(env, BREAK); env.advance(16)
    if (reason === 'hidden') {
      env.doc.hidden = true; env.doc.visibilityState = 'hidden'; env.doc.dispatch('visibilitychange')
    } else if (reason === 'pagehide') env.win.dispatch('pagehide')
    else env.api.dispose()
    released(env)
    assert.equal(env.pending(), 0)
    env.advance(900)
    assert.equal(env.doc.getElementById(BREAK), null)
    dispose(env)
  }
})

test('a reduced-motion change during exit releases the active canvas and its system preference listener', () => {
  const env = boot({}, { reducedMotion: 'auto' })
  click(env); owned(env, BREAK)
  assert.equal(env.motionListeners.size, 1)
  env.setMotion(true)
  released(env)
  assert.equal(env.pending(), 1)
  dispose(env)
})

test('the hard exit deadline releases resources even when requestAnimationFrame never fires', () => {
  const env = boot({}, { parkFrames: true })
  click(env); owned(env, BREAK)
  env.advance(749); owned(env, BREAK)
  env.advance(1)
  released(env)
  assert.equal(env.api.state, 'revealed')
  assert.equal(env.pending(), 1)
  dispose(env)
})


for (const fixture of [
  { name: 'portrait video', width: 1280, height: 720, iw: 1080, ih: 1920, want: [0, 656.25, 1080, 607.5, 0, 0, 1280, 720] },
  { name: 'ultrawide video', width: 640, height: 360, iw: 2560, ih: 720, want: [640, 0, 1280, 720, 0, 0, 640, 360] },
  { name: 'portrait image', image: true, width: 640, height: 360, iw: 900, ih: 1600, want: [0, 546.875, 900, 506.25, 0, 0, 640, 360] },
  { name: 'same-aspect video', width: 640, height: 360, iw: 1280, ih: 720, want: [0, 0, 1280, 720, 0, 0, 640, 360] },
]) {
  test('Q-AMBIENT-CROP-01 keeps object-fit cover composition for ' + fixture.name, () => {
    const env = boot({ breakEffect: true }, fixture)
    const media = env.doc.getElementById('dbn-saver').firstChild
    assert.equal(media.tagName, fixture.image ? 'IMG' : 'VIDEO')
    if (fixture.image) { media.naturalWidth = fixture.iw; media.naturalHeight = fixture.ih }
    else { media.videoWidth = fixture.iw; media.videoHeight = fixture.ih }
    click(env)
    const captures = env.canvases.flatMap(node => node.context.calls).filter(call => call.args[0] === media)
    assert.equal(captures.length, 1); assert.equal(captures[0].attached, true)
    const args = captures[0].args
    const sourceAndTarget = args.length === 9 ? args.slice(1) : [0, 0, fixture.iw, fixture.ih, ...args.slice(1)]
    assert.deepEqual(sourceAndTarget, fixture.want)
    assert.equal(media.parentNode, null); assert.equal(env.api.state, 'revealed')
    assert.equal(env.doc.documentElement.classList.contains('dbn-lock'), false)
    dispose(env)
  })
}
test('missing intrinsic dimensions retain fail-open immediate wake without retaining a bitmap', () => {
  const env = boot({ breakEffect: true })
  const media = env.doc.getElementById('dbn-saver').firstChild
  media.videoWidth = 0; media.videoHeight = 0
  click(env)
  assert.equal(env.api.state, 'revealed'); assert.equal(media.parentNode, null)
  assert.equal(env.doc.documentElement.classList.contains('dbn-lock'), false)
  env.advance(800); released(env); dispose(env)
})

test('large viewport capture and twenty repeated exits bound canvas memory and leave one idle timer only', () => {
  const env = boot({}, { width: 7680, height: 4320 })
  for (let i = 0; i < 20; i++) {
    click(env)
    const canvas = owned(env, BREAK)
    assert.ok(canvas.width <= 1280 && canvas.height <= 720)
    env.advance(800)
    released(env)
    assert.equal(env.pending(), 1)
    if (i < 19) env.advance(200)
  }
  dispose(env)
})
