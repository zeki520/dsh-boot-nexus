/*
 * The browser orchestrator: gate, arm, play, hand off, rest.
 *
 * It owns no pixels. Every visible thing is done by the stage; every timing
 * decision is delegated to the machine; every clip is drawn by a renderer.
 * This file is the only place that knows the composition, which is why it is
 * also the only place that needs to change when the boot flow changes.
 *
 * Failure policy: fail OPEN, but only at the end. A broken clip, a decode
 * error, a missing pool or a codec the machine refuses all land in `handoff`
 * and the overlay fades out. Nothing in this file removes the layer while the
 * app is still booting underneath it, because that is how the old suite
 * produced a black flash followed by a half-built shell.
 */
var dbnPlayback = { owner: null, savedPlan: null, epoch: 0, pending: null }

function dbnPreviewEnd(win, reason) {
  try {
    if (typeof win.dispatchEvent === 'function' && typeof win.CustomEvent === 'function') {
      win.dispatchEvent(new win.CustomEvent('dbn:preview-end', { detail: { reason: String(reason || 'completed') } }))
    }
  } catch (error) { /* terminal cleanup must survive detached clients */ }
}

function dbnCancelPreview(reason) {
  dbnPlayback.epoch += 1
  if (dbnPlayback.pending) dbnPlayback.pending.cancel(reason || 'cancelled')
}

function dbnPreview(win, doc, previewOptions) {
  var input = previewOptions || {}
  dbnCancelPreview('superseded')
  var epoch = dbnPlayback.epoch
  var saved = dbnPlayback.savedPlan || win.__DBN_PLAN__ || (win.__BOOT_NEXUS__ && win.__BOOT_NEXUS__.plan)
  var controller = win.AbortController ? new win.AbortController() : null
  return new Promise(function (resolve) {
    var settled = false
    var timer = null
    function finish(result) {
      if (settled) return
      settled = true
      if (timer !== null) win.clearTimeout(timer)
      if (dbnPlayback.pending && dbnPlayback.pending.epoch === epoch) dbnPlayback.pending = null
      win.removeEventListener('pagehide', onPageHide)
      resolve(result)
      if (!result.started && result.reason !== 'superseded') dbnPreviewEnd(win, result.reason)
    }
    dbnPlayback.pending = { epoch: epoch, cancel: function (reason) {
      if (controller) { try { controller.abort() } catch (error) {} }
      finish({ started: false, reason: reason })
    } }
    function onPageHide() {
      if (dbnPlayback.pending && dbnPlayback.pending.epoch === epoch) dbnPlayback.pending.cancel('pagehide')
    }
    win.addEventListener('pagehide', onPageHide)
    timer = win.setTimeout(function () {
      if (dbnPlayback.pending && dbnPlayback.pending.epoch === epoch) dbnPlayback.pending.cancel('preview-timeout')
    }, 10000)
    function start(nextPlan) {
      if (settled || epoch !== dbnPlayback.epoch) return
      if (doc.hidden === true || doc.visibilityState === 'hidden') { finish({ started: false, reason: 'page-hidden' }); return }
      if (!nextPlan || !nextPlan.boot || !nextPlan.saver || !nextPlan.media) throw new Error('Invalid preview plan')
      nextPlan = JSON.parse(JSON.stringify(nextPlan))
      if (input.engine === '550c' && nextPlan.engine550c) {
        nextPlan.choice = '550c'
        nextPlan.engine550c.preview = input.preview
        nextPlan.acts = [{ kind: '550c', engine: nextPlan.engine550c }]
        nextPlan.boot.maxMs = Math.max(Number(nextPlan.boot.maxMs) || 0, 181000)
      }
      if (dbnPlayback.owner) dbnPlayback.owner.release(true)
      var next = dbnBootMain(win, doc, { force: true, plan: nextPlan, ephemeral: true,
        savedPlan: saved, engineSettings: input.engineSettings ? JSON.parse(JSON.stringify(input.engineSettings)) : null })
      if (!next || typeof next.clientReady !== 'function') { finish({ started: false, reason: next && next.skipped || 'preview-start-failed' }); return }
      next.clientReady()
      finish({ started: true })
    }
    var request
    try {
      if (input.plan) request = Promise.resolve(input.plan)
      else {
        var hasDraft = Object.prototype.hasOwnProperty.call(input, 'config')
        var requestOptions = { cache: 'no-store' }
        if (controller) requestOptions.signal = controller.signal
        if (hasDraft) {
          requestOptions.method = 'POST'
          requestOptions.headers = { 'Content-Type': 'application/json' }
          requestOptions.body = JSON.stringify({ config: input.config, engine: input.engine, preview: input.preview })
        }
        request = win.fetch((saved && saved.base || DBN.ROUTE_BASE) + (hasDraft ? '/preview' : '/plan.json'), requestOptions)
          .then(function (response) {
            if (!response.ok) throw new Error('Preview HTTP ' + response.status)
            return response.json()
          }).then(function (result) { return hasDraft ? result && result.plan : result })
      }
      request.then(start).catch(function (error) { finish({ started: false, reason: String(error && error.message || error || 'preview-failed') }) })
    } catch (error) { finish({ started: false, reason: String(error && error.message || error || 'preview-failed') }) }
  })
}

