/* 550C owns an isolated browser realm. Destroying it stops its complete upstream
   timeline, nested UEG frame, audio, observers and timers. No media stubs. */
function dbnCreate550cRenderer(options) {
  var doc = options.doc
  var win = options.win
  var clock = options.clock
  var engine = options.engine || {}
  var el = doc.createElement('iframe')
  var disposed = false
  var finished = false
  var started = false
  var ready = false
  var readyCancel = null
  var deadlineCancel = null
  var captionStyle = null
  var expectedOrigin = String(win.location && win.location.origin || '')
  el.className = 'dbn-550c-frame'
  el.setAttribute('title', '550C / UEG 启动动画')
  el.setAttribute('allow', 'autoplay; fullscreen')
  el.setAttribute('scrolling', 'no')
  el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#000'

  function cancelTimers() {
    if (readyCancel) { readyCancel(); readyCancel = null }
    if (deadlineCancel) { deadlineCancel(); deadlineCancel = null }
  }
  function restoreCaption() {
    if (captionStyle && captionStyle.parentNode) captionStyle.parentNode.removeChild(captionStyle)
    captionStyle = null
  }
  function finish(error) {
    if (disposed || finished) return
    finished = true
    cancelTimers()
    if (error) options.onError(error)
    else options.onDone()
  }
  function onMessage(event) {
    if (disposed || finished || !event || event.source !== el.contentWindow) return
    if (!expectedOrigin || event.origin !== expectedOrigin) return
    var data = event.data
    if (!data || data.ns !== 'dbn-550c' || data.v !== 1 || data.nonce !== engine.nonce) return
    if (data.type === 'ready') {
      if (ready) return
      ready = true
      if (readyCancel) { readyCancel(); readyCancel = null }
      var symbol = data.detail && data.detail.captionSymbol
      var root = doc.documentElement
      if (root && root.dataset && root.dataset.platform === 'win32' &&
          typeof symbol === 'string' && /^#[0-9a-f]{3,8}$/i.test(symbol) && doc.head) {
        captionStyle = doc.createElement('style')
        captionStyle.setAttribute('data-dbn-550c-caption', '')
        captionStyle.textContent = 'body>span[style*="dsw-specific-sidebar-fill"]{background-color:transparent !important;color:' + symbol + ' !important}'
        doc.head.appendChild(captionStyle)
      }
      if (options.onDiag) options.onDiag('550c ready')
    } else if (data.type === 'done') {
      finish(null)
    } else if (data.type === 'error') {
      finish(new Error(String(data.detail && data.detail.message || data.detail || '550c engine failed')) )
    } else if (data.type === 'audio-blocked' && options.onBlocked) {
      options.onBlocked(new Error('550c audio blocked'))
    }
  }
  function onLoad() {
    if (disposed || finished || !expectedOrigin || !el.contentWindow) return
    try { el.contentWindow.postMessage({ ns: 'dbn-550c', v: 1, nonce: engine.nonce, type: 'init',
      detail: { ephemeral: options.ephemeral === true, engineSettings: options.engineSettings || null, audioMix: engine.audioMix || null } }, expectedOrigin) }
    catch (error) { finish(error) }
  }
  function onLoadError() { finish(new Error('550c frame failed to load')) }
  return {
    kind: '550c',
    el: el,
    start: function () {
      if (started || disposed) return
      started = true
      win.addEventListener('message', onMessage)
      el.addEventListener('error', onLoadError)
      el.addEventListener('load', onLoad)
      readyCancel = clock.after(10000, function () { finish(new Error('550c ready timeout')) })
      deadlineCancel = clock.after(Math.max(10000, Number(engine.timeoutMs) || 180000), function () {
        finish(new Error('550c show timeout'))
      })
      var url = String(engine.url || engine.base + '/frame')
      if (options.ephemeral === true) url += (url.indexOf('?') >= 0 ? '&' : '?') + 'ephemeral=1'
      if (engine.preview === 'splash' || engine.preview === 'ueg') {
        url += (url.indexOf('?') >= 0 ? '&' : '?') + 'preview=' + engine.preview
      }
      el.src = url
    },
    dispose: function () {
      if (disposed) return
      disposed = true
      cancelTimers()
      restoreCaption()
      win.removeEventListener('message', onMessage)
      el.removeEventListener('error', onLoadError)
      el.removeEventListener('load', onLoad)
      el.src = 'about:blank'
      if (el.parentNode) el.parentNode.removeChild(el)
    }
  }
}
