/* Owned ambient visuals only. Host surfaces, tokens and native engine media stay untouched.
 * A negative-z wallpaper is visible through transparent host surfaces; it does not
 * promise the old Suite's global chat/background recoloring. Pointer work is bounded
 * and parks after input stops. One playback session owns every node and frame here.
 */
function dbnCreateAmbient(options) {
  var doc = options.doc
  var win = options.win
  var clock = options.clock
  var plan = options.plan
  var visible = false
  var disposed = false
  var wallpaper = null
  var image = null
  var imageOff = null
  var pointerRoot = null
  var pointer = null
  var effect = null
  var motion = null
  var motionOff = null
  var frameCancel = null
  var point = null
  var marks = []
  var saverHint = null
  var tear = null
  var snapshot = null
  var breakFrame = null
  var breakDeadline = null
  var breakMotionOff = null

  function remove(node) { if (node && node.parentNode) node.parentNode.removeChild(node) }
  function style(node, values) {
    Object.keys(values).forEach(function (key) { node.style[key] = values[key] })
  }
  function releaseImage() {
    if (imageOff) { imageOff(); imageOff = null }
    if (image) { image.removeAttribute('src'); remove(image); image = null }
  }
  function clearWallpaper() {
    releaseImage()
    remove(wallpaper)
    wallpaper = null
  }
  function setVisible(on) {
    visible = !!on && !disposed
    if (!visible) { stopPointer(); clearBreak(); clearWallpaper(); return }
    var config = plan.wallpaper || {}
    if (wallpaper || config.enabled !== true) return
    var opacity = Number(config.opacity)
    if (!Number.isFinite(opacity)) opacity = 1
    wallpaper = doc.createElement('div')
    wallpaper.id = 'dbn-wallpaper'
    wallpaper.setAttribute('aria-hidden', 'true')
    style(wallpaper, { position: 'fixed', inset: '0', zIndex: '-1', pointerEvents: 'none',
      overflow: 'hidden', contain: 'strict', backgroundColor: String(config.color || 'transparent'),
      opacity: String(Math.max(0, Math.min(1, opacity))) })
    var source = String(config.image || '').trim()
    if (source && !/^(?:javascript|vbscript|file):/i.test(source) && !/^data:(?!image\/)/i.test(source)) {
      image = doc.createElement('img')
      image.setAttribute('alt', '')
      image.setAttribute('referrerpolicy', 'no-referrer')
      image.setAttribute('decoding', 'async')
      image.setAttribute('draggable', 'false')
      style(image, { position: 'absolute', inset: '0', width: '100%', height: '100%',
        objectFit: 'cover', objectPosition: 'center', pointerEvents: 'none' })
      var ownedImage = image
      function onError() { if (image === ownedImage) releaseImage() }
      image.addEventListener('error', onError)
      imageOff = function () { ownedImage.removeEventListener('error', onError) }
      wallpaper.appendChild(image)
      image.setAttribute('src', source)
    }
    doc.documentElement.appendChild(wallpaper)
  }

  function clearMarks() {
    for (var i = 0; i < marks.length; i++) remove(marks[i].el)
    marks.length = 0
  }
  function clearPointer() {
    if (frameCancel) { frameCancel(); frameCancel = null }
    point = null
    clearMarks()
    remove(pointer)
    pointer = null
  }
  function reducedMotion() {
    var setting = plan.boot && plan.boot.reducedMotion
    if (setting === 'on') return true
    if (setting === 'off') return false
    if (motion) return motion.matches === true
    try { return !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches) } catch (error) { return false }
  }
  function syncPointer() {
    clearPointer()
    if (!visible || disposed || !pointerRoot || reducedMotion()) return
    pointer = doc.createElement('div')
    pointer.id = 'dbn-pointer-effects'
    pointer.setAttribute('aria-hidden', 'true')
    pointer.setAttribute('data-effect', effect)
    style(pointer, { position: 'absolute', inset: '0', overflow: 'hidden',
      pointerEvents: 'none', zIndex: '5', contain: 'strict' })
    pointerRoot.appendChild(pointer)
  }
  function stopPointer() {
    clearPointer()
    remove(saverHint)
    saverHint = null
    if (motionOff) { motionOff(); motionOff = null }
    motion = null
    pointerRoot = null
    effect = null
  }
  function startPointer(root) {
    stopPointer()
    clearBreak()
    if (!visible || disposed || !root) return
    if (plan.saver && plan.saver.hint === true) {
      saverHint = doc.createElement('div')
      saverHint.id = 'dbn-saver-hint'
      saverHint.textContent = '点击或按任意键继续'
      style(saverHint, { position: 'absolute', left: '50%', bottom: '24px',
        transform: 'translateX(-50%)', padding: '8px 14px', borderRadius: '18px',
        backgroundColor: 'rgba(0,0,0,.65)', color: '#fff', font: '12px system-ui,sans-serif',
        pointerEvents: 'none', zIndex: '6', whiteSpace: 'nowrap' })
      root.appendChild(saverHint)
    }
    var setting = plan.saver && plan.saver.pointerEffect
    if (setting === 'random') setting = ['ripples', 'attract', 'lens'][Math.floor(Math.random() * 3)]
    if (setting !== 'ripples' && setting !== 'attract' && setting !== 'lens') return
    if (!visible || disposed || !root) return
    pointerRoot = root
    effect = setting
    if (!plan.boot || plan.boot.reducedMotion !== 'on' && plan.boot.reducedMotion !== 'off') {
      try {
        motion = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null
        if (motion && typeof motion.addEventListener === 'function') {
          motion.addEventListener('change', syncPointer)
          motionOff = function () { motion.removeEventListener('change', syncPointer) }
        } else if (motion && typeof motion.addListener === 'function') {
          motion.addListener(syncPointer)
          motionOff = function () { motion.removeListener(syncPointer) }
        }
      } catch (error) { motion = null }
    }
    syncPointer()
  }
  function schedule() {
    if (frameCancel || !pointer || disposed || !visible) return
    frameCancel = clock.frame(function () { frameCancel = null; paint(Date.now()) })
  }
  function addMark(x, y, now, index) {
    while (marks.length >= 12) remove(marks.shift().el)
    var node = doc.createElement('div')
    var radius = effect === 'lens' ? 48 : effect === 'attract' ? 2 : 6
    style(node, { position: 'absolute', left: '0', top: '0', width: radius * 2 + 'px',
      height: radius * 2 + 'px', marginLeft: -radius + 'px', marginTop: -radius + 'px',
      borderRadius: '50%', pointerEvents: 'none', boxSizing: 'border-box' })
    if (effect === 'attract') {
      node.style.backgroundColor = 'rgba(175,216,255,.9)'
      node.style.boxShadow = '0 0 9px rgba(132,196,255,.5)'
    } else {
      node.style.border = '1px solid rgba(175,216,255,.75)'
      node.style.boxShadow = 'inset 0 0 12px rgba(155,205,255,.15),0 0 12px rgba(155,205,255,.12)'
      if (effect === 'lens') {
        node.style.backdropFilter = 'blur(1px) saturate(1.3) brightness(1.2)'
        node.style.webkitBackdropFilter = node.style.backdropFilter
      }
    }
    pointer.appendChild(node)
    marks.push({ el: node, x: x, y: y, at: now, angle: index * Math.PI / 3, radius: index ? 48 + index * 9 : 0 })
  }
  function paint(now) {
    if (!pointer || disposed || !visible) return
    if (point) {
      if (effect === 'lens') clearMarks()
      var count = effect === 'attract' ? 6 : 1
      for (var j = 0; j < count; j++) addMark(point.x, point.y, now, j)
      point = null
    }
    for (var i = marks.length - 1; i >= 0; i--) {
      var mark = marks[i]
      var progress = Math.min(1, Math.max(0, (now - mark.at) / 700))
      if (progress >= 1) { remove(mark.el); marks.splice(i, 1); continue }
      var x = mark.x
      var y = mark.y
      var scale = 1
      if (effect === 'ripples') scale = 1 + progress * 7
      else if (effect === 'attract') {
        var distance = mark.radius * (1 - progress) * (1 - progress)
        x += Math.cos(mark.angle + progress * 2) * distance
        y += Math.sin(mark.angle + progress * 2) * distance
      }
      mark.el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')'
      mark.el.style.opacity = String((1 - progress) * 0.8)
    }
    if (marks.length) schedule()
  }
  function pointerMove(event) {
    if (!pointer || disposed || !visible || !event || event.pointerType === 'touch' ||
        typeof event.clientX !== 'number' || !Number.isFinite(event.clientX) ||
        typeof event.clientY !== 'number' || !Number.isFinite(event.clientY)) return false
    point = { x: event.clientX, y: event.clientY }
    schedule()
    return true
  }
  function clearBreak() {
    if (breakFrame) { breakFrame(); breakFrame = null }
    if (breakDeadline) { breakDeadline(); breakDeadline = null }
    if (breakMotionOff) { breakMotionOff(); breakMotionOff = null }
    if (tear) { remove(tear); tear.width = 0; tear.height = 0; tear = null }
    if (snapshot) { snapshot.width = 0; snapshot.height = 0; snapshot = null }
  }
  function breakSaver(media, event) {
    clearBreak()
    if (disposed || !visible || !media || !plan.saver || plan.saver.breakEffect !== true || reducedMotion()) return
    var kind = plan.saver.breakStyle
    if (kind === 'random') kind = ['particles', 'fall', 'glitch'][Math.floor(Math.random() * 3)]
    if (kind !== 'particles' && kind !== 'fall' && kind !== 'glitch') return
    var viewWidth = win.innerWidth || doc.documentElement.clientWidth
    var viewHeight = win.innerHeight || doc.documentElement.clientHeight
    if (!Number.isFinite(viewWidth) || !Number.isFinite(viewHeight) || viewWidth <= 0 || viewHeight <= 0) return
    var scale = Math.min(1, 1280 / viewWidth, 720 / viewHeight)
    var width = Math.max(1, Math.floor(viewWidth * scale))
    var height = Math.max(1, Math.floor(viewHeight * scale))
    try {
      snapshot = doc.createElement('canvas')
      tear = doc.createElement('canvas')
      snapshot.width = tear.width = width
      snapshot.height = tear.height = height
      var capture = snapshot.getContext && snapshot.getContext('2d')
      var context = tear.getContext && tear.getContext('2d')
      if (!capture || !context) { clearBreak(); return }
      /* Capture synchronously while the real media still exists. No readback,
         data URL, duplicated playback element, or new network request is needed. */
      var mediaWidth = media.videoWidth || media.naturalWidth
      var mediaHeight = media.videoHeight || media.naturalHeight
      if (Number.isFinite(mediaWidth) && Number.isFinite(mediaHeight) && mediaWidth > 0 && mediaHeight > 0) {
        var cover = Math.max(viewWidth / mediaWidth, viewHeight / mediaHeight)
        var sourceWidth = viewWidth / cover
        var sourceHeight = viewHeight / cover
        capture.drawImage(media, (mediaWidth - sourceWidth) / 2, (mediaHeight - sourceHeight) / 2,
          sourceWidth, sourceHeight, 0, 0, width, height)
      } else capture.drawImage(media, 0, 0, width, height)
      tear.id = 'dbn-saver-break'
      tear.setAttribute('data-style', kind)
      tear.setAttribute('aria-hidden', 'true')
      style(tear, { position: 'fixed', inset: '0', width: '100%', height: '100%',
        pointerEvents: 'none', zIndex: String(DBN.Z_ROOT + 1) })
      doc.documentElement.appendChild(tear)
      var canvas = tear
      var art = snapshot
      var started = Date.now()
      var originX = event && Number.isFinite(event.clientX) ? event.clientX * scale : width / 2
      var originY = event && Number.isFinite(event.clientY) ? event.clientY * scale : height / 2
      function draw() {
        breakFrame = null
        if (disposed || !visible || tear !== canvas) return
        try {
          var progress = Math.max(0, Math.min(1, (Date.now() - started) / 650))
          if (progress >= 1) { clearBreak(); return }
          context.clearRect(0, 0, width, height)
          context.globalAlpha = 1 - progress
          var columns = kind === 'particles' ? 16 : kind === 'fall' ? 12 : 1
          var rows = kind === 'particles' ? 9 : kind === 'glitch' ? 14 : 1
          var pieceWidth = width / columns
          var pieceHeight = height / rows
          for (var row = 0; row < rows; row++) {
            for (var column = 0; column < columns; column++) {
              var sourceX = column * pieceWidth
              var sourceY = row * pieceHeight
              var x = sourceX
              var y = sourceY
              if (kind === 'particles') {
                x += (sourceX + pieceWidth / 2 - originX) * progress * 1.4
                y += (sourceY + pieceHeight / 2 - originY) * progress + height * progress * progress
              } else if (kind === 'fall') {
                var drop = Math.max(0, progress - column % 4 * 0.05)
                y += drop * drop * height * 1.6
              } else x += Math.sin(progress * 80 + row * 3) * width * 0.15 * progress
              context.drawImage(art, sourceX, sourceY, pieceWidth, pieceHeight,
                x, y, pieceWidth, pieceHeight)
            }
          }
          if (tear === canvas) breakFrame = clock.frame(draw)
        } catch (error) { clearBreak() }
      }
      if (!plan.boot || plan.boot.reducedMotion !== 'off') {
        var preference = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null
        function onMotion() { if (preference && preference.matches) clearBreak() }
        if (preference && typeof preference.addEventListener === 'function') {
          preference.addEventListener('change', onMotion)
          breakMotionOff = function () { preference.removeEventListener('change', onMotion) }
        } else if (preference && typeof preference.addListener === 'function') {
          preference.addListener(onMotion)
          breakMotionOff = function () { preference.removeListener(onMotion) }
        }
      }
      /* A suspended rAF must never retain a bitmap indefinitely. Hiding/disposal
         tears down sooner; this independent wall-clock deadline is the backstop. */
      breakDeadline = clock.after(750, clearBreak)
      breakFrame = clock.frame(draw)
    } catch (error) { clearBreak() }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    visible = false
    stopPointer()
    clearBreak()
    clearWallpaper()
  }
  return { setVisible: setVisible, startPointer: startPointer, stopPointer: stopPointer,
    pointerMove: pointerMove, breakSaver: breakSaver, dispose: dispose }
}