function dbnBootMain(win, doc, options) {
  options = options || {}
  var plan = options.plan || win.__DBN_PLAN__
  if (!plan || typeof plan !== 'object') return { skipped: 'no-plan' }
  if (win.__BOOT_NEXUS__ && options.force !== true) return { skipped: 'already-running' }
  if (plan.enabled === false && options.ephemeral !== true) return { skipped: 'disabled' }
  if (options.ephemeral !== true) dbnPlayback.savedPlan = plan

  var search = ''
  try { search = String((win.location && win.location.search) || '') } catch (error) { search = '' }
  var queryMode = ''
  var match = /[?&]dbn=([^&]+)/.exec(search)
  if (match) {
    try { queryMode = decodeURIComponent(match[1]) } catch (error) { queryMode = match[1] }
  }
  if (queryMode === 'off') return { skipped: 'query-off' }
  if (queryMode === 'diag' && plan.advanced) plan.advanced.diag = true
  var force = options.force === true || queryMode === 'preview' || queryMode === 'force'

  /*
   * A desktop webview's sessionStorage survives an app restart in some Electron
   * configurations. Key the "already played" marker by the host-side apply
   * session instead, so a fresh process always gets a fresh boot. Older builds
   * wrote the bare key; keep reading it as a fallback.
   */
  var sessionKey = plan.sessionId
    ? DBN.STORAGE_SESSION + ':' + String(plan.sessionId)
    : DBN.STORAGE_SESSION

  var day = ''
  try {
    var today = new Date(Date.now())
    if (!isNaN(today.getTime())) day = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2)
  } catch (error) { day = '' }

  var pageHidden = doc.hidden === true || doc.visibilityState === 'hidden'
  var bootSkipped = pageHidden ? 'hidden' : options.resident === true ? 'resident' : ''
  if (!force && !bootSkipped) {
    try {
      if (plan.boot.mode === 'session' && win.sessionStorage.getItem(sessionKey) === '1') {
        bootSkipped = 'played-session'
      }
      if (plan.boot.mode === 'daily' && win.localStorage.getItem(DBN.STORAGE_DAY) === day) {
        bootSkipped = 'played-day'
      }
    } catch (error) { /* storage unavailable: showing the boot is the safer default */ }
  }

  var clock = dbnCreateClock(win)
  var stage = dbnCreateStage({ doc: doc, win: win, clock: clock, plan: plan })
  var ambient = dbnCreateAmbient({ doc: doc, win: win, clock: clock, plan: plan })
  var machine = dbnCreateBootMachine({
    /*
     * A hidden or occluded Electron window can pause requestAnimationFrame
     * indefinitely. The old runtime armed through `clock.frame(startBoot)`, so
     * on such a window the first frame never ran, the 4 s arm deadline expired,
     * and the machine fail-opened to `revealed` before the user ever saw it.
     * Start through a timer instead; rAF is still available for paint work.
     */
    deadlines: { armMs: 8000, handoffMs: 4000, hardCapMs: plan.boot.maxMs || 30000 }
  })
  var media = dbnCreateMediaHost(doc, clock, plan)
  var listeners = []
  var shown = false
  var renderer = null
  var saverRenderer = null
  var saverRotateCancel = null
  var hintCancel = null
  var saverIdleCancel = null
  var tickCancel = null
  var activityOff = null
  var disposed = false
  var history = []
  var lastError = null

  function log(line) {
    var text = String(line)
    history.push(text)
    if (history.length > 60) history.shift()
    try { stage.diag(text) } catch (error) { /* diagnostics must never break the boot */ }
    if (plan.advanced && plan.advanced.trace) {
      try { if (win.console && win.console.log) win.console.log('[dbn] ' + text) } catch (error) { /* no console */ }
    }
  }

  function emit(event) {
    var copy = listeners.slice()
    for (var i = 0; i < copy.length; i++) {
      try { copy[i](event) } catch (error) {
        try { if (win.console && win.console.error) win.console.error('[dbn] listener failed', error) } catch (ignored) { /* no console */ }
      }
    }
  }

  function phaseEvent(phase) {
    emit({ type: 'phase', phase: phase, state: machine.state, failed: machine.failed })
  }

  function stopSaver() {
    try { ambient.stopPointer() } catch (error) { /* optional decoration already gone */ }
    if (saverRotateCancel) { saverRotateCancel(); saverRotateCancel = null }
    if (saverRenderer) {
      try { saverRenderer.dispose() } catch (error) { /* one element, one failure */ }
      saverRenderer = null
    }
    try { stage.clearSaver() } catch (error) { /* stage already gone */ }
  }

  function armSaverIdle() {
    if (saverIdleCancel) { saverIdleCancel(); saverIdleCancel = null }
    if (!plan.saver.enabled || disposed || pageHidden || machine.state !== 'revealed') return
    saverIdleCancel = clock.after(plan.saver.idleMs, function () {
      saverIdleCancel = null
      /* Read the chat UI marker at the last moment, not at boot. Holding rows
         are complete; missing/changed DOM APIs must not disable the saver. */
      var turnRunning = false
      try { turnRunning = doc.querySelector('[data-chat-running]:not([data-holding])') !== null } catch (error) { /* fail open */ }
      if (turnRunning) {
        log('saver-blocked:turn-running')
        armSaverIdle()
        return
      }
      machine.send('saver', Date.now())
    })
  }

  function nextSaver() {
    if (disposed || !plan.saver.enabled) {
      machine.send('wake', Date.now())
      return
    }
    var entry = dbnPickMedia(plan, 'savers')
    if (!entry) {
      log('saver: no media')
      machine.send('wake', Date.now())
      return
    }
    if (saverRenderer) {
      try { saverRenderer.dispose() } catch (error) { /* next one */ }
      saverRenderer = null
    }
    saverRenderer = media.create(entry, {
      blob: true,
      sound: plan.saver.sound,
      volume: plan.saver.volume,
      holdMs: plan.saver.rotateMs || 60000,
      loop: true,
      onEnd: function () {
        if (disposed) return
        if (plan.saver.rotateMs > 0) nextSaver()
        else if (saverRenderer) saverRenderer.start()
      },
      onError: function (error) {
        lastError = String((error && error.message) || error || 'saver failed')
        log('saver-failed ' + lastError)
        machine.send('wake', Date.now())
      },
      onBlocked: function (error) {
        log('saver-blocked ' + String((error && error.message) || error || 'autoplay'))
      },
      onDiag: log
    })
    stage.setSaverMedia(saverRenderer)
    saverRenderer.start()
    log('saver ' + entry.id)
    if (plan.saver.rotateMs > 0) {
      if (saverRotateCancel) saverRotateCancel()
      saverRotateCancel = clock.after(plan.saver.rotateMs, nextSaver)
    }
  }

  function onSaver() {
    if (disposed) return
    try { stage.enterSaver() } catch (error) { log('saver-stage-failed') ; machine.send('wake', Date.now()); return }
    try { ambient.startPointer(stage.getRoot()) } catch (error) { log('saver-pointer-failed') }
    phaseEvent('saver')
    log('saver: enter')
    nextSaver()
  }

  function onRevealed(why) {
    if (disposed) return
    if (tickCancel) { tickCancel(); tickCancel = null }
    if (options.ephemeral === true) {
      var saved = options.savedPlan || dbnPlayback.savedPlan
      release(true)
      if (saved && saved.enabled !== false) dbnBootMain(win, doc, { force: true, plan: saved, resident: true })
      dbnPreviewEnd(win, pageHidden ? 'page-hidden' : lastError || why || 'completed')
      return
    }
    if (hintCancel) { hintCancel(); hintCancel = null }
    if (stage.getRoot()) { try { stage.hint(false) } catch (error) { /* stage gone */ } }
    if (renderer) {
      try { renderer.dispose() } catch (error) { /* element already detached */ }
      renderer = null
    }
    try { media.stop() } catch (error) { /* already stopped */ }
    try { stage.clearSaver() } catch (error) { /* stage gone */ }
    try { stage.clearStage() } catch (error) { /* stage gone */ }
    if (stage.getRoot()) { try { stage.caption('') } catch (error) { /* stage gone */ } }
    try {
      /*
       * An empty pool reaches `revealed` through the fail-open path. That is a
       * successful handoff, but nothing was shown, so it must not burn the
       * session: the next launch should still try.
       */
      if (shown && !options.ephemeral && !machine.failed && plan.boot.mode === 'session') win.sessionStorage.setItem(sessionKey, '1')
      if (shown && !options.ephemeral && !machine.failed && plan.boot.mode === 'daily' && day) win.localStorage.setItem(DBN.STORAGE_DAY, day)
    } catch (error) { /* private mode: not fatal */ }
    log('revealed:' + why)
    phaseEvent('revealed')
    armSaverIdle()
  }

  function beginHandoff() {
    if (hintCancel) { hintCancel(); hintCancel = null }
    try { stage.hint(false) } catch (error) { /* stage gone */ }
    var fade = pageHidden || machine.failed ? 0 : plan.boot.fadeMs
    log('handoff' + (machine.failed ? ' (failed)' : ''))
    try {
      stage.reveal(fade, function () {
        if (!disposed) machine.send('reveal', Date.now())
      })
    } catch (error) {
      log('reveal-failed ' + (error && error.message ? error.message : 'unknown'))
      if (!disposed) machine.send('reveal', Date.now())
    }
    phaseEvent('handoff')
  }

  var acts = []
  var actIndex = 0

  function finishActs() {
    if (disposed) return
    machine.send('clip-done', Date.now())
  }

  function nextAct() {
    if (disposed) return
    startAct(actIndex + 1)
  }

  function startAct(index) {
    if (disposed || machine.state !== 'playing') return
    actIndex = index
    if (index >= acts.length) {
      finishActs()
      return
    }
    var act = acts[index]
    if (act && act.kind === '550c' && act.engine) {
      shown = true
      renderer = dbnCreate550cRenderer({
        doc: doc, win: win, clock: clock, engine: act.engine,
        ephemeral: options.ephemeral === true, engineSettings: options.engineSettings,
        onDone: function () {
          if (disposed) return
          if (renderer) renderer.dispose()
          renderer = null
          finishActs()
        },
        onError: function (error) {
          if (disposed) return
          lastError = String(error && error.message || error || '550c failed')
          log('550c-failed ' + lastError)
          if (renderer) renderer.dispose()
          renderer = null
          machine.send('fail', Date.now())
        },
        onBlocked: function (error) { log(String(error && error.message || error)) },
        onDiag: log
      })
      stage.setMedia(renderer)
      renderer.start()
      return
    }
    if (act && act.kind === 'suite' && act.suite && typeof dbnCreateSuiteRenderer === 'function') {
      shown = true
      renderer = dbnCreateSuiteRenderer({
        doc: doc,
        win: win,
        clock: clock,
        suite: act.suite,
        onDone: function () {
          if (disposed) return
          if (renderer) { try { renderer.dispose() } catch (error) { /* detached */ } }
          renderer = null
          finishActs()
        },
        onError: function (error) {
          lastError = String((error && error.message) || error || 'suite failed')
          log('suite-failed ' + lastError)
          if (renderer) { try { renderer.dispose() } catch (e2) { /* detached */ } }
          renderer = null
          machine.send('fail', Date.now())
        },
        onBlocked: function (error) {
          log('suite-audio-blocked ' + String((error && error.message) || error || 'autoplay'))
        },
        onDiag: log,
      })
      stage.setMedia(renderer)
      renderer.start()
      log('suite ' + String(act.suite.act1Id || '') + (act.suite.act2Id ? ' + ' + act.suite.act2Id : ''))
      return
    }
    if (act && act.kind === 'scene' && act.scene && typeof dbnCreateSceneRenderer === 'function') {
      shown = true
      renderer = dbnCreateSceneRenderer({
        doc: doc,
        win: win,
        clock: clock,
        scene: act.scene,
        onDone: function () {
          if (disposed) return
          if (renderer) { try { renderer.dispose() } catch (error) { /* detached */ } }
          renderer = null
          nextAct()
        },
        onError: function (error) {
          log('scene-failed ' + String((error && error.message) || error || 'scene'))
          if (renderer) { try { renderer.dispose() } catch (e2) { /* detached */ } }
          renderer = null
          nextAct()
        },
      })
      stage.setMedia(renderer)
      renderer.start()
      log('scene ' + String(act.id || act.scene.id || 'suite'))
      return
    }

    var entry = dbnPickMedia(plan, 'clips')
    if (!entry) {
      log('clip: none')
      nextAct()
      return
    }
    shown = true
    var hold = plan.boot.holdMs || 0
    renderer = media.create(entry, {
      blob: true,
      sound: plan.boot.sound,
      volume: plan.boot.volume,
      holdMs: 6000,
      onEnd: function () {
        if (disposed) return
        var advance = function () {
          if (disposed) return
          if (renderer) { try { renderer.dispose() } catch (error) { /* detached */ } }
          renderer = null
          nextAct()
        }
        if (hold > 0) clock.after(hold, advance)
        else advance()
      },
      onError: function (error) {
        lastError = String((error && error.message) || error || 'clip failed')
        log('clip-failed ' + lastError)
        machine.send('fail', Date.now())
      },
      onBlocked: function (error) {
        log('clip-blocked ' + String((error && error.message) || error || 'autoplay'))
        clock.after(1200, function () {
          if (!disposed && machine.state === 'playing') {
            if (renderer) { try { renderer.dispose() } catch (e2) { /* detached */ } }
            renderer = null
            nextAct()
          }
        })
      },
      onDiag: log
    })
    stage.setMedia(renderer)
    renderer.start()
    log('clip ' + entry.id + ' (' + entry.mime + ')')
  }

  function startBoot() {
    if (disposed || machine.state !== 'arming') return
    machine.send('start', Date.now())
    if (plan.choice === '550c' && (!Array.isArray(plan.acts) || !plan.acts.some(function (act) { return act && act.kind === '550c' && act.engine }))) {
      lastError = '550c engine missing from the selected plan'
      machine.send('fail', Date.now())
      return
    }
    acts = (Array.isArray(plan.acts) && plan.acts.length)
      ? plan.acts
      : [{ kind: 'pool', pool: 'clips' }]
    startAct(0)
    if (plan.boot.showHint) {
      hintCancel = clock.after(plan.boot.hintAfterMs, function () {
        hintCancel = null
        if (!disposed && machine.state === 'playing') stage.hint(true)
      })
    }
  }

  function wakeFromSaver(event) {
    if (disposed || machine.state !== 'saver') return
    log('wake:' + ((event && event.type) || 'input'))
    if (event && (event.type === 'pointerdown' || event.type === 'keydown' || event.type === 'touchstart')) {
      try { ambient.breakSaver(saverRenderer && saverRenderer.el, event) } catch (error) { log('saver-break-failed') }
    }
    machine.send('wake', Date.now())
  }

  function onActivity(event) {
    if (disposed) return
    if (machine.state === 'saver') {
      if (event && event.type === 'pointermove' && ambient.pointerMove(event)) return
      wakeFromSaver(event)
      return
    }
    if (machine.state === 'revealed') armSaverIdle()
    if ((machine.state === 'arming' || machine.state === 'playing') &&
        event && event.key === 'Escape') {
      machine.send('skip', Date.now())
    }
  }

  function onVisibility() {
    if (disposed) return
    pageHidden = doc.hidden === true || doc.visibilityState === 'hidden'
    try { ambient.setVisible(!pageHidden) } catch (error) { log('ambient-visibility-failed') }
    if (!pageHidden) { armSaverIdle(); return }
    if (dbnPlayback.pending) dbnCancelPreview('page-hidden')
    armSaverIdle()
    if (machine.state === 'saver') machine.send('wake', Date.now())
    else if (machine.state === 'arming' || machine.state === 'playing' || machine.state === 'handoff') {
      shown = false
      if (renderer) { try { renderer.dispose() } catch (error) {} renderer = null }
      if (machine.state === 'handoff') stage.reveal(0, function () { machine.send('reveal', Date.now()) })
      else machine.send('skip', Date.now())
    }
  }

  function onPageHide() { release(false) }

  machine.on(function (event) {
    if (event.type !== 'transition') return
    log(event.from + '>' + event.to + ':' + event.why)
    if (event.from === 'saver') {
      stopSaver()
      try { stage.exitSaver() } catch (error) { /* stage gone */ }
    }
    if (event.to === 'playing') phaseEvent('playing')
    if (event.to === 'handoff') beginHandoff()
    if (event.to === 'revealed') onRevealed(event.why)
    if (event.to === 'saver') onSaver()
  })

  function release(transferring) {
    if (disposed) return
    if (!transferring) dbnCancelPreview('disposed')
    disposed = true
    if (hintCancel) { hintCancel(); hintCancel = null }
    if (saverIdleCancel) { saverIdleCancel(); saverIdleCancel = null }
    stopSaver()
    if (renderer) {
      try { renderer.dispose() } catch (error) { log('renderer-dispose-failed ' + String(error)) }
      renderer = null
    }
    try { machine.send('dispose', Date.now()) } catch (error) { /* already terminal */ }
    try { media.stop() } catch (error) { /* already stopped */ }
    if (activityOff) { activityOff(); activityOff = null }
    try { ambient.dispose() } catch (error) { /* already detached */ }
    try { stage.dispose() } catch (error) { /* already detached */ }
    try { clock.dispose() } catch (error) { /* already cleared */ }
    if (win.__BOOT_NEXUS__ === api) {
      try { delete win.__BOOT_NEXUS__ } catch (error) { win.__BOOT_NEXUS__ = undefined }
    }
    emit({ type: 'disposed' })
    listeners.length = 0
    if (dbnPlayback.owner && dbnPlayback.owner.api === api) dbnPlayback.owner = null
    if (options.ephemeral === true && !transferring) dbnPreviewEnd(win, 'disposed')
  }

  var api = {
    version: DBN.VERSION,
    skipped: bootSkipped || undefined,
    get state() { return machine.state },
    get phase() { return stage.phase },
    get failed() { return machine.failed },
    get error() { return lastError || '' },
    get logs() { return history.slice() },
    get plan() { return plan },
    clientReady: function () {
      if (disposed) return
      log('client-ready')
      machine.send('client-ready', Date.now())
    },
    fail: function (error) {
      if (disposed) return
      lastError = String((error && error.message) || error || 'fail')
      log('fail ' + lastError)
      machine.send('fail', Date.now())
    },
    skip: function () {
      if (disposed) return
      machine.send('skip', Date.now())
    },
    preview: function (previewOptions) {
      if (disposed) return Promise.resolve({ started: false, reason: 'disposed' })
      return dbnPreview(win, doc, previewOptions)
    },
    on: function (listener) {
      if (typeof listener !== 'function') return function () {}
      listeners.push(listener)
      return function off() {
        var index = listeners.indexOf(listener)
        if (index >= 0) listeners.splice(index, 1)
      }
    },
    dispose: function () { release(false) }
  }
  dbnPlayback.owner = { api: api, release: release }
  win.__BOOT_NEXUS__ = api
  try {
    if (typeof win.dispatchEvent === 'function' && typeof win.CustomEvent === 'function') {
      win.dispatchEvent(new win.CustomEvent('dbn:ready', { detail: api }))
    }
  } catch (error) { /* the client also checks the global directly */ }

  try {
    try { ambient.setVisible(!pageHidden) } catch (error) { log('ambient-start-failed') }
    if (bootSkipped) machine.send('rest', Date.now())
    else {
    machine.send('arm', Date.now())
    stage.ensure()
    stage.lock()
    stage.setPhase(DBN.PHASE.ARMING)
    stage.caption('')
    log('armed ' + DBN.VERSION + ' mode=' + plan.boot.mode)
    clock.after(0, startBoot)
    tickCancel = clock.every(250, function () { machine.send('tick', Date.now()) })

    var offSkip = stage.addSkipListener(function () { api.skip() })
    var offRoot = stage.addRootClickListener(function () {
      if (plan.boot.trigger === 'click' || plan.boot.clickToEnter) api.skip()
    })
    }
    var offJump = function () { if (offSkip) offSkip(); if (offRoot) offRoot() }

    var activityEvents = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']
    var activityHandlers = []
    for (var i = 0; i < activityEvents.length; i++) {
      (function (name) {
        var handler = function (event) { onActivity(event) }
        var optionsArg = name === 'keydown' ? true : { passive: true, capture: true }
        doc.addEventListener(name, handler, optionsArg)
        activityHandlers.push(function () {
          doc.removeEventListener(name, handler, optionsArg)
        })
      })(activityEvents[i])
    }
    doc.addEventListener('visibilitychange', onVisibility)
    win.addEventListener('pagehide', onPageHide)
    activityOff = function () {
      doc.removeEventListener('visibilitychange', onVisibility)
      win.removeEventListener('pagehide', onPageHide)
      offJump()
      for (var j = 0; j < activityHandlers.length; j++) activityHandlers[j]()
    }
  } catch (error) {
    lastError = String((error && error.message) || error || 'arm failed')
    try { if (win.console && win.console.error) win.console.error('[dbn] arm failed', error) } catch (ignored) { /* no console */ }
    try { api.dispose() } catch (ignored) { /* best effort */ }
    return { skipped: 'arm-error', error: lastError }
  }

  return api
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (window.__DBN_TEST__) {
    window.__DBN_INTERNALS__ = {
      DBN: DBN,
      dbnBootMain: dbnBootMain,
      dbnCreateBootMachine: dbnCreateBootMachine,
      dbnCreateClock: dbnCreateClock,
      dbnCreateStage: dbnCreateStage,
      dbnCreateMediaHost: dbnCreateMediaHost,
      dbnCreateSceneRenderer: dbnCreateSceneRenderer,
      dbnCreateSuiteRenderer: dbnCreateSuiteRenderer,
      dbnCreate550cRenderer: dbnCreate550cRenderer,
      dbnPickMedia: dbnPickMedia
    }
  }
  window.__DBN_PREVIEW__ = function (options) { return dbnPreview(window, document, options) }
  // Explicit previews can rebuild after session/daily skips or client disposal.
  window.__DBN_START__ = function (plan) {
    var current = window.__BOOT_NEXUS__
    if (current && typeof current.dispose === 'function') current.dispose()
    var next = dbnBootMain(window, document, { force: true, plan: plan, ephemeral: true, savedPlan: dbnPlayback.savedPlan || window.__DBN_PLAN__ })
    if (next && typeof next.clientReady === 'function') next.clientReady()
    return next
  }
  var manual = document.currentScript && document.currentScript.getAttribute('data-dbn-manual') === 'true'
  if (!manual && !window.__BOOT_NEXUS__) {
    try {
      dbnBootMain(window, document)
    } catch (error) {
      try { if (window.console && window.console.error) window.console.error('[dbn] boot failed', error) } catch (ignored) { /* no console */ }
    }
  }
}
