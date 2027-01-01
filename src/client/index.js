/**
 * dsh-boot-nexus — browser half.
 *
 * Two responsibilities, in this order:
 *   1. Tell the boot runtime that the client bundle is alive. This is what
 *      releases the hand-off gate; without it the screen waits for its hard
 *      deadline and fades late.
 *   2. Contribute one settings card. The card is a convenience: every failure
 *      here is logged and swallowed, because a decorative screen must never
 *      break the client roster.
 *
 * The card talks to the Host route (`/dsh-boot-nexus/config`) rather than the
 * per-entry config form. The Host config file is the only truth; exposing the
 * two host paths (configFile/mediaDir) in a form would recreate the split
 * brain this plugin exists to remove.
 */
window.__ModuleLoader__.load({
  id: 'dsh-boot-nexus',
  factory: function (require) {
    var module = { exports: {} }
    var exports = module.exports

    var React = null
    try { React = require('react') } catch (error) { React = null }

    var ROUTE = '/dsh-boot-nexus'
    var SLOT = 'plugins.item'
    var ENTRY_ID = 'boot-nexus'
    var CARD_KEY = '__DBN_CARD__'
    var announced = false
    var studioSequence = 0
    var STUDIO_ZONES = [['overview', '总览'], ['playback', '播放与编排'], ['visual', '视觉与动效'], ['audio', '音频'], ['identity', '身份与品牌'], ['assets', '素材库'], ['saver', '屏保与壁纸'], ['advanced', '高级与诊断']]
    var SUITE_ZONES = {}
    function ownSuite(zone, keys) { keys.split(' ').forEach(function (key) { SUITE_ZONES[key] = zone }) }
    ownSuite('playback', 'requireInteraction allowSkip')
    ownSuite('visual', 'theme speed transitionIn transitionJoin transitionOut transitionMs transitionDir accent glitchA glitchB')
    ownSuite('audio', 'sfx bedNoise voice voiceLang voiceName voiceRate voicePitch voiceVolume voiceCue voiceSource voicePack voiceFx voiceLead welcomeDelay bgmEnabled bgmLoop bgmFile bgmFile2 bgmVolume bgmBpm bgmBeats1 bgmBeats2 bgm1Start bgm2Start bgm1FadeIn bgm1FadeOut bgm2FadeIn bgm2FadeOut bgmCrossfade bgm2Loop bgmDuck act1VideoSound act2VideoSound bigfishVoiceFx bigfishVoiceVolume')
    ownSuite('identity', 'identity identityId accessLevel brand1 brand2 brand3a brand3b orgZh orgEn orgSub welcomeBox footer bigfishUsername bigfishTitle bigfishDesc bigfishForceEgg')
    var GROUP_ZONES = { '片头': 'playback', '播放与模板': 'playback', '时长与节奏': 'playback', '素材与交互': 'playback', '身份与交互': 'identity', '语音与音效': 'audio', '背景音乐（用户自备）': 'audio', '转场与视觉': 'visual', '品牌与终幕文案': 'identity', '大肥鱼模板专属': 'identity', '550C 片头': 'playback', 'UEG 登录与身份卡': 'identity', '550C 背景音乐': 'audio', '550C / UEG 原版配置': 'playback', '屏保': 'saver', '素材池': 'assets', '高级': 'advanced' }
    var LABEL_PATHS = { '导入身份照片': 'engine.photo', '识别二维码图片': 'engine.qrPayload', '550C 音量': 'engine.bgm.volume', '550C 音乐淡出 (ms)': 'engine.bgm.fade', '550C 音乐目录': 'library.path', '导入 550C 音乐': 'library.import', '指定素材': 'saver.pool' }
    // ModuleLoader serves this entry directly; the parity test uses shared/audio-mix.js.
    function draftAudioMix(input) {
      var audio = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
      function ratio(key) { return Object.prototype.hasOwnProperty.call(audio, key) && typeof audio[key] === 'number' && Number.isFinite(audio[key]) ? Math.min(1, Math.max(0, audio[key])) : 1 }
      var master = Object.prototype.hasOwnProperty.call(audio, 'muted') && audio.muted === true ? 0 : ratio('masterVolume')
      return { video: master * ratio('videoVolume'), suite: master * ratio('suiteVolume'), music: master * ratio('musicVolume'), voice: master * ratio('voiceVolume'), effects: master * ratio('effectsVolume') }
    }
    function pathValue(object, path) { return String(path).split('.').reduce(function (value, key) { return value == null ? undefined : value[key] }, object) }
    function boundChange(path, handler) { handler.dbnPath = Array.isArray(path) ? path.join('.') : path; return handler }
    function fieldOwner(path, schema) {
      if (path.indexOf('extensions.suite.') === 0) return SUITE_ZONES[path.slice(17)] || 'advanced'
      if (path.indexOf('engine.') === 0) {
        var key = path.slice(7).split('.')[0]
        if (key === 'bgm' || key === 'voice') return 'audio'
        if (key === 'scheme') return 'visual'
        if (['mode', 'login', 'autoplay', 'speed'].indexOf(key) >= 0) return 'playback'
        return 'identity'
      }
      if (path.indexOf('library.') === 0) return 'assets'
      if (schema && schema[path]) return schema[path].section
      if (path === 'enabled') return 'overview'
      if (path === 'boot.sound' || path === 'boot.volume' || path === 'saver.sound' || path === 'saver.volume') return 'audio'
      if (['boot.fadeMs', 'boot.showHint', 'boot.hintAfterMs', 'boot.reducedMotion'].indexOf(path) >= 0) return 'visual'
      if (path === 'boot.maxMs') return 'advanced'
      if (path.indexOf('boot.') === 0) return 'playback'
      if (path.indexOf('media.') === 0) return 'assets'
      if (path.indexOf('audio.') === 0) return 'audio'
      if (path.indexOf('saver.') === 0 || path.indexOf('wallpaper.') === 0) return 'saver'
      return 'advanced'
    }

    /**
     * The runtime is injected in the document head and normally exists before
     * this bundle. If it does not (an older index, a skipped boot, a reload
     * race), wait briefly for its `dbn:ready` event instead of polling
     * forever. `clientReady` is idempotent on the runtime side.
     */
    /**
     * One same-origin line of evidence per client boot. The Host route appends
     * it to the diag log. This is deliberately fire-and-forget: a diagnostic
     * probe must never delay `clientReady` or break the settings card.
     */
    function probe(reason) {
      try {
        if (typeof window.fetch !== 'function') return
        var api = window.__BOOT_NEXUS__
        var root = document.getElementById('dbn-root')
        var payload = {
          reason: reason,
          href: String(window.location && window.location.href || ''),
          readyState: document.readyState,
          hasPlan: !!window.__DBN_PLAN__,
          planVersion: window.__DBN_VERSION__ || '',
          hasApi: !!api,
          apiState: api ? String(api.state || '') : '',
          apiPhase: api ? String(api.phase || '') : '',
          failed: api ? !!api.failed : null,
          error: api && api.error ? String(api.error) : '',
          logs: api && api.logs ? api.logs.slice(-15) : [],
          mediaClips: api && api.plan && api.plan.media && api.plan.media.clips ? api.plan.media.clips.length : -1,
          mediaSavers: api && api.plan && api.plan.media && api.plan.media.savers ? api.plan.media.savers.length : -1,
          bootMode: api && api.plan && api.plan.boot ? String(api.plan.boot.mode || '') : '',
          bootClip: api && api.plan && api.plan.boot ? String(api.plan.boot.clip || '') : '',
          root: !!root,
          rootPhase: root ? String(root.getAttribute('data-phase') || '') : '',
          scripts: document.scripts ? document.scripts.length : -1,
          ts: Date.now(),
        }
        var body = JSON.stringify(payload)
        window.fetch(ROUTE + '/diag', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: body,
          keepalive: true,
        }).catch(function () {})
      } catch (error) { /* diagnostics must never affect the client */ }
    }

    function announce() {
      if (typeof window === 'undefined') return
      probe('apply')
      var api = window.__BOOT_NEXUS__
      if (api && typeof api.clientReady === 'function') {
        api.clientReady()
        return
      }
      if (announced) return
      announced = true
      var timer = window.setInterval(function () {
        var late = window.__BOOT_NEXUS__
        if (late && typeof late.clientReady === 'function') {
          window.clearInterval(timer)
          late.clientReady()
        }
      }, 50)
      window.setTimeout(function () { window.clearInterval(timer) }, 5000)
      try {
        window.addEventListener('dbn:ready', function () {
          window.clearInterval(timer)
          var late = window.__BOOT_NEXUS__
          if (late && typeof late.clientReady === 'function') late.clientReady()
        }, { once: true })
      } catch (error) { /* no DOM event support: the poll above still runs */ }
    }

    function clone(value) {
      return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
    }

    function stableValue(value) {
      if (Array.isArray(value)) return value.map(stableValue)
      if (!value || typeof value !== 'object') return value
      var result = {}
      Object.keys(value).sort().forEach(function (key) { result[key] = stableValue(value[key]) })
      return result
    }
    function sameDraft(a, b) { return JSON.stringify(stableValue(a)) === JSON.stringify(stableValue(b)) }
    function enginePreferences(value) {
      if (!value) return value
      var result = clone(value)
      delete result.tracks
      return result
    }
    /* Acknowledgements normalize the sent snapshot, never later user edits. */
    function rebaseDraft(sent, current, accepted) {
      if (sameDraft(sent, current)) return clone(accepted)
      if (!sent || !current || !accepted || typeof sent !== 'object' || typeof current !== 'object' || typeof accepted !== 'object' || Array.isArray(current)) return clone(current)
      var result = clone(accepted)
      Object.keys(Object.assign({}, sent, current)).forEach(function (key) {
        if (!Object.prototype.hasOwnProperty.call(current, key)) delete result[key]
        else result[key] = rebaseDraft(sent[key], current[key], accepted[key])
      })
      return result
    }

    function mergeImported(base, incoming, depth) {
      if ((depth || 0) > 20) throw new Error('配置嵌套超过 20 层')
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return clone(incoming)
      var next = base && typeof base === 'object' && !Array.isArray(base) ? clone(base) : {}
      Object.keys(incoming).forEach(function (key) {
        if (key === '__proto__' || key === 'prototype' || key === 'constructor') throw new Error('配置含不支持的字段名：' + key)
        next[key] = mergeImported(next[key], incoming[key], (depth || 0) + 1)
      })
      return next
    }

    function setIn(object, path, value) {
      var next = clone(object)
      var cursor = next
      for (var i = 0; i < path.length - 1; i += 1) {
        if (cursor[path[i]] === undefined || cursor[path[i]] === null) cursor[path[i]] = {}
        cursor = cursor[path[i]]
      }
      cursor[path[path.length - 1]] = value
      return next
    }

    function toggleIn(object, key, id, enabled) {
      var next = clone(object)
      if (!next.media || typeof next.media !== 'object') next.media = {}
      var list = Array.isArray(next.media[key]) ? next.media[key].slice() : []
      var at = list.indexOf(id)
      if (enabled && at >= 0) list.splice(at, 1)
      if (!enabled && at < 0) list.push(id)
      next.media[key] = list
      return next
    }

    /* ------------------------------------------------------------------ *
     * Settings card appearance.
     *
     * The card is painted by the host's plugin-detail page, which sits on top
     * of whatever wallpaper the user picked. Every rule below is scoped to
     * `.dbn-cfg` and reads DSH's own theme tokens, so the card follows the
     * host light/dark theme and never depends on hashed host class names.
     *
     * The panel stays near-opaque on purpose: the old 6% glass fill put 12px
     * secondary text at roughly 1.3:1 on a bright wallpaper. 96% keeps the
     * wallpaper as a tint without eating the label contrast.
     * ------------------------------------------------------------------ */
    var CFG_CSS = `.dbn-cfg {
  /* ---- palette: host tokens first, dark fallbacks second ---- */
  --dbn-fg: var(--dsw-alias-label-primary, #e8edf5);
  --dbn-fg2: var(--dsw-alias-label-secondary, #b7bdc6);
  --dbn-line: var(--dsw-alias-border-l1, color-mix(in srgb, var(--dbn-fg) 10%, transparent));
  --dbn-line2: var(--dsw-alias-border-l2, color-mix(in srgb, var(--dbn-fg) 16%, transparent));
  --dbn-line3: var(--dsw-alias-border-l3, color-mix(in srgb, var(--dbn-fg) 24%, transparent));
  /* Control boundaries are UI components, not hairlines: WCAG 2.2 1.4.11
     asks for 3:1 against the panel. border-l4 is the host's strongest
     border; the fallback is mixed from the foreground so it adapts to both
     a dark and a light host without knowing which one we are on. */
  --dbn-ctl-line: var(--dsw-alias-border-l4, color-mix(in srgb, var(--dbn-fg) 34%, transparent));
  --dbn-panel: var(--dsw-alias-bg-layer-1, #16171a);
  /* Surface tints come from the foreground, never from hard white: on a
     light host a white 4% wash is invisible, on a dark one it reads right. */
  --dbn-fill: color-mix(in srgb, var(--dbn-fg) 7%, var(--dbn-panel));
  --dbn-card: color-mix(in srgb, var(--dbn-fg) 2.2%, transparent);
  --dbn-card-hi: color-mix(in srgb, var(--dbn-fg) 3.6%, transparent);
  --dbn-fg3: color-mix(in srgb, var(--dbn-fg2) 76%, var(--dbn-panel));
  --dbn-hover: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dbn-fg) 8%, transparent));
  /* Accent: cyan pulled 28% towards the foreground, so it stays bright on a
     dark host and darkens enough to stay readable on a light one. */
  --dbn-acc: color-mix(in srgb, #22d3ee 72%, var(--dbn-fg));
  --dbn-acc2: color-mix(in srgb, #6d9cff 72%, var(--dbn-fg));
  --dbn-acc-soft: color-mix(in srgb, var(--dbn-acc) 20%, transparent);
  --dbn-acc-line: color-mix(in srgb, var(--dbn-acc) 58%, transparent);
  --dbn-on: var(--dsw-alias-state-success-primary, #43c98a);
  --dbn-warn: var(--dsw-alias-state-warn-primary, #e3b341);
  --dbn-error: var(--dsw-alias-state-error-primary, #ff7b72);
  --dbn-hair: var(--dsh-hairline-width, 1px);
  --dbn-radius: 14px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin: 2px 0 0;
  border: var(--dbn-hair) solid var(--dbn-line2);
  border-radius: 18px;
  background: var(--dbn-panel);
  background: linear-gradient(180deg,
    color-mix(in srgb, var(--dbn-panel) 96%, var(--dbn-fg) 4%),
    var(--dbn-panel));
  box-shadow: 0 18px 48px rgba(0, 0, 0, .28), 0 1px 0 rgba(255, 255, 255, .05) inset;
  -webkit-backdrop-filter: blur(26px) saturate(1.25);
  backdrop-filter: blur(26px) saturate(1.25);
  color: var(--dbn-fg);
  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif);
  font-size: 13px;
  line-height: 20px;
  container-type: inline-size;
  color-scheme: light dark;
}
.dbn-cfg * { box-sizing: border-box; }

/* ---- toolbar ------------------------------------------------------- */
.dbn-cfg-bar {
  position: sticky;
  top: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: var(--dbn-hair) solid var(--dbn-line);
  border-radius: 18px 18px 0 0;
  background: var(--dbn-panel);
  background: color-mix(in srgb, var(--dbn-panel) 72%, transparent);
  -webkit-backdrop-filter: blur(26px) saturate(1.25);
  backdrop-filter: blur(26px) saturate(1.25);
}
/* Collapsed: the bar is the whole card, so it owns both corners. :has keeps
   the rule independent of the (always mounted) #dbn-cfg-body wrapper. */
.dbn-cfg:not(:has(.dbn-cfg-body)) .dbn-cfg-bar {
  border-bottom: 0;
  border-radius: 18px;
}
/* Visually hidden, still announced: live regions must exist before the text
   they announce, otherwise status changes are silently dropped. */
.dbn-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
.dbn-cfg-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  height: 24px;
  padding: 0 10px;
  border: var(--dbn-hair) solid var(--dbn-line2);
  border-radius: 999px;
  background: var(--dbn-fill);
  color: var(--dbn-fg2);
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
}
.dbn-cfg-pill::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.dbn-cfg-pill[data-on="true"] {
  border-color: color-mix(in srgb, var(--dbn-on) 45%, transparent);
  background: color-mix(in srgb, var(--dbn-on) 14%, transparent);
  color: var(--dbn-on);
}
.dbn-cfg-pill[data-on="true"]::before { box-shadow: 0 0 8px var(--dbn-on); }
.dbn-cfg-version {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dbn-fg) 5%, transparent);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: .01em;
  color: var(--dbn-fg2);
  font-variant-numeric: tabular-nums;
}
.dbn-cfg-spacer { flex: 1 1 auto; min-width: 4px; }
.dbn-cfg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 13px;
  border: var(--dbn-hair) solid var(--dbn-ctl-line);
  border-radius: 9px;
  background: var(--dbn-fill);
  color: var(--dbn-fg);
  font: inherit;
  font-size: 12.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color .16s ease, box-shadow .16s ease, color .16s ease;
}
.dbn-cfg-btn:hover:not(:disabled):not([aria-disabled="true"]) { border-color: var(--dbn-acc-line); }
.dbn-cfg-btn:disabled,
.dbn-cfg-btn[aria-disabled="true"] { opacity: .55; cursor: default; }
.dbn-cfg-btn--primary {
  color: var(--dbn-acc);
  border-color: var(--dbn-acc-line);
  background: var(--dbn-acc-soft);
  font-weight: 600;
  box-shadow: 0 0 14px rgba(34, 211, 238, .12);
}
.dbn-cfg-btn--primary:hover:not(:disabled) {
  border-color: var(--dbn-acc);
  box-shadow: 0 0 0 3px rgba(34, 211, 238, .14), 0 0 18px rgba(34, 211, 238, .22);
}
.dbn-cfg-btn--ghost {
  padding: 0 8px;
  border-color: transparent;
  background: transparent;
  color: var(--dbn-fg2);
}
.dbn-cfg-btn--ghost:hover:not(:disabled) { color: var(--dbn-fg); border-color: transparent; }
/* Toolbar caret (pure decoration, marked aria-hidden in the markup). */
.dbn-cfg-chev {
  width: 0;
  height: 0;
  flex: none;
  margin-left: 2px;
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-top: 5px solid currentColor;
  transition: transform .16s ease;
}
.dbn-cfg-chev[data-open="true"] { transform: rotate(180deg); }

/* ---- body ---------------------------------------------------------- */
.dbn-cfg-body {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 14px 16px 16px;
}
.dbn-cfg-note {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dbn-fg3);
}
.dbn-cfg-note[data-tone="ok"] { color: var(--dbn-on); }
.dbn-cfg-note[data-tone="warn"] { color: var(--dbn-warn); }
.dbn-cfg-note[data-tone="error"] { color: var(--dbn-error); }
.dbn-cfg-loading { padding: 14px 16px 16px; }

/* ---- cards: joined into one continuous glass sheet ------------------ */
.dbn-cfg-sec {
  display: block;
  min-width: 0;
}
.dbn-cfg-body > .dbn-cfg-sec + .dbn-cfg-sec { margin-top: -1px; }
.dbn-cfg-card {
  position: relative;
  padding: 15px 16px 16px;
  border: var(--dbn-hair) solid var(--dbn-line);
  border-radius: 0;
  background:
    radial-gradient(240px 170px at -40px -60px, var(--dbn-acc-soft), transparent 72%),
    linear-gradient(180deg, var(--dbn-card-hi), var(--dbn-card) 38%, transparent);
  /* No overflow:hidden and no per-card backdrop-filter: both make Chromium
     paint native inputs/selects with the UA theme instead of our colours. */
}
.dbn-cfg-body > .dbn-cfg-sec:first-of-type .dbn-cfg-card { border-radius: var(--dbn-radius) var(--dbn-radius) 0 0; }
.dbn-cfg-body > .dbn-cfg-sec:last-of-type .dbn-cfg-card { border-radius: 0 0 var(--dbn-radius) var(--dbn-radius); }
.dbn-cfg-body > .dbn-cfg-sec:only-of-type .dbn-cfg-card { border-radius: var(--dbn-radius); }
.dbn-cfg-body > .dbn-cfg-sec + .dbn-cfg-sec .dbn-cfg-card { border-top-color: var(--dbn-line); }
/* Only the top edge of the whole sheet glows; the seams stay calm. */
.dbn-cfg-body > .dbn-cfg-sec:first-of-type .dbn-cfg-card::before {
  content: "";
  position: absolute;
  inset: 0 0 auto;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--dbn-acc-line) 22%, rgba(109, 156, 255, .38) 62%, transparent);
  pointer-events: none;
}
.dbn-cfg-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 13px;
}
.dbn-cfg-card-head::after {
  content: "";
  flex: 1 1 auto;
  height: 1px;
  background: linear-gradient(90deg, var(--dbn-line2), transparent);
}
.dbn-cfg-card-ico { width: 16px; height: 16px; flex: none; color: var(--dbn-acc); filter: drop-shadow(0 0 6px var(--dbn-acc-soft)); }
.dbn-cfg-title {
  margin: 0;
  font-size: 13px;
  line-height: 18px;
  font-weight: 600;
  letter-spacing: .02em;
  color: var(--dbn-fg);
}
.dbn-cfg-sub {
  display: block;
  min-width: 0;
  margin-top: 16px;
}
.dbn-cfg-sub:first-of-type { margin-top: 2px; }
.dbn-cfg-subtitle {
  margin: 0 0 8px;
  padding-bottom: 6px;
  border-bottom: var(--dbn-hair) solid var(--dbn-line);
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 600;
  letter-spacing: .02em;
  color: var(--dbn-fg2);
}

/* ---- field grid ---------------------------------------------------- */
.dbn-cfg-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  column-gap: 40px;
  row-gap: 12px;
  align-items: start;
}
.dbn-cfg-grid--stack { grid-template-columns: minmax(0, 1fr); }
.dbn-cfg-field {
  display: grid;
  grid-template-columns: 132px minmax(0, 1fr);
  column-gap: 12px;
  row-gap: 3px;
  align-items: start;
  min-width: 0;
  padding: 3px 0;
  border-radius: 10px;
  transition: background-color .16s ease;
}
.dbn-cfg-field:focus-within { background: var(--dbn-acc-soft); }
.dbn-cfg-label {
  grid-column: 1;
  display: flex;
  align-items: center;
  min-height: 34px;
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 450;
  color: var(--dbn-fg);
  word-break: break-word;
}
.dbn-cfg-control {
  grid-column: 2;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 34px;
}
.dbn-cfg-hint {
  grid-column: 2;
  margin: 0;
  font-size: 11.5px;
  line-height: 16px;
  color: var(--dbn-fg3);
}
.dbn-cfg-span { grid-column: 1 / -1; min-width: 0; }

/* ---- controls ------------------------------------------------------ */
.dbn-cfg-input,
.dbn-cfg-select {
  width: 100%;
  min-width: 0;
  height: 34px;
  padding: 0 12px;
  border: var(--dbn-hair) solid var(--dbn-ctl-line);
  border-radius: 9px;
  background-color: var(--dbn-fill);
  color: var(--dbn-fg);
  font: inherit;
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  /* Never transition background-color on native controls: the first frame
     starts from the UA "Field" colour and flashes white. */
  transition: border-color .16s ease, box-shadow .16s ease;
}
.dbn-cfg-input::placeholder { color: var(--dbn-fg3); }
.dbn-cfg-input[type="number"] { max-width: 148px; }
.dbn-cfg-select {
  padding-right: 34px;
  line-height: 32px;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  z-index: 0;
}
.dbn-cfg-input:hover,
.dbn-cfg-select:hover { border-color: var(--dbn-line3); }
.dbn-cfg-input:focus,
.dbn-cfg-select:focus {
  outline: none;
  border-color: var(--dbn-acc-line);
  background-color: var(--dbn-fill);
  box-shadow: 0 0 0 3px var(--dbn-acc-soft), 0 0 18px rgba(34, 211, 238, .22);
}
.dbn-cfg-select option { background: var(--dbn-panel); color: var(--dbn-fg); }

/* Custom caret: a decorative span keeps the native <select> semantics. */
.dbn-cfg-select-wrap { position: relative; display: block; width: 100%; min-width: 0; }
.dbn-cfg-caret {
  position: absolute;
  top: 50%;
  right: 11px;
  width: 15px;
  height: 15px;
  z-index: 2;
  transform: translateY(-50%);
  color: var(--dbn-fg3);
  pointer-events: none;
  transition: transform .22s cubic-bezier(.4, .1, .2, 1), color .18s ease;
}
.dbn-cfg-select-wrap:hover .dbn-cfg-caret { transform: translateY(-50%) rotate(180deg); color: var(--dbn-acc); }
.dbn-cfg-select-wrap:focus-within .dbn-cfg-caret { color: var(--dbn-acc); }

/* Checkbox rendered as a switch (same input, same onChange). */
.dbn-cfg-check {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  flex: none;
  width: 38px;
  height: 21px;
  margin: 0;
  border: var(--dbn-hair) solid var(--dbn-ctl-line);
  border-radius: 999px;
  background: var(--dbn-fill);
  cursor: pointer;
  transition: border-color .18s ease, box-shadow .18s ease;
}
.dbn-cfg-check::before {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: #cdd6e4;
  box-shadow: 0 1px 3px rgba(0, 0, 0, .45);
  transition: transform .18s cubic-bezier(.4, .1, .2, 1), background-color .18s ease, box-shadow .18s ease;
}
.dbn-cfg-check:hover { border-color: var(--dbn-line3); }
.dbn-cfg-check:checked {
  border-color: var(--dbn-acc-line);
  background: linear-gradient(90deg, var(--dbn-acc-soft), rgba(109, 156, 255, .28));
  box-shadow: 0 0 0 1px var(--dbn-acc-line), 0 0 14px rgba(34, 211, 238, .3);
}
.dbn-cfg-check:checked::before {
  transform: translateX(17px);
  background: #e9fbff;
  box-shadow: 0 0 10px rgba(34, 211, 238, .85), 0 1px 2px rgba(0, 0, 0, .4);
}

/* Range: thin track, glowing thumb. --pct drives the filled segment. */
.dbn-cfg-range {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  height: 20px;
  margin: 0;
  background: transparent;
  appearance: none;
  -webkit-appearance: none;
  cursor: pointer;
}
.dbn-cfg-range::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 999px;
  background:
    linear-gradient(90deg, var(--dbn-acc) 0%, var(--dbn-acc2) var(--pct, 50%),
      rgba(255, 255, 255, .10) var(--pct, 50%), rgba(255, 255, 255, .10) 100%);
}
.dbn-cfg-range::-webkit-slider-thumb {
  width: 15px;
  height: 15px;
  margin-top: -5.5px;
  border: 1px solid rgba(255, 255, 255, .7);
  border-radius: 50%;
  background: radial-gradient(circle at 32% 28%, #f2feff, #22d3ee 62%, #0e9bb5);
  appearance: none;
  -webkit-appearance: none;
  box-shadow:
    0 0 0 3px rgba(34, 211, 238, .16),
    0 0 14px rgba(34, 211, 238, .65),
    0 0 26px rgba(34, 211, 238, .35),
    inset 0 -1px 2px rgba(0, 90, 110, .55),
    inset 0 1px 2px rgba(255, 255, 255, .9);
  transition: box-shadow .16s ease, transform .16s ease;
}
.dbn-cfg-range:hover::-webkit-slider-thumb {
  box-shadow:
    0 0 0 5px rgba(34, 211, 238, .2),
    0 0 20px rgba(34, 211, 238, .85),
    0 0 34px rgba(34, 211, 238, .45),
    inset 0 -1px 2px rgba(0, 90, 110, .5),
    inset 0 1px 2px rgba(255, 255, 255, .95);
}
.dbn-cfg-range:active::-webkit-slider-thumb { transform: scale(1.06); }
.dbn-cfg-range::-moz-range-track { height: 4px; border-radius: 999px; background: var(--dbn-acc-soft); }
.dbn-cfg-range::-moz-range-thumb {
  width: 15px; height: 15px; border: 1px solid rgba(255, 255, 255, .7); border-radius: 50%;
  background: radial-gradient(circle at 32% 28%, #f2feff, #22d3ee 62%, #0e9bb5);
  box-shadow: 0 0 0 3px rgba(34, 211, 238, .16), 0 0 14px rgba(34, 211, 238, .65);
}
/* Music metadata, edit and actions stay together without exposing storage IDs. */
.dbn-cfg-track {
  min-width: 0;
  padding: 12px;
  border: var(--dbn-hair) solid var(--dbn-line);
  border-radius: 10px;
  background: var(--dbn-fill);
}
.dbn-cfg-track-head, .dbn-cfg-track-edit, .dbn-cfg-track-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dbn-cfg-track-head { justify-content: space-between; margin-bottom: 8px; }
.dbn-cfg-track-label { color: var(--dbn-fg); font-size: 12px; font-weight: 600; }
.dbn-cfg-track-time { color: var(--dbn-fg2); font-size: 12px; font-variant-numeric: tabular-nums; }
.dbn-cfg-track-edit > .dbn-cfg-input { flex: 1 1 180px; min-width: 0; }
.dbn-cfg-track-actions { flex: none; flex-wrap: wrap; }
.dbn-cfg-track-actions .dbn-cfg-btn { min-height: 36px; }
@media (max-width: 640px) {
  .dbn-cfg-track-edit { flex-direction: column; align-items: stretch; }
  .dbn-cfg-track-edit > .dbn-cfg-input { flex: none; width: 100%; min-height: 44px; }
  .dbn-cfg-track-actions .dbn-cfg-btn { flex: 1 1 auto; min-height: 44px; }
}

.dbn-cfg-value {
  flex: none;
  min-width: 38px;
  text-align: right;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--dbn-acc);
  text-shadow: 0 0 10px rgba(34, 211, 238, .45);
}

.dbn-cfg :is(input, select, button):focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dbn-acc));
  outline-offset: 1px;
}
.dbn-cfg :is(input, select, button, textarea) { scroll-margin-block: 64px; }

/* ---- media pool ---------------------------------------------------- */
.dbn-cfg-media {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 4px;
  border: var(--dbn-hair) solid var(--dbn-line);
  border-radius: 10px;
  background: var(--dbn-fill);
  max-height: 208px;
  overflow: auto;
}
.dbn-cfg-media-row {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-height: 28px;
  padding: 0 8px;
  border-radius: 6px;
  cursor: pointer;
}
.dbn-cfg-media-row:hover { background: var(--dbn-hover); }
/* The media list keeps a compact square checkbox: the switch shape belongs
   to standalone on/off fields, not to per-file selection. */
.dbn-cfg-media .dbn-cfg-check {
  width: 16px;
  height: 16px;
  border-radius: 5px;
}
.dbn-cfg-media .dbn-cfg-check::before { display: none; }
.dbn-cfg-media .dbn-cfg-check:checked {
  border-color: var(--dbn-acc);
  background: var(--dbn-acc);
  box-shadow: 0 0 10px var(--dbn-acc-soft);
}
.dbn-cfg-media .dbn-cfg-check:checked::after {
  content: "";
  position: absolute;
  left: 4.5px;
  top: 1.5px;
  width: 4px;
  height: 8px;
  border: solid var(--dbn-panel);
  border-width: 0 2px 2px 0;
  border-radius: 1px;
  transform: rotate(42deg);
}
.dbn-cfg-media-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
}
.dbn-cfg-media-kind {
  flex: none;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--dbn-fg3);
}
.dbn-cfg-mini {
  margin: 2px 0 0;
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
  color: var(--dbn-fg2);
}
.dbn-cfg-path {
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11px;
  line-height: 16px;
  color: var(--dbn-fg3);
  word-break: break-all;
  user-select: text;
}

/* ---- narrow: one column per field row ------------------------------ */
@container (max-width: 820px) {
  .dbn-cfg-grid { grid-template-columns: minmax(0, 1fr); row-gap: 10px; }
  .dbn-cfg-field { grid-template-columns: 128px minmax(0, 1fr); }
  .dbn-cfg-card { padding: 13px 13px 14px; }
}
@container (max-width: 560px) {
  .dbn-cfg-field { grid-template-columns: 108px minmax(0, 1fr); }
}
@media (max-width: 560px) {
  .dbn-cfg-grid { grid-template-columns: minmax(0, 1fr); }
  .dbn-cfg-field { grid-template-columns: 108px minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .dbn-cfg-btn, .dbn-cfg-chev, .dbn-cfg-caret, .dbn-cfg-check, .dbn-cfg-check::before,
  .dbn-cfg-range::-webkit-slider-thumb { transition: none; }
}

/* Nexus Studio settings-only surfaces. Original show engines retain their CSS. */
.dbn-cfg {
  --dbn-panel:#141b24; --dbn-fg:#f1f5f9; --dbn-fg2:#a8b6c8; --dbn-fg3:#a8b6c8;
  --dbn-ctl-line:#62728a; --dbn-line:#344051; --dbn-line2:#465367; --dbn-line3:#62728a;
  --dbn-acc:#67e8f9; --dbn-acc2:#a5b4fc; --dbn-on:#86efac; --dbn-warn:#fcd34d; --dbn-error:#fda4af;
  --dbn-fill:color-mix(in srgb,var(--dbn-fg) 5%,var(--dbn-panel));
  --dbn-card:var(--dbn-fill); --dbn-card-hi:color-mix(in srgb,var(--dbn-fg) 8%,var(--dbn-panel));
  --dbn-hover:var(--dbn-card-hi); --dbn-acc-soft:color-mix(in srgb,var(--dbn-acc) 10%,var(--dbn-panel));
  --dbn-acc-line:var(--dbn-acc); --dbn-radius:12px;
  background:var(--dbn-panel); color:var(--dbn-fg); border-color:var(--dbn-line2);
  backdrop-filter:none; -webkit-backdrop-filter:none; border-radius:16px; font-size:14px; line-height:1.5;
  container-name:studio; color-scheme:dark; isolation:isolate;
}
.dbn-cfg[data-ui-theme="light"] {
  --dbn-panel:#fff; --dbn-fg:#182230; --dbn-fg2:#526079; --dbn-fg3:#526079; --dbn-ctl-line:#7b879c;
  --dbn-line:#d4dbe5; --dbn-line2:#aeb8c7; --dbn-line3:#7b879c; --dbn-acc:#006c80; --dbn-acc2:#5155a5;
  --dbn-on:#16703d; --dbn-warn:#805b00; --dbn-error:#b4233d; color-scheme:light;
}
@media (prefers-color-scheme:light) {
 .dbn-cfg[data-ui-theme="auto"] { --dbn-panel:#fff; --dbn-fg:#182230; --dbn-fg2:#526079; --dbn-fg3:#526079;
  --dbn-ctl-line:#7b879c; --dbn-line:#d4dbe5; --dbn-line2:#aeb8c7; --dbn-line3:#7b879c; --dbn-acc:#006c80;
  --dbn-acc2:#5155a5; --dbn-on:#16703d; --dbn-warn:#805b00; --dbn-error:#b4233d; color-scheme:light; }
}
.dbn-cfg .dbn-cfg-bar { background:var(--dbn-panel); backdrop-filter:none; -webkit-backdrop-filter:none; border-radius:16px 16px 0 0; padding:12px 16px; z-index:6; }
.dbn-cfg .dbn-cfg-body { padding:16px; display:block; }
.dbn-cfg .dbn-cfg-btn,.dbn-cfg .dbn-cfg-input,.dbn-cfg .dbn-cfg-select { min-width:44px; min-height:44px; height:44px; font-size:14px; border-radius:8px; }
.dbn-cfg .dbn-cfg-btn { white-space:normal; line-height:20px; padding:10px 12px; height:auto; text-align:center; }
.dbn-cfg .dbn-cfg-input,.dbn-cfg .dbn-cfg-select { line-height:20px; padding-top:10px; padding-bottom:10px; }
.dbn-cfg textarea.dbn-cfg-input { min-height:160px; height:auto; resize:vertical; font-family:ui-monospace,Consolas,monospace; }
.dbn-cfg input[type="file"] { max-width:100%; height:auto; padding:4px; overflow:hidden; }
.dbn-cfg input[type="file"]::file-selector-button { min-height:36px; border:0; border-radius:5px; background:var(--dbn-fill); color:var(--dbn-fg); font:inherit; cursor:pointer; }
.dbn-cfg .dbn-cfg-check { width:52px; height:44px; min-width:52px; margin:0; background:var(--dbn-fill); border:1px solid var(--dbn-ctl-line); border-radius:24px; }
.dbn-cfg .dbn-cfg-check::before { width:24px; height:24px; left:5px; top:9px; background:var(--dbn-fg2); box-shadow:none; }
.dbn-cfg .dbn-cfg-check:checked { background:var(--dbn-acc-soft); border-color:var(--dbn-acc); box-shadow:none; }
.dbn-cfg .dbn-cfg-check:checked::before { transform:translateX(16px); background:var(--dbn-acc); box-shadow:none; }
.dbn-cfg .dbn-cfg-range { height:44px; min-height:44px; min-width:44px; }
.dbn-cfg .dbn-cfg-control,.dbn-cfg .dbn-cfg-label { min-height:44px; font-size:14px; line-height:20px; }
.dbn-cfg .dbn-cfg-label { font-weight:500; }
.dbn-cfg .dbn-cfg-hint { font-size:12px; line-height:18px; color:var(--dbn-fg2); overflow-wrap:anywhere; }
.dbn-cfg .dbn-cfg-note { font-size:14px; line-height:21px; color:var(--dbn-fg2); overflow-wrap:anywhere; }
.dbn-cfg .dbn-cfg-note[data-tone="error"] { color:var(--dbn-error); }
.dbn-cfg .dbn-cfg-media-row { min-height:44px; }
.dbn-cfg .dbn-cfg-media-row input { min-width:44px; min-height:44px; }
.dbn-cfg :is(button,input,select,textarea,[tabindex]):focus-visible { outline:2px solid var(--dbn-acc); outline-offset:3px; box-shadow:none; }
.dbn-cfg :is(button,input,select,textarea,[tabindex]) { scroll-margin-block:180px 24px; }
.dbn-cfg .dbn-studio-layout { display:grid; grid-template-columns:minmax(0,1fr); gap:20px; min-width:0; }
.dbn-cfg .dbn-studio-nav { display:flex; flex-wrap:wrap; gap:4px; align-content:start; padding:4px; background:var(--dbn-fill); border:1px solid var(--dbn-line2); border-radius:12px; min-width:0; }
.dbn-cfg .dbn-studio-tab { min-width:44px; min-height:44px; border:1px solid transparent; padding:10px 12px; border-radius:8px; background:transparent; color:var(--dbn-fg2); font:inherit; line-height:22px; text-align:start; cursor:pointer; }
.dbn-cfg .dbn-studio-tab:hover { background:var(--dbn-panel); color:var(--dbn-fg); }
.dbn-cfg .dbn-studio-tab[aria-selected="true"] { background:var(--dbn-panel); color:var(--dbn-acc); border-color:var(--dbn-ctl-line); font-weight:600; }
.dbn-cfg .dbn-studio-content { min-width:0; container:studio-form / inline-size; }
.dbn-cfg .dbn-studio-panel { min-width:0; outline-offset:4px; }
.dbn-cfg .dbn-studio-panel[hidden] { display:none; }
.dbn-cfg .dbn-studio-panel-head { display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between; margin:0 0 16px; }
.dbn-cfg .dbn-studio-panel-head h3 { margin:0; color:var(--dbn-fg); font-size:20px; line-height:28px; }
.dbn-cfg .dbn-cfg-sub { min-width:0; padding:16px; margin:0 0 16px; border:1px solid var(--dbn-line); border-radius:12px; background:var(--dbn-panel); }
.dbn-cfg .dbn-cfg-subtitle { margin-bottom:16px; font-size:16px; line-height:24px; color:var(--dbn-fg); }
.dbn-cfg .dbn-cfg-grid { column-gap:24px; row-gap:16px; }
.dbn-cfg .dbn-cfg-field { grid-template-columns:116px minmax(0,1fr); row-gap:4px; padding:0; }
.dbn-cfg .dbn-studio-search { display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; gap:12px; margin:16px 0; }
.dbn-cfg .dbn-studio-search-results { grid-column:1/-1; display:flex; flex-direction:column; align-items:stretch; gap:8px; max-height:280px; overflow:auto; padding:8px; border:1px solid var(--dbn-ctl-line); border-radius:8px; background:var(--dbn-panel); }
.dbn-cfg .dbn-studio-search-results button { justify-content:flex-start; text-align:start; }
.dbn-cfg .dbn-studio-intro { margin:0 0 20px; color:var(--dbn-fg2); }
.dbn-cfg .dbn-studio-summary-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; margin-bottom:16px; }
.dbn-cfg .dbn-studio-summary { display:flex; flex-direction:column; gap:8px; align-items:flex-start; min-height:148px; min-width:44px; padding:20px; border:1px solid var(--dbn-ctl-line); border-radius:12px; background:var(--dbn-fill); color:var(--dbn-fg); font:inherit; text-align:start; cursor:pointer; overflow-wrap:anywhere; }
.dbn-cfg .dbn-studio-summary span { color:var(--dbn-acc); font-size:14px; }
.dbn-cfg .dbn-studio-summary strong { font-size:18px; line-height:26px; }
.dbn-cfg .dbn-studio-summary small { font-size:12px; color:var(--dbn-fg2); }
.dbn-cfg .dbn-studio-states { border-left:3px solid var(--dbn-acc); padding:8px 16px; margin-bottom:20px; background:var(--dbn-fill); color:var(--dbn-fg2); overflow-wrap:anywhere; }
.dbn-cfg .dbn-studio-states p { margin:4px 0; }
.dbn-cfg .dbn-studio-identity { margin:0 0 24px; padding:20px; border:1px solid var(--dbn-ctl-line); border-radius:16px; background:var(--dbn-fill); color:var(--dbn-fg); }
.dbn-cfg .dbn-studio-identity figcaption { display:flex; flex-wrap:wrap; align-items:center; gap:12px; font-size:16px; font-weight:600; color:var(--dbn-acc); padding-bottom:16px; border-bottom:1px solid var(--dbn-line2); }
.dbn-cfg .dbn-studio-badge { padding:3px 8px; border:1px solid var(--dbn-line2); border-radius:16px; color:var(--dbn-fg2); font-size:12px; font-weight:400; }
.dbn-cfg .dbn-studio-identity-body { display:grid; grid-template-columns:112px minmax(0,1fr) 112px; gap:16px; align-items:start; margin:20px 0; }
.dbn-cfg .dbn-studio-photo { width:112px; height:112px; object-fit:cover; border-radius:8px; }
.dbn-cfg .dbn-studio-placeholder { display:grid; place-items:center; color:var(--dbn-fg2); border:1px dashed var(--dbn-ctl-line); font-size:24px; }
.dbn-cfg .dbn-studio-identity-text { min-width:0; overflow-wrap:anywhere; }
.dbn-cfg .dbn-studio-identity-text strong { font-size:20px; line-height:28px; }
.dbn-cfg .dbn-studio-identity-text p { margin:4px 0; color:var(--dbn-fg2); }
.dbn-cfg .dbn-studio-identity-text dl { margin:12px 0 0; font-size:12px; }
.dbn-cfg .dbn-studio-identity-text dl div { display:flex; flex-wrap:wrap; gap:6px 12px; margin:4px 0; }
.dbn-cfg .dbn-studio-identity-text dt { color:var(--dbn-fg2); }
.dbn-cfg .dbn-studio-identity-text dd { margin:0; }
.dbn-cfg .dbn-studio-qr { display:block; width:112px; max-width:100%; height:auto; }
.dbn-cfg .dbn-studio-actions { display:flex; flex-wrap:wrap; gap:8px; margin:12px 0; }
.dbn-cfg .dbn-studio-confirm,.dbn-cfg .dbn-studio-issues { padding:16px; margin:16px 0; border:1px solid var(--dbn-ctl-line); border-radius:12px; background:var(--dbn-panel); }
.dbn-cfg .dbn-studio-confirm h3,.dbn-cfg .dbn-studio-issues h3 { margin:0 0 12px; font-size:16px; }
.dbn-cfg .dbn-studio-asset-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr)); gap:12px; margin:16px 0 0; min-width:0; }
.dbn-cfg .dbn-studio-asset { border:1px solid var(--dbn-ctl-line); border-radius:12px; overflow:hidden; min-width:0; background:var(--dbn-panel); display:flex; flex-direction:column; }
.dbn-cfg .dbn-studio-asset-thumb { display:flex; justify-content:center; align-items:center; aspect-ratio:16/9; width:100%; min-width:0; background:var(--dbn-ctl); border-bottom:1px solid var(--dbn-ctl-line); color:var(--dbn-fg2); text-align:center; font-size:12px; overflow:hidden; }
.dbn-cfg .dbn-studio-asset-thumb span { padding:12px; overflow-wrap:anywhere; }
.dbn-cfg .dbn-studio-asset-thumb img { display:block; width:100%; height:100%; object-fit:contain; }
.dbn-cfg .dbn-studio-asset-info { padding:12px; min-width:0; flex:1; }
.dbn-cfg .dbn-studio-asset-info h5 { margin:0 0 8px; font-size:14px; line-height:20px; overflow-wrap:anywhere; }
.dbn-cfg .dbn-studio-asset-info p,.dbn-cfg .dbn-studio-asset-info time { display:block; margin:4px 0; color:var(--dbn-fg2); font-size:12px; line-height:18px; overflow-wrap:anywhere; }
.dbn-cfg .dbn-studio-asset-switches { display:flex; flex-wrap:wrap; gap:8px; padding:0 12px 12px; }
.dbn-cfg .dbn-studio-asset-switches label { display:flex; align-items:center; gap:6px; min-height:44px; margin:0; font-size:12px; }
.dbn-cfg .dbn-studio-asset-grid[data-asset-view="list"] { grid-template-columns:minmax(0,1fr); }
.dbn-cfg .dbn-studio-asset-grid[data-asset-view="list"] .dbn-studio-asset { display:grid; grid-template-columns:160px minmax(0,1fr); }
.dbn-cfg .dbn-studio-asset-grid[data-asset-view="list"] .dbn-studio-asset-switches { grid-column:2; }
@container studio-form (max-width:479px) { .dbn-cfg .dbn-studio-asset-grid[data-asset-view="list"] .dbn-studio-asset { display:flex; } }
@container studio (min-width:880px) {
 .dbn-cfg .dbn-studio-layout { grid-template-columns:176px minmax(0,1fr); }
 .dbn-cfg .dbn-studio-nav { flex-direction:column; flex-wrap:nowrap; align-items:stretch; }
}
@container studio-form (max-width:799px) {
 .dbn-cfg .dbn-cfg-grid { grid-template-columns:minmax(0,1fr); }
 .dbn-cfg .dbn-studio-identity-body { grid-template-columns:96px minmax(0,1fr); }
 .dbn-cfg .dbn-studio-photo { width:96px; height:96px; }
 .dbn-cfg .dbn-studio-qr { grid-column:2; }
}
@container studio-form (max-width:479px) {
 .dbn-cfg .dbn-cfg-field { grid-template-columns:minmax(0,1fr); }
 .dbn-cfg .dbn-cfg-label,.dbn-cfg .dbn-cfg-control,.dbn-cfg .dbn-cfg-hint { grid-column:1; }
 .dbn-cfg .dbn-cfg-label { min-height:20px; }
 .dbn-cfg .dbn-cfg-input[type="number"] { max-width:none; }
 .dbn-cfg .dbn-studio-summary-grid { grid-template-columns:minmax(0,1fr); }
 .dbn-cfg .dbn-studio-identity { padding:12px; }
 .dbn-cfg .dbn-studio-identity-body { grid-template-columns:minmax(0,1fr); }
 .dbn-cfg .dbn-studio-qr { grid-column:1; }
 .dbn-cfg .dbn-cfg-track-edit,.dbn-cfg .dbn-cfg-track-actions { flex-direction:column; align-items:stretch; width:100%; }
 .dbn-cfg .dbn-cfg-track-actions button { width:100%; }
}
@container studio (max-width:479px) {
 .dbn-cfg .dbn-cfg-body { padding:12px; }
 .dbn-cfg .dbn-cfg-bar { padding:12px; gap:8px; }
 .dbn-cfg .dbn-cfg-spacer { display:none; }
 .dbn-cfg .dbn-cfg-bar > button { flex:1 1 calc(50% - 8px); }
 .dbn-cfg .dbn-studio-tab { flex:1 1 calc(50% - 4px); }
 .dbn-cfg .dbn-cfg-sub { padding:12px; }
 .dbn-cfg .dbn-studio-search { grid-template-columns:minmax(0,1fr); }
}
/* ---- desktop density: the studio block above sets a 14px / 44px touch scale;
   on a pointer-fine desktop panel that reads oversized, so restore the original
   13px card scale here. Hit targets keep their 44px height (test contract). ---- */
@media (min-width: 720px) and (pointer: fine) {
 .dbn-cfg { font-size:13px; line-height:1.45; }
 .dbn-cfg .dbn-cfg-bar { padding:10px 14px; }
 .dbn-cfg .dbn-cfg-body { padding:14px; }
 .dbn-cfg .dbn-cfg-btn, .dbn-cfg .dbn-cfg-input, .dbn-cfg .dbn-cfg-select { font-size:13px; }
 .dbn-cfg .dbn-cfg-btn { display:inline-flex; align-items:center; justify-content:center; height:44px; padding:0 12px; line-height:18px; }
 .dbn-cfg .dbn-cfg-input, .dbn-cfg .dbn-cfg-select { height:44px; padding:0 12px; line-height:18px; }
 .dbn-cfg .dbn-cfg-control, .dbn-cfg .dbn-cfg-label { font-size:13px; line-height:18px; }
 .dbn-cfg .dbn-cfg-hint { font-size:11.5px; line-height:16px; }
 .dbn-cfg .dbn-cfg-note { font-size:12.5px; line-height:18px; }
 .dbn-cfg .dbn-cfg-sub { padding:12px 14px; margin-bottom:12px; }
 .dbn-cfg .dbn-cfg-subtitle { font-size:13px; line-height:18px; margin-bottom:10px; }
 .dbn-cfg .dbn-cfg-grid { column-gap:18px; row-gap:10px; }
 .dbn-cfg .dbn-studio-layout { gap:14px; }
 .dbn-cfg .dbn-studio-nav { padding:3px; gap:3px; }
 .dbn-cfg .dbn-studio-tab { display:inline-flex; align-items:center; font-size:13px; line-height:18px; padding:0 10px; }
 .dbn-cfg .dbn-studio-panel-head { gap:8px; margin:0 0 12px; }
 .dbn-cfg .dbn-studio-panel-head h3 { font-size:15px; line-height:21px; }
 .dbn-cfg .dbn-studio-intro { margin:0 0 14px; }
 .dbn-cfg .dbn-studio-search { margin:8px 0; gap:8px; }
 .dbn-cfg .dbn-studio-summary-grid { gap:10px; margin-bottom:12px; }
 .dbn-cfg .dbn-studio-summary { min-height:96px; padding:12px; gap:4px; }
 .dbn-cfg .dbn-studio-summary span { font-size:12px; }
 .dbn-cfg .dbn-studio-summary strong { font-size:14px; line-height:20px; }
 .dbn-cfg .dbn-studio-summary small { font-size:11.5px; }
 .dbn-cfg .dbn-studio-states { padding:8px 12px; margin-bottom:14px; }
 .dbn-cfg .dbn-studio-identity { padding:14px; margin-bottom:16px; }
 .dbn-cfg .dbn-studio-identity figcaption { font-size:13px; padding-bottom:10px; gap:8px; }
 .dbn-cfg .dbn-studio-identity-body { margin:14px 0; gap:12px; }
 .dbn-cfg .dbn-studio-identity-text strong { font-size:15px; line-height:21px; }
 .dbn-cfg .dbn-studio-identity-text dl { margin-top:8px; font-size:11.5px; }
 .dbn-cfg .dbn-studio-badge { font-size:11px; padding:2px 7px; }
 .dbn-cfg .dbn-studio-confirm, .dbn-cfg .dbn-studio-issues { padding:12px; margin:12px 0; }
 .dbn-cfg .dbn-studio-confirm h3, .dbn-cfg .dbn-studio-issues h3 { margin-bottom:8px; font-size:13px; }
 .dbn-cfg .dbn-studio-placeholder { font-size:20px; }
 .dbn-cfg .dbn-studio-asset-info h5 { font-size:12.5px; line-height:17px; }
 .dbn-cfg .dbn-studio-asset-info p, .dbn-cfg .dbn-studio-asset-info time { font-size:11.5px; line-height:16px; }
 .dbn-cfg .dbn-studio-asset-switches label { font-size:11.5px; }
 .dbn-cfg .dbn-studio-actions { gap:6px; margin:10px 0; }
}
/* field columns at rail width only; kept out of the media block so the narrow
   studio-form stack (max-width:479px) still wins on a small panel. */
@container studio (min-width:880px) {
 .dbn-cfg .dbn-cfg-field { grid-template-columns:96px minmax(0,1fr); }
}
/* Nexus Studio: compact visual controls inside full-size hit areas. */
.dbn-cfg[data-ui-theme] {
  --dbn-line:color-mix(in srgb,var(--dbn-fg) 10%,transparent);
  --dbn-line2:color-mix(in srgb,var(--dbn-fg) 15%,transparent);
  --dbn-fill:color-mix(in srgb,var(--dbn-fg) 6%,transparent);
  border-color:var(--dbn-line2); border-radius:18px; box-shadow:0 12px 38px #0002;
}
.dbn-cfg[data-ui-theme=dark] { --dbn-acc:#83ede9; }
@supports (backdrop-filter:blur(1px)) {
 @media (prefers-reduced-transparency:no-preference) {
  .dbn-cfg[data-ui-theme] { background:color-mix(in srgb,var(--dbn-panel) 93%,transparent); backdrop-filter:blur(24px) saturate(110%); }
 }
}
.dbn-cfg .dbn-brand,.dbn-cfg .dbn-studio-tab,.dbn-cfg .dbn-quick,.dbn-cfg .dbn-modes span { display:flex; align-items:center; gap:10px; }
.dbn-cfg .dbn-brand { font:650 17px/24px 'Segoe UI',sans-serif; letter-spacing:-.4px; margin-right:4px; }
.dbn-cfg .dbn-brand svg { color:var(--dbn-acc); }
.dbn-cfg .dbn-cfg-bar { gap:5px; padding:8px 16px; }
.dbn-cfg .dbn-cfg-btn { background:var(--dbn-fill); border-color:transparent; box-shadow:none; padding:0 12px; height:auto; min-height:44px; }
.dbn-cfg .dbn-cfg-btn:hover { background:var(--dbn-hover); border-color:var(--dbn-line2); }
.dbn-cfg .dbn-cfg-btn--primary,.dbn-cfg .dbn-cfg-btn--primary:hover { color:var(--dbn-panel); background:var(--dbn-acc); font-weight:650; padding-inline:19px; }
.dbn-cfg .dbn-cfg-btn--ghost,.dbn-cfg .dbn-studio-panel-head .dbn-cfg-btn { background:transparent; color:var(--dbn-fg2); }
.dbn-cfg .dbn-cfg-body { padding:12px 20px 18px; }
.dbn-cfg .dbn-cfg-body > [data-dirty] { margin:0 0 8px; font-size:12px; }
.dbn-cfg .dbn-cfg-body > [data-dirty=true] { color:var(--dbn-warn); }
.dbn-cfg .dbn-rail { min-width:0; align-self:start; }
.dbn-cfg .dbn-studio-search { margin:0 0 9px; grid-template-columns:minmax(0,1fr); gap:4px; }
.dbn-cfg .dbn-studio-search-results button { white-space:normal; overflow-wrap:anywhere; padding:5px; height:auto; flex:none; }
.dbn-cfg .dbn-studio-nav { border:0; background:transparent; gap:0; padding:0; }
.dbn-cfg .dbn-studio-tab { justify-content:flex-start; border:0; }
.dbn-cfg .dbn-studio-tab[aria-selected=true] { background:var(--dbn-acc-soft); color:var(--dbn-acc); }
.dbn-cfg .dbn-studio-panel-head { margin:0 0 12px; }
.dbn-cfg .dbn-studio-panel-head h3 { font-size:19px; letter-spacing:.3px; }
.dbn-cfg .dbn-studio-panel-head .dbn-cfg-grid { display:block; }
.dbn-cfg .dbn-studio-panel-head .dbn-cfg-field { display:flex; align-items:center; gap:10px; }
.dbn-cfg .dbn-studio-panel-head .dbn-cfg-label { width:auto; }
.dbn-cfg .dbn-cfg-sub { background:transparent; border:0; padding:0 0 14px; margin:0 0 10px; }
.dbn-cfg .dbn-cfg-subtitle { color:var(--dbn-fg); font-size:14px; padding:0 0 10px; margin-bottom:9px; border-bottom:1px solid var(--dbn-line); }
.dbn-cfg .dbn-cfg-grid { row-gap:5px; column-gap:18px; }
.dbn-cfg .dbn-cfg-field { row-gap:0; }
.dbn-cfg .dbn-cfg-field:focus-within { background:transparent; }
.dbn-cfg .dbn-cfg-hint { margin:0 0 4px; font-size:12px; }
.dbn-cfg .dbn-cfg-control:has(> .dbn-cfg-check) { justify-content:flex-end; }
.dbn-cfg .dbn-cfg-input,.dbn-cfg .dbn-cfg-select { background:var(--dbn-fill); border-color:var(--dbn-line2); box-shadow:none; }
.dbn-cfg .dbn-cfg-select { padding-right:32px; text-overflow:ellipsis; }
.dbn-cfg .dbn-cfg-input:focus,.dbn-cfg .dbn-cfg-select:focus { border-color:var(--dbn-acc); }
.dbn-cfg .dbn-cfg-select option { color:var(--dbn-fg); background:var(--dbn-panel); }
.dbn-cfg .dbn-cfg-check,.dbn-cfg .dbn-cfg-check:checked { appearance:none; position:relative; width:44px; min-width:44px; height:44px; border:0; border-radius:8px; background:transparent; box-shadow:none; }
.dbn-cfg .dbn-cfg-check::after { content:""; position:absolute; inset:12px 4px; background:var(--dbn-fg2); border-radius:12px; opacity:.68; }
.dbn-cfg .dbn-cfg-check:checked::after { background:var(--dbn-acc); opacity:1; }
.dbn-cfg .dbn-cfg-check::before,.dbn-cfg .dbn-cfg-check:checked::before { position:absolute; z-index:1; top:15px; left:7px; width:14px; height:14px; border-radius:50%; background:var(--dbn-panel); }
.dbn-cfg .dbn-cfg-check:checked::before { transform:translateX(16px); }
.dbn-cfg .dbn-cfg-range::-webkit-slider-thumb { background:var(--dbn-acc); border:none; box-shadow:none; width:14px; height:14px; margin-top:-5px; }
.dbn-cfg .dbn-cfg-range::-webkit-slider-runnable-track { height:4px; background:linear-gradient(to right,var(--dbn-acc) var(--pct),var(--dbn-line2) var(--pct)); }
.dbn-cfg .dbn-mix .dbn-cfg-grid { grid-template-columns:minmax(0,1fr); gap:0; }
.dbn-cfg .dbn-mix .dbn-cfg-field:nth-child(2) { padding-bottom:7px; margin-bottom:7px; border-bottom:1px solid var(--dbn-line); border-radius:0; }
.dbn-cfg .dbn-studio-identity { background:radial-gradient(ellipse at 90% 0,var(--dbn-acc-soft),transparent 80%),repeating-linear-gradient(120deg,var(--dbn-fill) 0 1px,transparent 1px 6px),var(--dbn-panel); border-color:var(--dbn-line2); min-width:0; }
.dbn-cfg .dbn-studio-identity-text strong { font-size:18px; }
.dbn-cfg .dbn-identity-editor .dbn-cfg-grid { grid-template-columns:minmax(0,1fr); }
.dbn-cfg .dbn-tools,.dbn-cfg .dbn-diagnostics { margin:8px 0; border-block:1px solid var(--dbn-line); }
.dbn-cfg :is(.dbn-tools,.dbn-diagnostics) summary { cursor:pointer; padding:12px 3px; color:var(--dbn-acc); }
.dbn-cfg .dbn-studio-actions { gap:6px; align-items:center; margin:6px 0; }
.dbn-cfg .dbn-studio-asset { border-color:var(--dbn-line); background:var(--dbn-fill); }
.dbn-cfg .dbn-studio-asset:hover { border-color:var(--dbn-acc); }
.dbn-cfg .dbn-studio-asset-thumb { border:0; }
.dbn-cfg .dbn-studio-asset-grid[data-asset-view=grid] { grid-template-columns:repeat(auto-fill,minmax(min(100%,201px),1fr)); }
.dbn-cfg .dbn-studio-asset-switches,.dbn-cfg .dbn-studio-asset-switches label { gap:3px; padding:0; justify-content:space-around; }
.dbn-cfg .dbn-studio-asset-info { padding:10px 12px 2px; }
.dbn-cfg .dbn-studio-asset-info p { margin:1px 0; }
.dbn-cfg .dbn-studio-asset-filters { grid-template-columns:repeat(auto-fit,minmax(min(100%,138px),1fr)); gap:9px; }
.dbn-cfg .dbn-studio-asset-filters .dbn-cfg-field { display:block; }
.dbn-cfg .dbn-studio-asset-filters .dbn-cfg-label { font-size:12px; min-height:0; color:var(--dbn-fg2); }
.dbn-cfg [data-mode] { --tone:#75ede9; }
.dbn-cfg [data-mode=assets] { --tone:#86baff; }
.dbn-cfg [data-mode=logo] { --tone:#c0acff; }
.dbn-cfg [data-mode=shuffle] { --tone:#ffbe92; }
.dbn-cfg .dbn-hero {
  position:relative; isolation:isolate; overflow:hidden; padding:26px 5%; border-radius:14px;
  background:radial-gradient(circle at 76% 45%,color-mix(in srgb,var(--tone) 34%,#08101e),transparent 36%),#07141f;
  color:#f4fbff; box-shadow:inset 0 0 0 1px #ffffff15;
}
.dbn-cfg .dbn-hero:before { content:""; position:absolute; inset:0; background:radial-gradient(#ffffff40 .7px,transparent 1px) 0 0 / 17px 17px; mask-image:linear-gradient(90deg,transparent,#000); z-index:-2; }
.dbn-cfg .dbn-hero small { color:var(--tone); font:600 11px/16px Consolas,monospace; letter-spacing:2px; }
.dbn-cfg .dbn-hero strong { display:block; font:650 clamp(23px,5cqi,39px)/1.35 "Segoe UI","Microsoft YaHei",sans-serif; letter-spacing:-.6px; margin:7px 0 17px; }
.dbn-cfg .dbn-hero .dbn-cfg-btn { background:#ffffff15; color:white; gap:8px; border-radius:30px; display:inline-flex; align-items:center; }
.dbn-cfg .dbn-hero .dbn-cfg-btn:hover { background:#ffffff30; }
.dbn-cfg .dbn-orbit { position:absolute; z-index:-1; width:34%; aspect-ratio:1; top:52%; left:75%; transform:translate(-50%,-50%) rotate(-23deg); border-radius:50%; border:1px solid var(--tone); color:var(--tone); background:radial-gradient(ellipse at 72% 18%,#ffffff19,transparent 48%),radial-gradient(circle at 35% 56%,#061320 18%,transparent); box-shadow:0 0 28px -7px currentColor,inset -6px 5px 20px -12px currentColor; }
.dbn-cfg .dbn-orbit i,.dbn-cfg .dbn-orbit:before,.dbn-cfg .dbn-orbit:after { position:absolute; border:1px solid; border-radius:50%; content:""; inset:0 16%; opacity:.46; }
.dbn-cfg .dbn-orbit i:nth-child(2) { inset:0 34%; }
.dbn-cfg .dbn-orbit i:nth-child(3) { inset:34% 0; }
.dbn-cfg .dbn-orbit:before { inset:31% -32%; opacity:.85; }
.dbn-cfg .dbn-orbit:after { inset:-8%; border:2px dotted; }
.dbn-cfg .dbn-modes { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:9px; margin:14px 0 18px; }
.dbn-cfg .dbn-modes button,.dbn-cfg .dbn-segments button { font:inherit; color:var(--dbn-fg); border:1px solid transparent; cursor:pointer; min-width:44px; min-height:44px; border-radius:8px; padding:6px 10px; background:var(--dbn-fill); }
.dbn-cfg .dbn-modes button { position:relative; text-align:left; padding:12px; background:linear-gradient(130deg,color-mix(in srgb,var(--tone) 13%,transparent),transparent),var(--dbn-fill); }
.dbn-cfg .dbn-modes span { flex-direction:column; align-items:flex-start; gap:9px; }
.dbn-cfg .dbn-modes svg { color:color-mix(in srgb,var(--tone) 68%,var(--dbn-fg)); width:20px; height:20px; }
.dbn-cfg .dbn-modes button > svg { position:absolute; right:9px; top:10px; color:var(--dbn-acc); }
.dbn-cfg .dbn-modes button[aria-pressed=true],.dbn-cfg .dbn-modes button:hover { border-color:var(--dbn-acc); color:var(--dbn-acc); }
.dbn-cfg .dbn-quick { border-top:1px solid var(--dbn-line); justify-content:space-between; flex-wrap:wrap; margin:0; padding:7px 0; min-height:58px; }
.dbn-cfg .dbn-segments { display:flex; flex-wrap:wrap; gap:2px; }
.dbn-cfg .dbn-segments button { background:transparent; color:var(--dbn-fg2); }
.dbn-cfg .dbn-segments button:hover,.dbn-cfg .dbn-segments button[aria-pressed=true] { background:var(--dbn-acc-soft); color:var(--dbn-acc); }
.dbn-cfg .dbn-quick .dbn-cfg-range { max-width:260px; margin-left:auto; flex:1; }
@media (pointer:fine) {
 .dbn-cfg .dbn-cfg-btn,.dbn-cfg .dbn-cfg-input:not(textarea),.dbn-cfg .dbn-cfg-select,.dbn-cfg .dbn-studio-tab,.dbn-cfg .dbn-segments button { border-block:5px solid transparent; background-clip:padding-box; border-radius:11px; }
 .dbn-cfg .dbn-cfg-input:not(textarea),.dbn-cfg .dbn-cfg-select { border-inline:0; padding-block:0; }
}
@container studio (min-width:880px) {
 .dbn-cfg .dbn-studio-layout { grid-template-columns:158px minmax(0,1fr); gap:23px; }
 .dbn-cfg .dbn-rail { position:sticky; top:76px; max-height:calc(100vh - 96px); overflow:auto; padding:4px; }
}
@container studio-form (min-width:690px) {
 .dbn-cfg .dbn-identity-editor { display:grid; grid-template-columns:minmax(0,1fr) minmax(340px,49%); align-items:start; gap:18px; }
 .dbn-cfg .dbn-identity-editor figure { position:sticky; top:85px; }
 .dbn-cfg .dbn-identity-editor .dbn-studio-identity-body { grid-template-columns:88px minmax(0,1fr); }
 .dbn-cfg .dbn-identity-editor .dbn-studio-photo { width:88px; height:88px; }
 .dbn-cfg .dbn-identity-editor .dbn-studio-identity-body > :nth-child(3) { grid-column:1/-1; }
}
@container studio-form (max-width:560px) {
 .dbn-cfg .dbn-modes { grid-template-columns:repeat(2,minmax(0,1fr)); }
 .dbn-cfg .dbn-hero { padding:18px; }
 .dbn-cfg .dbn-orbit { opacity:.55; }
}
@container studio (max-width:640px) {
 .dbn-cfg .dbn-cfg-body { padding:10px; }
 .dbn-cfg .dbn-cfg-bar { position:static; padding:10px; }
 .dbn-cfg .dbn-studio-tab { padding:4px; gap:5px; font-size:12px; }
 .dbn-cfg .dbn-brand { font-size:15px; }
}
.dbn-cfg .dbn-studio-tab[aria-selected=true] { border-color:transparent; background-clip:padding-box; }
.dbn-cfg .dbn-studio-asset-grid>p { grid-column:1/-1; }
.dbn-cfg .dbn-hero canvas { position:absolute; right:0; top:0; height:100%; width:62%; z-index:-1; mask-image:linear-gradient(90deg,transparent,#000 23%); }
.dbn-cfg .dbn-hero[data-mode=assets] .dbn-orbit { border-radius:8px; width:27%; transform:translate(-50%,-50%) rotate(28deg); box-shadow:12px 12px 0 #86baff40,24px 24px 0 #86baff22; }
.dbn-cfg .dbn-hero[data-mode=logo] .dbn-orbit { border-radius:22%; transform:translate(-50%,-50%) rotate(45deg); }
.dbn-cfg .dbn-hero[data-mode=logo] .dbn-orbit i,.dbn-cfg .dbn-hero[data-mode=assets] .dbn-orbit i { inset:14%; border-radius:inherit; }
.dbn-cfg .dbn-hero[data-mode=logo] .dbn-orbit i:nth-child(2),.dbn-cfg .dbn-hero[data-mode=assets] .dbn-orbit i:nth-child(2) { inset:25%; }
.dbn-cfg .dbn-scene { display:flex; align-items:center; gap:12px; margin:0 0 17px; padding:12px; border-radius:12px; background:var(--dbn-fill); flex-wrap:wrap; }
.dbn-cfg .dbn-scene strong { display:block; margin-bottom:4px; }
.dbn-cfg .dbn-scene small { font-size:12px; color:var(--dbn-fg2); }
.dbn-cfg .dbn-sample { width:94px; height:56px; background:#091725; border-radius:7px; overflow:hidden; }
.dbn-cfg .dbn-sample span { display:grid; place-items:center; width:100%; height:100%; color:white; background:linear-gradient(125deg,#15474b,#328b94 65%,#6082b7); }
.dbn-cfg .dbn-sample svg { width:24px; height:24px; }
.dbn-cfg .dbn-step { flex:auto; min-width:0; overflow-wrap:anywhere; }
.dbn-cfg .dbn-jump { display:flex; gap:5px; flex-wrap:wrap; margin:0 0 10px; }
.dbn-cfg .dbn-jump button { font-size:12px; color:var(--dbn-fg2); padding-inline:9px; }
.dbn-cfg .dbn-cfg-subtitle { scroll-margin-top:100px; }
@container studio-form (min-width:570px) {
 .dbn-cfg .dbn-cfg-field:has(> .dbn-cfg-control > .dbn-cfg-check) { grid-template-columns:1fr auto; }
 .dbn-cfg .dbn-cfg-field:has(> .dbn-cfg-control > .dbn-cfg-check) .dbn-cfg-hint { grid-column:1/-1; }
 .dbn-cfg [data-group="屏保"] .dbn-cfg-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@container studio-form (max-width:480px) {
 .dbn-cfg .dbn-hero canvas { opacity:.48; }
 .dbn-cfg .dbn-cfg-field:has(> .dbn-cfg-control > .dbn-cfg-check) { grid-template-columns:minmax(0,1fr) auto; }
}
.dbn-cfg .dbn-studio-asset-thumb { position:relative; }
.dbn-cfg .dbn-open-media { position:absolute; inset:0; display:grid; place-items:center; color:white; background:#0001; border:0; cursor:pointer; }
.dbn-cfg .dbn-open-media:hover,.dbn-cfg .dbn-open-media:focus-visible { background:#0004; }
.dbn-cfg .dbn-open-media svg { width:32px; height:32px; padding:7px; border-radius:50%; background:#0008; }
.dbn-cfg .dbn-lightbox { background:var(--dbn-panel); color:var(--dbn-fg); border:1px solid var(--dbn-line2); padding:12px; border-radius:16px; width:min(900px,90vw); }
.dbn-cfg .dbn-lightbox::backdrop { background:#02070ac9; }
.dbn-cfg .dbn-lightbox :is(img,video) { display:block; width:100%; max-height:72vh; object-fit:contain; background:#000; }
.dbn-cfg .dbn-lightbox header { display:flex; align-items:center; justify-content:space-between; overflow-wrap:anywhere; margin-bottom:8px; gap:10px; }
.dbn-cfg .dbn-lightbox button { flex:none; }
.dbn-cfg .dbn-drop { border:1px dashed var(--dbn-line2); padding:12px; margin:9px 0; border-radius:10px; color:var(--dbn-fg2); }
.dbn-cfg .dbn-drop[data-over=true] { border-color:var(--dbn-acc); background:var(--dbn-acc-soft); }

@media (prefers-reduced-motion:reduce) { .dbn-cfg .dbn-demo { display:none } .dbn-cfg * { transition:none !important; animation:none !important; scroll-behavior:auto !important; } }
`

    var editorListeners = []
    var editorError = ''
    function editorChanged() {
      editorListeners.slice().forEach(function (listener) { listener() })
    }

    function createMediaProbeQueue() {
      var running = 0, pending = [], jobs = [], scheduled = false
      function schedule() { if (scheduled) return; scheduled = true; Promise.resolve().then(function () { scheduled = false; while (running < 2 && pending.length) { var task = pending.shift(); if (task.cancelled) continue; task.running = true; running++; task.cleanup = task.start(task.release) } }) }
      function enqueue(start) {
        var task = { start: start, cancelled: false, running: false, released: false, cleanup: null }
        task.release = function () { if (task.released) return; task.released = true; if (task.running) { running--; task.running = false }; jobs = jobs.filter(function (job) { return job !== task }); schedule() }
        task.cancel = function () { if (task.cancelled) return; task.cancelled = true; if (task.cleanup) task.cleanup(); task.release() }
        jobs.push(task); pending.push(task); schedule(); return task.cancel
      }
      return { enqueue: enqueue, cancelAll: function () { jobs.slice().forEach(function (task) { task.cancel() }); pending = [] } }
    }
    function probeMedia(item, receive) {
      var media = null, timer = null, finished = false, details = null
      function cleanup() {
        if (timer !== null) window.clearTimeout(timer)
        if (!media) return
        media.onload = media.onerror = media.onloadedmetadata = media.onloadeddata = media.onseeked = null
        if (item.kind === 'video') { try { media.pause() } catch (failure) {} }
        media.removeAttribute('src')
        if (item.kind === 'video') { try { media.load() } catch (failure) {} }
      }
      function finish(result) { if (finished) return; finished = true; cleanup(); receive(result) }
      function snapshot(width, height, duration) {
        var result = { width: width, height: height, duration: duration, message: width + ' × ' + height + (Number.isFinite(duration) ? ' · ' + duration.toFixed(1) + ' 秒' : item.kind === 'video' ? ' · 时长未知' : '') }
        try {
          var canvas = document.createElement('canvas'), context = canvas.getContext('2d')
          canvas.width = 320; canvas.height = 180
          if (context && (item.kind !== 'video' || media.readyState >= 2)) { var ratio = Math.min(canvas.width / width, canvas.height / height), w = width * ratio, h = height * ratio; context.fillStyle = '#141b24'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(media, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h); result.thumbnail = canvas.toDataURL('image/jpeg', 0.72) }
        } catch (failure) { result.message += ' · 缩略图未生成' }
        return result
      }
      try {
        var url = new window.URL(item.url, window.location.href)
        if (url.origin !== new window.URL(window.location.href).origin || url.pathname.indexOf(ROUTE + '/media/') !== 0) throw new Error('媒体 URL 不属于本机素材路由')
        media = document.createElement(item.kind === 'video' ? 'video' : 'img')
        media.onerror = function () { finish({ message: '读取或解码失败 · 分辨率 / 时长未知' }) }
        if (item.kind === 'video') {
          media.preload = 'metadata'; media.muted = true; media.playsInline = true
          media.onloadedmetadata = function () {
            var width = media.videoWidth, height = media.videoHeight
            if (!width || !height || width * height > 67108864) { finish({ message: '尺寸未知或超过探测上限' }); return }
            details = snapshot(width, height, media.duration)
            // Skip the opening fade. Cap seeking for long local videos.
            var target = Number.isFinite(media.duration) ? Math.min(5, media.duration * 0.46) : 0
            if (!target && media.readyState >= 2) { finish(details); return }
            try { media.currentTime = target } catch (failure) { finish(details) }
          }
          media.onloadeddata = media.onseeked = function () {
            if (details && !media.seeking && media.readyState >= 2) finish(snapshot(details.width, details.height, details.duration))
          }
        } else {
          media.onload = function () { var width = media.naturalWidth, height = media.naturalHeight; if (!width || !height || width * height > 67108864) finish({ message: '尺寸未知或超过探测上限' }); else finish(snapshot(width, height)) }
        }
        timer = window.setTimeout(function () { finish(details || { message: '读取超时 · 分辨率 / 时长未知' }) }, 8000)
        media.src = url.href
      } catch (failure) { Promise.resolve().then(function () { finish({ message: '读取受限 · 分辨率 / 时长未知' }) }) }
      return function () { finished = true; cleanup() }
    }
    function AssetThumbnail(props) {
      var h = React.createElement, node = React.useRef(null)
      React.useEffect(function () {
        if (!props.active || props.metadata || !props.item.url || props.item.status !== 'available' || ['image', 'video'].indexOf(props.item.kind) < 0 || !node.current) return
        var closed = false, cancel = null, observer = null
        function start() { if (closed || cancel) return; cancel = props.queue.enqueue(function (release) { return probeMedia(props.item, function (result) { if (!closed) props.receive(props.cacheKey, result); release() }) }) }
        function stop() { if (cancel) cancel(); cancel = null }
        function check() { var rect = node.current && node.current.getBoundingClientRect(); if (rect && rect.bottom >= 0 && rect.top <= window.innerHeight && rect.right >= 0 && rect.left <= window.innerWidth) start(); else stop() }
        if (typeof window.IntersectionObserver === 'function') { observer = new window.IntersectionObserver(function (entries) { entries.forEach(function (entry) { if (entry.isIntersecting) start(); else stop() }) }, { rootMargin: '0px' }); observer.observe(node.current) }
        else { check(); window.addEventListener('scroll', check, true); window.addEventListener('resize', check) }
        return function () { closed = true; if (observer) observer.disconnect(); else { window.removeEventListener('scroll', check, true); window.removeEventListener('resize', check) }; stop() }
      }, [props.active, props.cacheKey, props.metadata, props.queue])
      var opened = React.useState(false), dialog = React.useRef(null)
      var ready = props.metadata && props.metadata.thumbnail
      React.useEffect(function () {
        if (opened[0] && dialog.current && !dialog.current.open) dialog.current.showModal()
        if (!props.active && opened[0]) opened[1](false)
      }, [opened[0], props.active])
      // A successful probe has already verified the local media URL and its cache key.
      return h('div', { ref: node, className: 'dbn-studio-asset-thumb', 'data-asset-probe': props.item.id, 'aria-label': props.item.name + ' 缩略图' },
        ready ? h('img', { src: props.metadata.thumbnail, width: 160, height: 90, alt: props.item.name + ' 的真实缩略图' }) : h('span', null, props.metadata ? props.metadata.message : props.item.status === 'available' ? '待可见时探测' : props.statusLabel),
        ready ? h('button', { type: 'button', className: 'dbn-open-media', 'aria-label': '预览素材 ' + props.item.name, onClick: function () { opened[1](true) } },
          h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 }, h('path', { d: props.item.kind === 'video' ? 'M6 3l14 9-14 9z' : 'M3 10V3h7m4 0h7v7M3 14v7h7m4 0h7v-7' }))) : null,
        ready && props.active && opened[0] ? h('dialog', { ref: dialog, className: 'dbn-lightbox', 'aria-label': props.item.name, onClose: function () { opened[1](false) } },
          h('header', null, props.item.name, h('button', { className: 'dbn-cfg-btn', type: 'button', onClick: function () { dialog.current.close() } }, '关闭预览')),
          props.item.kind === 'video' ? h('video', { controls: true, muted: true, playsInline: true, src: props.item.url, autoPlay: true }) : h('img', { src: props.item.url, alt: props.item.name })) : null)
    }

    function BootNexusCard() {
      var h = React.createElement
      var state = React.useState(null)
      var payload = state[0]
      var setPayload = state[1]
      var draftState = React.useState(null)
      var draft = draftState[0]
      var setDraft = draftState[1]
      var statusState = React.useState('loading')
      var status = statusState[0]
      var setStatus = statusState[1]
      var errorState = React.useState('')
      var error = errorState[0]
      var setError = errorState[1]
      var openState = React.useState(true)
      var open = openState[0]
      var setOpen = openState[1]
      var editorState = React.useState(null)
      var engineDraft = editorState[0]
      var setEngineDraft = editorState[1]
      var editorFailureState = React.useState('')
      var editorFailure = editorFailureState[0]
      var setEditorFailure = editorFailureState[1]
      var assetState = React.useState(false)
      var assetBusy = assetState[0]
      var setAssetBusy = assetState[1]
      var musicPathInput = React.useRef(null)
      var assetProbeQueue = React.useRef(null)
      if (!assetProbeQueue.current) assetProbeQueue.current = createMediaProbeQueue()
      var copyState = React.useState('')
      var musicPathMessage = copyState[0]
      var setMusicPathMessage = copyState[1]
      var zoneState = React.useState('overview')
      var activeZone = zoneState[0]
      var setActiveZone = zoneState[1]
      var navState = React.useState('overview')
      var navFocus = navState[0]
      var setNavFocus = navState[1]
      var issueState = React.useState([])
      var issues = issueState[0]
      var setIssues = issueState[1]
      var transferState = React.useState('')
      var exportText = transferState[0], setExportText = transferState[1]
      var deleteState = React.useState(null)
      var pendingDelete = deleteState[0], setPendingDelete = deleteState[1]
      var searchState = React.useState('')
      var searchQuery = searchState[0], setSearchQuery = searchState[1]
      var libraryState = React.useState(null)
      var assetLibrary = libraryState[0], setAssetLibrary = libraryState[1]
      var libraryBusyState = React.useState('')
      var libraryBusy = libraryBusyState[0], setLibraryBusy = libraryBusyState[1]
      var libraryMessageState = React.useState('')
      var libraryMessage = libraryMessageState[0], setLibraryMessage = libraryMessageState[1]
      var libraryErrorState = React.useState('')
      var libraryError = libraryErrorState[0], setLibraryError = libraryErrorState[1]
      var assetSearchState = React.useState(''), assetSearch = assetSearchState[0], setAssetSearch = assetSearchState[1]
      var assetPoolState = React.useState('all'), assetPool = assetPoolState[0], setAssetPool = assetPoolState[1]
      var assetKindState = React.useState('all'), assetKind = assetKindState[0], setAssetKind = assetKindState[1]
      var assetFilterState = React.useState('all'), assetFilter = assetFilterState[0], setAssetFilter = assetFilterState[1]
      var assetSortState = React.useState('name'), assetSort = assetSortState[0], setAssetSort = assetSortState[1]
      var assetViewState = React.useState('grid'), assetView = assetViewState[0], setAssetView = assetViewState[1]
      var assetSelectionState = React.useState([]), assetSelection = assetSelectionState[0], setAssetSelection = assetSelectionState[1]
      var assetTargetState = React.useState('clips'), assetTarget = assetTargetState[0], setAssetTarget = assetTargetState[1]
      var metadataState = React.useState({}), assetMetadata = metadataState[0], setAssetMetadata = metadataState[1]
      var themeState = React.useState('auto')
      var uiTheme = themeState[0], setUiTheme = themeState[1]
      var instance = React.useRef(null)
      if (!instance.current) instance.current = 'dbn-studio-' + (++studioSequence)
      var baselineState = React.useState(null)
      var baseline = baselineState[0]
      var setBaseline = baselineState[1]
      var previewState = React.useState('')
      var previewMessage = previewState[0]
      var setPreviewMessage = previewState[1]
      var life = React.useRef({ mounted: false, action: false, saving: false, load: 0, editRevision: 0, preview: 0, draft: null, engine: null, baseline: null, history: [] })
      function setSavedBaseline(value) { life.current.baseline = value; setBaseline(value) }
      function changeDraft(config, engine, remember) {
        if (remember !== false && life.current.draft) {
          life.current.history.push({ config: clone(life.current.draft), engine: clone(life.current.engine) })
          if (life.current.history.length > 30) life.current.history.shift()
        }
        life.current.draft = config
        life.current.engine = engine
        life.current.editRevision += 1
        setDraft(config)
        setEngineDraft(engine)
        if (!life.current.saving) setStatus('idle')
        setError('')
        setIssues([])
      }
      function currentEditor() {
        var editor = window.__DBN_550C_EDITOR__
        return editor && editor.active() ? editor : null
      }
      function readEditor() {
        var editor = currentEditor()
        try {
          var value = editor ? clone(editor.settings.read()) : null
          if (!life.current.engine && value) {
            life.current.engine = value
            setEngineDraft(value)
            if (life.current.baseline) setSavedBaseline(Object.assign({}, life.current.baseline, { engine: clone(value) }))
          }
          setEditorFailure(editorError)
        } catch (failure) { setEditorFailure(String(failure.message || failure)) }
      }

      function fieldId(path) { return instance.current + '-field-' + encodeURIComponent(path) }
      var uid = 0
      function nextId(prefix, key) { uid += 1; return instance.current + '-' + prefix + '-' + (key ? encodeURIComponent(key) : uid) }
      var descriptors = payload && payload.schema && payload.schema.fields || {}
      function focusId(id) {
        var run = function () { if (!life.current.mounted) return; var node = document.getElementById(id); if (node && node.closest) { var folded = node.closest('details'); if (folded) folded.open = true }; if (node && typeof node.focus === 'function') node.focus() }
        if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(run)
        else window.setTimeout(run, 0)
      }
      function stopAudition() { var editor = currentEditor(); if (editor) { try { editor.settings.stopMusic() } catch (failure) { setError(String(failure.message || failure)) } } }
      function activateZone(zone) {
        if (zone !== activeZone) cancelMusicJob()
        if (zone !== activeZone && (activeZone === 'audio' || activeZone === 'assets')) stopAudition()
        if (zone !== 'assets' && assetProbeQueue.current) assetProbeQueue.current.cancelAll()
        if (zone !== 'identity') cancelIdentityJob()
        setActiveZone(zone); setNavFocus(zone)
      }
      function navKey(event, zone) {
        var index = STUDIO_ZONES.findIndex(function (item) { return item[0] === zone })
        var next = index
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % STUDIO_ZONES.length
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + STUDIO_ZONES.length - 1) % STUDIO_ZONES.length
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = STUDIO_ZONES.length - 1
        else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activateZone(zone); return }
        else return
        event.preventDefault(); setNavFocus(STUDIO_ZONES[next][0]); focusId(instance.current + '-tab-' + STUDIO_ZONES[next][0])
      }
      function undoDraft() {
        var previous = life.current.history.pop()
        if (!previous) return
        if (previous.engine && life.current.engine) previous.engine.tracks = clone(life.current.engine.tracks)
        changeDraft(previous.config, previous.engine, false)
      }
      function resetDraft(zone) {
        var defaults = payload && payload.defaults
        if (!defaults) return
        var next = clone(life.current.draft)
        function resetLeaves(value, prefix) {
          Object.keys(value || {}).forEach(function (key) {
            var path = prefix ? prefix + '.' + key : key
            if (path === 'extensions' || path === 'legacy' || path === 'schemaVersion' || path === 'media.disabledClips' || path === 'media.disabledSavers') return
            if (value[key] && typeof value[key] === 'object' && !Array.isArray(value[key])) resetLeaves(value[key], path)
            else if (!zone || fieldOwner(path, descriptors) === zone) next = setIn(next, path.split('.'), clone(value[key]))
          })
        }
        resetLeaves(defaults, '')
        if (next.extensions && next.extensions.suite) Object.keys(SUITE_ZONES).forEach(function (key) { if (!zone || SUITE_ZONES[key] === zone) delete next.extensions.suite[key] })
        var engine = clone(life.current.engine)
        var editor = currentEditor()
        if (engine && editor && typeof editor.settings.defaults === 'function') {
          var engineDefaults = editor.settings.defaults()
          function resetEngine(value, prefix) {
            Object.keys(value || {}).forEach(function (key) {
              if (key === 'tracks') return
              var path = prefix ? prefix + '.' + key : key
              if (value[key] && typeof value[key] === 'object' && !Array.isArray(value[key])) resetEngine(value[key], path)
              else if (!zone || fieldOwner('engine.' + path, descriptors) === zone) engine = setIn(engine, path.split('.'), clone(value[key]))
            })
          }
          resetEngine(engineDefaults, '')
        }
        changeDraft(next, engine)
      }
      function validateDraft(config, engine) {
        var result = []
        Object.keys(descriptors).forEach(function (path) {
          var d = descriptors[path], value = pathValue(config, path), message = ''
          if (value === undefined) return
          if (d.type === 'array') { if (!Array.isArray(value) || (d.maxItems && value.length > d.maxItems) || value.some(function (item) { return typeof item !== (d.itemType || 'string') || (d.maxLength && item.length > d.maxLength) || !item.length })) message = '素材清单格式或数量超出范围'
          } else if (d.type === 'object') { if (!value || typeof value !== 'object' || Array.isArray(value)) message = '应为配置对象'
          } else if (typeof value !== d.type) message = '字段类型应为 ' + d.type
          else if (d.type === 'number' && (!Number.isFinite(value) || (d.min !== undefined && value < d.min) || (d.max !== undefined && value > d.max) || (d.integer && !Number.isInteger(value)))) message = '请输入 ' + d.min + '–' + d.max + (d.unit ? ' ' + d.unit : '')
          else if (d.enum && d.enum.indexOf(value) < 0) message = '请选择可用选项'
          else if (d.maxLength && value.length > d.maxLength) message = '最长 ' + d.maxLength + ' 字符'
          if (message) result.push({ path: path, message: message })
        })
        var editor = currentEditor(), qrTooLong = engine && typeof engine.qrText === 'string' && engine.qrText.length > 400
        if (qrTooLong) result.push({ path: 'engine.qrText', message: '二维码内容最多 400 字符' })
        if (engine && editor && !qrTooLong && typeof editor.settings.validate === 'function') {
          try { editor.settings.validate(engine) } catch (failure) { result.push({ path: 'engine', message: String(failure.message || failure) }) }
        }
        return result
      }
      function checkDraft() {
        var result = validateDraft(life.current.draft, life.current.engine)
        setIssues(result)
        if (result.length) setError('草稿有 ' + result.length + ' 项需要修正。')
        else { setError(''); setPreviewMessage('草稿校验通过；尚未保存。') }
        return !result.length
      }
      function focusIssue(path) { activateZone(fieldOwner(path, descriptors)); focusId(fieldId(path)) }

      function exportConfig() {
        var value = JSON.stringify({ format: 'nexus-studio-config/v1', exportedAt: new Date().toISOString(), config: clone(life.current.draft) }, null, 2)
        setExportText(value)
        activateZone('advanced')
        return value
      }
      function downloadConfig() {
        if (!exportText || !window.Blob || !window.URL || !window.URL.createObjectURL) return
        var url = window.URL.createObjectURL(new window.Blob([exportText], { type: 'application/json;charset=utf-8' }))
        var anchor = document.createElement('a')
        anchor.href = url; anchor.download = 'nexus-studio-config.json'; anchor.click()
        window.setTimeout(function () { window.URL.revokeObjectURL(url) }, 0)
      }
      function importConfig(file) {
        if (!file) return Promise.resolve(false)
        return Promise.resolve().then(function () {
          if (file.size > 1048576) throw new Error('配置文件请控制在 1 MB 以内')
          if (typeof file.text !== 'function') throw new Error('当前浏览器不支持读取此文件')
          return file.text()
        }).then(function (text) {
          if (!life.current.mounted) return false
          var parsed = JSON.parse(text)
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('配置应为 JSON 对象')
          if (parsed.format && parsed.format !== 'nexus-studio-config/v1') throw new Error('配置格式版本不受支持')
          var incoming = parsed.format ? parsed.config : parsed
          if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) throw new Error('缺少配置对象')
          var next = mergeImported(life.current.draft, incoming)
          var result = validateDraft(next, life.current.engine)
          if (result.length) { setIssues(result); throw new Error('导入配置校验失败：' + result[0].path + ' ' + result[0].message) }
          changeDraft(next, life.current.engine)
          setPreviewMessage('配置已载入草稿；点击保存后生效。')
          return true
        }).catch(function (failure) { if (life.current.mounted) setError('导入失败：' + String(failure.message || failure)); return false })
      }
      function load() {
        var loadId = ++life.current.load
        var sentConfig = clone(life.current.draft), sentEngine = clone(life.current.engine)
        readEditor()
        setStatus('loading')
        setError('')
        return fetch(ROUTE + '/config', { cache: 'no-store' })
          .then(function (response) {
            return response.json().then(function (body) {
              if (!response.ok) throw new Error((body && body.error) || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) {
            if (!life.current.mounted || loadId !== life.current.load) return
            setPayload(body)
            var accepted = clone(body.config)
            var editor = currentEditor()
            var acceptedEngine = editor ? clone(editor.settings.read()) : clone(life.current.engine)
            if (life.current.draft && (!sameDraft(life.current.draft, accepted) || !sameDraft(enginePreferences(life.current.engine), enginePreferences(acceptedEngine)))) {
              life.current.history.push({ config: clone(life.current.draft), engine: clone(life.current.engine) })
              if (life.current.history.length > 30) life.current.history.shift()
            }
            var next = sentConfig ? rebaseDraft(sentConfig, life.current.draft, accepted) : accepted
            var nextEngine = sentEngine ? rebaseDraft(sentEngine, life.current.engine, acceptedEngine) : acceptedEngine
            life.current.draft = next; life.current.engine = nextEngine
            setDraft(next); setEngineDraft(nextEngine)
            setSavedBaseline({ config: clone(accepted), engine: clone(acceptedEngine), digest: body.digest })
            setStatus('idle')
          })
          .catch(function (failure) {
            if (!life.current.mounted || loadId !== life.current.load) return
            setStatus('error')
            setError(String((failure && failure.message) || failure))
          })
      }

      function acceptLibrary(body) {
        if (!body || !Array.isArray(body.clips) || !Array.isArray(body.savers)) throw new Error('素材库存响应格式异常。')
        life.current.assetLibrary = body
        setAssetLibrary(body)
        setAssetSelection(function (selected) { return selected.filter(function (key) { return body.clips.concat(body.savers).some(function (item) { return (item.pool || (body.clips.indexOf(item) >= 0 ? 'clips' : 'savers')) + '/' + item.id === key }) }) })
      }
      function readAssets(rescan) {
        if (life.current.libraryOperation) return Promise.resolve(false)
        var controller = new AbortController(), epoch = (life.current.libraryEpoch || 0) + 1
        life.current.libraryEpoch = epoch; life.current.libraryController = controller; life.current.libraryOperation = true
        setLibraryBusy(rescan ? 'scanning' : 'reading'); setLibraryError(''); setLibraryMessage(rescan ? '正在扫描本机素材目录…' : '正在读取素材库存…')
        return fetch(ROUTE + (rescan ? '/assets/rescan' : '/assets'), { method: rescan ? 'POST' : 'GET', cache: 'no-store', signal: controller.signal }).then(function (response) {
          return response.json().then(function (body) { if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status)); return body })
        }).then(function (body) {
          if (!life.current.mounted || life.current.libraryEpoch !== epoch) return false
          acceptLibrary(body); setLibraryMessage(rescan ? '扫描完成；素材启用草稿保持不变。' : ''); return true
        }).catch(function (failure) {
          if (life.current.mounted && life.current.libraryEpoch === epoch && failure.name !== 'AbortError') { setLibraryError('素材库存读取失败：' + String(failure.message || failure)); setLibraryMessage('') }
          return false
        }).finally(function () { if (life.current.libraryEpoch === epoch) { life.current.libraryOperation = false; life.current.libraryController = null; if (life.current.mounted) setLibraryBusy('') } })
      }
      function importAsset(file) {
        if (!file || life.current.libraryOperation) return Promise.resolve(false)
        if (!payload || !payload.capabilities || !payload.capabilities.mediaImport) { setLibraryError('宿主未开放素材导入。'); return Promise.resolve(false) }
        var inventory = life.current.assetLibrary, limits = inventory && inventory.limits
        if (!limits || !Number.isFinite(limits.fileBytes)) { setLibraryError('请先读取素材库存及导入上限。'); return Promise.resolve(false) }
        if (!Number.isFinite(file.size) || file.size <= 0 || file.size > limits.fileBytes) { setLibraryError('素材超过单文件上限 ' + formatBytes(limits.fileBytes) + '，或文件为空。'); return Promise.resolve(false) }
        if (limits.poolFiles && (inventory[assetTarget] || []).filter(function (item) { return item.status !== 'missing' }).length >= limits.poolFiles) { setLibraryError('目标素材池已达到 ' + limits.poolFiles + ' 个文件上限。'); return Promise.resolve(false) }
        if (limits.totalBytes && Number(inventory.totals && inventory.totals.bytes || 0) + file.size > limits.totalBytes) { setLibraryError('素材库已达到总容量上限 ' + formatBytes(limits.totalBytes) + '。'); return Promise.resolve(false) }
        var controller = new AbortController(), epoch = (life.current.libraryEpoch || 0) + 1
        life.current.libraryEpoch = epoch; life.current.libraryController = controller; life.current.libraryOperation = true
        setLibraryBusy('importing'); setLibraryError(''); setLibraryMessage('正在导入“' + file.name + '”…')
        return fetch(ROUTE + '/assets/import?pool=' + assetTarget + '&name=' + encodeURIComponent(file.name), { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file, signal: controller.signal }).then(function (response) {
          return response.json().then(function (body) { if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status)); return body })
        }).then(function (body) {
          if (!life.current.mounted || life.current.libraryEpoch !== epoch) return false
          acceptLibrary(body.library); setLibraryMessage(body.duplicate ? '检测到重复素材，沿用现有条目。' : '已导入本机素材库；启用偏好仍为草稿。'); return true
        }).catch(function (failure) {
          if (life.current.mounted && life.current.libraryEpoch === epoch) { setLibraryError('素材导入未完成：' + String(failure.message || failure) + '。可刷新库存确认结果。'); setLibraryMessage('') }
          return false
        }).finally(function () { if (life.current.libraryEpoch === epoch) { life.current.libraryOperation = false; life.current.libraryController = null; if (life.current.mounted) setLibraryBusy('') } })
      }
      React.useEffect(function () {
        if (activeZone === 'assets' && open && !life.current.assetLibrary) readAssets(false)
      }, [activeZone, open])
      React.useEffect(function () {
        life.current.mounted = true
        var changed = function () { if (life.current.mounted) readEditor() }
        editorListeners.push(changed)
        var previewEnded = function () { var target = life.current.previewFocus; life.current.previewFocus = null; if (life.current.mounted && target && target.isConnected !== false && typeof target.focus === 'function') target.focus() }
        window.addEventListener('dbn:preview-end', previewEnded)
        load()
        return function () {
          life.current.mounted = false
          window.removeEventListener('dbn:preview-end', previewEnded)
          life.current.load += 1
          life.current.libraryEpoch = (life.current.libraryEpoch || 0) + 1
          if (life.current.libraryController) life.current.libraryController.abort()
          cancelIdentityJob()
          cancelMusicJob()
          if (assetProbeQueue.current) assetProbeQueue.current.cancelAll()
          editorListeners = editorListeners.filter(function (listener) { return listener !== changed })
          var editor = currentEditor()
          if (editor) editor.settings.stopMusic()
        }
      }, [])

      if (!draft) {
        return h('div', { className: 'dbn-cfg' },
          h('style', { key: 'dbn-cfg-css' }, CFG_CSS),
          h('div', { className: 'dbn-cfg-bar' },
        h('strong', { className: 'dbn-brand' }, studioIcon('logo'), 'Nexus Studio'),
            h('span', { className: 'dbn-cfg-pill' }, status === 'loading' ? '读取中…' : '配置不可用')),
          error ? h('p', { className: 'dbn-cfg-note dbn-cfg-loading', role: 'alert' }, error) : null)
      }

      var cfg = draft

      function update(path, value) {
        changeDraft(setIn(life.current.draft, path, value), life.current.engine)
      }

      function number(path) {
        return boundChange(path, function (event) {
          var raw = event.target.value
          /* A controlled number input reports '' while the text is still an
             intermediate form ("1.", "-"), and Number('') is 0. Writing that
             would turn a half-typed 1.5 into 5, so hold the model until the
             text parses. */
          if (raw === '') return
          var value = Number(raw)
          if (Number.isFinite(value)) update(path, value)
        })
      }

      function checkbox(path) {
        return boundChange(path, function (event) { update(path, event.target.checked) })
      }

      function select(path) {
        return boundChange(path, function (event) { update(path, event.target.value) })
      }

      function toggleDisabled(key, id, enabled) {
        changeDraft(toggleIn(life.current.draft, key, id, enabled), life.current.engine)
      }

      function save() {
        if (life.current.saving || life.current.action) return Promise.resolve(null)
        if (payload && payload.recovery && payload.recovery.blocked) { setError('保存已暂停：' + (payload.recovery.readError || '原配置的恢复备份尚未完成')); return Promise.resolve(null) }
        if (!checkDraft()) return Promise.resolve(null)
        var sent = { config: clone(life.current.draft), engine: clone(life.current.engine), revision: life.current.editRevision }
        var expectedDigest = life.current.baseline && life.current.baseline.digest
        life.current.saving = true
        setStatus('saving')
        setError('')
        var editor = currentEditor()
        var wrote = false
        var receipt = null
        var hostDecision = 'not-requested'
        var acceptedEngine = sent.engine
        return Promise.resolve().then(async function () {
          if (!life.current.mounted) throw new Error('配置页已关闭')
          if ((sent.engine || sent.config.boot.choice === '550c' || sent.config.boot.choice === 'random-all') && !editor) throw new Error('550C 配置尚未就绪，请重新读取后保存。')
          if (editor && sent.engine) {
            if (typeof editor.settings.validate === 'function') editor.settings.validate(sent.engine)
            acceptedEngine = await editor.settings.write(sent.engine)
            wrote = true
            receipt = acceptedEngine && acceptedEngine.receipt
            if (!acceptedEngine || !acceptedEngine.bgm || !Array.isArray(acceptedEngine.tracks) || !receipt || !Number.isSafeInteger(receipt.revision) || !receipt.before || typeof receipt.before !== 'object') throw new Error('550C 写入结果缺少真实快照或提交凭据；本机状态待核对。')
          }
          if (!life.current.mounted) throw new Error('配置页已关闭')
          hostDecision = 'pending'
          return fetch(ROUTE + '/config', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ config: sent.config, expectedDigest: expectedDigest }),
          })
        }).then(function (response) {
          hostDecision = response.ok ? 'committed' : 'rejected'
          return response.json().then(function (body) {
            if (!response.ok) { var failure = new Error(response.status === 409 ? '配置已在其他窗口更新，草稿已保留。请重新读取后合并修改。' : ((body && body.error) || ('HTTP ' + response.status))); failure.issues = body && body.issues; throw failure }
            return body
          })
        }).then(function (body) {
          if (!life.current.mounted) return body
          var accepted = clone(body.config || sent.config)
          var nextConfig = rebaseDraft(sent.config, life.current.draft, accepted)
          var nextEngine = rebaseDraft(sent.engine, life.current.engine, acceptedEngine)
          life.current.draft = nextConfig
          life.current.engine = nextEngine
          setPayload(function (previous) { return Object.assign({}, previous || {}, body || {}) })
          setSavedBaseline({ config: accepted, engine: clone(acceptedEngine), digest: body.digest || expectedDigest })
          setDraft(nextConfig)
          setEngineDraft(nextEngine)
          var clean = sameDraft(nextConfig, accepted) && sameDraft(enginePreferences(nextEngine), enginePreferences(acceptedEngine))
          setStatus(clean ? 'saved' : 'idle')
          return body
        }).catch(async function (failure) {
          var message = String(failure.message || failure)
          if (hostDecision === 'committed') message += '；主机已接受配置，本机配置也已提交；界面更新失败，请重新读取核对。'
          else if (hostDecision === 'pending') message += '；主机保存结果未知，本机配置已提交；请重新读取核对。'
          else if (failure.committed) message += '；本机配置已提交，结果快照读取失败；主机尚未提交，请重新读取核对；当前草稿已保留。'
          else if (wrote && receipt && receipt.before && Number.isSafeInteger(receipt.revision) && editor.active()) {
            try { await editor.settings.write(receipt.before, { expectedRevision: receipt.revision }) }
            catch (rollback) { message += '；550C 配置恢复失败：' + String(rollback.message || rollback) + '；本机保存状态与当前草稿可能不同，请重新读取核对。' }
          } else if (wrote || failure.unknown) message += '；本机写入结果待核对，请重新读取；当前草稿已保留。'
          if (life.current.mounted) { setStatus('error'); setError(message); if (Array.isArray(failure.issues)) setIssues(failure.issues) }
          return null
        }).finally(function () { life.current.saving = false })
      }

      function preview(kind) {
        if (!checkDraft()) return Promise.resolve(false)
        stopAudition()
        var run = window.__DBN_PREVIEW__
        var api = window.__BOOT_NEXUS__
        if (typeof run !== 'function' && api && typeof api.preview === 'function') run = function (options) { return api.preview(options) }
        if (typeof run !== 'function') { setError('预览服务尚未就绪，请等待运行时加载后重试。'); return Promise.resolve(false) }
        var epoch = ++life.current.preview
        life.current.previewFocus = document.activeElement
        var options = { config: clone(life.current.draft), engineSettings: clone(life.current.engine), ephemeral: true }
        if (kind) { options.engine = '550c'; options.preview = kind }
        setPreviewMessage('正在准备临时预览…')
        setError('')
        return Promise.resolve().then(function () { return run(options) }).then(function (result) {
          if (!life.current.mounted || epoch !== life.current.preview) return false
          if (!result || !result.started) throw new Error(result && result.reason || '预览未启动，请检查运行时状态。')
          setPreviewMessage('临时预览已启动；草稿与保存配置保持各自状态。')
          return true
        }).catch(function (failure) {
          if (life.current.mounted && epoch === life.current.preview) { setPreviewMessage(''); setError(String(failure.message || failure)) }
          return false
        })
      }

      function updateEngine(path, value) {
        var next = setIn(life.current.engine, path, value)
        if (path[0] === 'login' && value === 'ueg') next.mode = 'off'
        if (path[0] === 'mode' && value !== 'off') next.login = 'off'
        changeDraft(life.current.draft, next)
      }
      function engineInput(path, numeric) {
        return boundChange('engine.' + path.join('.'), function (event) {
          var value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
          if (numeric) { if (value === '') return; value = Number(value); if (!Number.isFinite(value)) return }
          updateEngine(path, value)
        })
      }
      function engineAction(work, receive) {
        var editor = currentEditor()
        if (!editor || life.current.action || life.current.saving) return Promise.resolve(null)
        life.current.action = true
        setAssetBusy(true)
        setError('')
        return Promise.resolve().then(function () {
          if (!life.current.mounted || currentEditor() !== editor) return null
          return work(editor.settings)
        }).then(function (result) {
          if (result !== null && life.current.mounted && currentEditor() === editor && receive) receive(result, editor.settings)
          return result
        }).catch(function (failure) {
          if (life.current.mounted) setError(String(failure.message || failure))
          return null
        }).finally(function () { life.current.action = false; if (life.current.mounted) setAssetBusy(false) })
      }
      function refreshTracks(result, settings) {
        var snapshot = settings.read()
        var previous = life.current.engine
        var next = Object.assign({}, previous, { tracks: snapshot.tracks })
        if (!previous.tracks.length && snapshot.tracks.length) next.bgm = Object.assign({}, next.bgm, { enabled: snapshot.bgm.enabled, current: snapshot.bgm.current })
        if (!snapshot.tracks.some(function (track) { return track.id === next.bgm.current })) next.bgm = Object.assign({}, next.bgm, { current: snapshot.bgm.current })
        life.current.engine = next; setEngineDraft(next)
        if (life.current.baseline) setSavedBaseline(Object.assign({}, life.current.baseline, { engine: clone(snapshot) }))
      }
      function cancelMusicJob() {
        if (life.current.musicJob) life.current.musicJob.cancel()
      }
      function importMusicFile(settings, file) {
        return new Promise(function (resolve, reject) {
          cancelMusicJob()
          var controller = new AbortController(), done = false
          var job = { cancel: function () { finish(null, null, true) } }
          life.current.musicJob = job
          var timer = window.setTimeout(function () { finish(new Error('音乐导入超过 8 秒，请选择较小音频后重试。'), null, true) }, 8000)
          function finish(failure, value, abortRead) {
            if (done) return
            done = true
            window.clearTimeout(timer)
            if (abortRead) controller.abort()
            if (life.current.musicJob === job) life.current.musicJob = null
            if (failure) reject(failure)
            else resolve(value)
          }
          Promise.resolve().then(function () {
            if (done) return null
            return settings.importMusic(file, { signal: controller.signal })
          }).then(function (value) { if (!done) finish(null, value) }).catch(function (failure) {
            if (done) return
            if (failure && failure.name === 'AbortError') finish(null, null)
            else finish(failure)
          })
        })
      }
      function cancelIdentityJob() {
        if (life.current.identityJob) life.current.identityJob.cancel()
      }
      function decodeIdentityQr(settings, file) {
        return new Promise(function (resolve, reject) {
          cancelIdentityJob()
          var controller = new AbortController(), done = false
          var job = { cancel: function () { finish(null, null, true) } }
          life.current.identityJob = job
          var timer = window.setTimeout(function () { finish(new Error('二维码识别超过 8 秒，请选择清晰、较小的图片后重试。'), null, true) }, 8000)
          function finish(failure, value, abortRead) {
            if (done) return
            done = true
            window.clearTimeout(timer)
            if (abortRead) controller.abort()
            if (life.current.identityJob === job) life.current.identityJob = null
            if (failure) reject(failure)
            else resolve(value)
          }
          Promise.resolve().then(function () { return settings.decodeQr(file, { signal: controller.signal }) }).then(function (value) {
            if (done) return null
            return settings.makeQr(value)
          }).then(function (value) { if (!done) finish(null, value) }).catch(function (failure) {
            if (done) return
            if (failure && failure.name === 'AbortError') finish(null, null)
            else finish(failure)
          })
        })
      }
      function importPhoto(file) {
        return new Promise(function (resolve, reject) {
          if (!file || ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].indexOf(String(file.type).toLowerCase()) < 0) return reject(new Error('身份照片请选择 JPEG、PNG、WebP 或 GIF 图片。'))
          if (file.size > 5 * 1024 * 1024) return reject(new Error('身份照片源文件请控制在 5 MiB 以内。'))
          cancelIdentityJob()
          var reader = new FileReader(), image = null, done = false
          var job = { cancel: function () { finish(null, null, true) } }
          life.current.identityJob = job
          var timer = window.setTimeout(function () { finish(new Error('照片读取或解码超过 8 秒，请选择较小图片后重试。'), null, true) }, 8000)
          function finish(failure, value, abortRead) {
            if (done) return
            done = true
            window.clearTimeout(timer)
            reader.onload = reader.onerror = reader.onabort = null
            if (abortRead) { try { reader.abort() } catch (_) {} }
            if (image) { image.onload = image.onerror = null; image.src = '' }
            if (life.current.identityJob === job) life.current.identityJob = null
            if (failure) reject(failure)
            else resolve(value)
          }
          reader.onerror = function () { finish(new Error('照片读取失败，请重新选择。')) }
          reader.onabort = function () { finish(null, null) }
          reader.onload = function () {
            if (done) return
            image = new Image()
            image.onerror = function () { finish(new Error('照片解码失败，请重新选择。')) }
            image.onload = function () {
              if (done) return
              try {
                if (image.naturalWidth * image.naturalHeight > 16000000) throw new Error('身份照片请控制在 1600 万像素以内。')
                var canvas = document.createElement('canvas')
                canvas.width = canvas.height = 256
                var context = canvas.getContext('2d')
                var side = Math.min(image.naturalWidth, image.naturalHeight)
                if (!side || !context) throw new Error('照片尺寸或绘图上下文异常。')
                context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256)
                finish(null, canvas.toDataURL('image/jpeg', 0.85))
              } catch (failure) { finish(failure) }
            }
            image.src = String(reader.result)
          }
          try { reader.readAsDataURL(file) } catch (failure) { finish(failure) }
        })
      }

      function field(label, control, hint) {
        var path = control.props['data-path'] || control.props.onChange && control.props.onChange.dbnPath || LABEL_PATHS[label] || 'field.' + label
        var id = control.props.id || fieldId(path)
        var issue = issues.some(function (item) { return item.path === path })
        var isSelect = control.type === 'select'
        var hintId = hint ? id + '-hint' : undefined
        var descriptor = descriptors[path] || {}
        var numeric = control.props.type === 'number' && descriptor.type === 'number'
        var input = React.cloneElement(control, {
          min: numeric ? descriptor.min : control.props.min,
          max: numeric ? descriptor.max : control.props.max,
          maxLength: descriptor.type === 'string' ? descriptor.maxLength : control.props.maxLength,
          id: id,
          className: [control.props.className, isSelect ? 'dbn-cfg-select' : 'dbn-cfg-input'].filter(Boolean).join(' '),
          'aria-describedby': [hintId, issue ? id + '-issue' : ''].filter(Boolean).join(' ') || undefined,
          'aria-invalid': issue || undefined,
          'data-field-path': path,
        })
        return h('div', { className: 'dbn-cfg-field', key: path, 'data-field-path': path, 'data-zone': fieldOwner(path, descriptors) },
          h('label', { className: 'dbn-cfg-label', htmlFor: id }, label),
          h('div', { className: 'dbn-cfg-control' }, isSelect ? h('span', { className: 'dbn-cfg-select-wrap' }, input, caretSvg()) : input),
          hint ? h('p', { className: 'dbn-cfg-hint', id: hintId }, hint) : null)
      }

      function caretSvg() {
        return h('svg', {
          className: 'dbn-cfg-caret',
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
        }, h('path', { d: 'm6 9 6 6 6-6' }))
      }

      function switchField(label, checked, onChange) {
        var path = onChange.dbnPath || 'field.' + label
        var id = fieldId(path)
        return h('div', { className: 'dbn-cfg-field', key: path, 'data-zone': fieldOwner(path, descriptors), 'data-field-path': path },
          h('label', { className: 'dbn-cfg-label', htmlFor: id }, label),
          h('div', { className: 'dbn-cfg-control' },
            h('input', {
              id: id,
              className: 'dbn-cfg-check',
              type: 'checkbox',
              checked: checked,
              onChange: onChange,
            })))
      }

      function sliderField(label, value, path) {
        var id = fieldId(path.join('.'))
        var text = Math.round((Number(value) || 0) * 100) + '%'
        return h('div', { className: 'dbn-cfg-field', key: path.join('.'), 'data-zone': fieldOwner(path.join('.'), descriptors), 'data-field-path': path.join('.') },
          h('label', { className: 'dbn-cfg-label', htmlFor: id }, label),
          h('div', { className: 'dbn-cfg-control' },
            h('input', {
              id: id,
              className: 'dbn-cfg-range',
              type: 'range',
              min: 0,
              max: 1,
              step: 0.05,
              value: value,
              /* --pct paints the filled part of the track; CSS cannot know
                 the value on its own. */
              style: { '--pct': Math.round(Math.max(0, Math.min(1, Number(value) || 0)) * 100) + '%' },
              'aria-valuetext': text,
              onChange: number(path),
            }),
            h('span', { className: 'dbn-cfg-value', 'aria-hidden': 'true' }, text)))
      }

      /* Section icons: tiny, decorative, keyed by the section title. */
      var SECTION_ICONS = [
        [/^(片头|片头动画)/, ['M8 5.6v12.8L19 12z']],
        [/suite|原版/i, ['M12 3.2 3.4 7.9 12 12.6l8.6-4.7z', 'm3.4 12.3 8.6 4.7 8.6-4.7', 'm3.4 16.6 8.6 4.7 8.6-4.7']],
        [/屏保/, ['M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8z']],
        [/素材/, ['M3.2 7.4A2.4 2.4 0 0 1 5.6 5h3l2 2.4h8.8A2.4 2.4 0 0 1 21.8 9.8v7A2.4 2.4 0 0 1 19.4 19.2H5.6a2.4 2.4 0 0 1-2.4-2.4z']],
        [/高级|设置/, ['M4 8h9M17 8h3M4 16h5M13 16h7', 'M15 8a2 2 0 1 0-4 0 2 2 0 0 0 4 0z', 'M11 16a2 2 0 1 0-4 0 2 2 0 0 0 4 0z']],
      ]

      function sectionIcon(title) {
        var paths = null
        for (var i = 0; i < SECTION_ICONS.length; i++) {
          if (SECTION_ICONS[i][0].test(String(title))) { paths = SECTION_ICONS[i][1]; break }
        }
        if (!paths) paths = ['M12 4.2v15.6M4.2 12h15.6']
        return h('svg', {
          className: 'dbn-cfg-card-ico',
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
        }, paths.map(function (d, index) { return h('path', { key: index, d: d }) }))
      }

      var formGroups = []
      function section(title, children, options) {
        var items = []
        function collect(value) {
          if (Array.isArray(value)) return value.forEach(collect)
          if (!value || value.props && value.props['data-studio-group']) return
          items.push(value)
        }
        collect(children)
        if (items.length) formGroups.push({ title: title, items: items })
        return h('section', { key: title, 'data-studio-group': title })
      }

      function suiteText(label, key, hint) {
        return field(label, h('input', {
          'data-path': 'extensions.suite.' + key,
          value: suiteCfg[key] === undefined ? '' : suiteCfg[key],
          onChange: function (event) { update(['extensions', 'suite', key], event.target.value) },
        }), hint)
      }

      function suiteNumber(label, key, min, max, step, hint) {
        return field(label, h('input', {
          'data-path': 'extensions.suite.' + key,
          type: 'number', min: min, max: max, step: step || 1,
          value: suiteCfg[key] === undefined ? 0 : suiteCfg[key],
          onChange: function (event) {
            var value = Number(event.target.value)
            if (Number.isFinite(value)) update(['extensions', 'suite', key], value)
          },
        }), hint)
      }

      function suiteSwitch(label, key) {
        return switchField(label, !!suiteCfg[key], boundChange('extensions.suite.' + key, function (event) {
          update(['extensions', 'suite', key], event.target.checked)
        }))
      }

      function suiteSelect(label, key, options, hint) {
        return field(label, h('select', {
          'data-path': 'extensions.suite.' + key,
          value: suiteCfg[key] === undefined ? '' : suiteCfg[key],
          onChange: function (event) { update(['extensions', 'suite', key], event.target.value) },
        }, options.map(function (item) {
          return h('option', { key: item[0], value: item[0] }, item[1])
        })), hint)
      }

      var COLOR_OPTIONS = [
        ['#ff7500', '橙色'], ['#ff3b30', '红色'], ['#2971b8', '蓝色'],
        ['#1e48ba', '深蓝'], ['#2ecc71', '绿色'], ['#8e44ad', '紫色'],
        ['#00bcd4', '青色'], ['#ff6fa5', '粉色'], ['#d4af37', '金色'],
        ['#ffffff', '白色'], ['#000000', '黑色'], ['#7f8c8d', '灰色'],
      ]

      function suiteColor(label, key, hint) {
        var value = suiteCfg[key] === undefined ? '' : String(suiteCfg[key])
        var options = COLOR_OPTIONS.slice()
        var known = options.some(function (item) { return item[0] === value })
        if (value && !known) options.push([value, '自定义'])
        return field(label, h('select', {
          'data-path': 'extensions.suite.' + key,
          value: value,
          onChange: function (event) { update(['extensions', 'suite', key], event.target.value) },
        }, options.map(function (item) {
          return h('option', { key: item[0], value: item[0] }, item[1])
        })), hint)
      }

      function formatBytes(value) {
        if (!Number.isFinite(value)) return '大小未知'
        if (value >= 1024 * 1024 * 1024) return (value / (1024 * 1024 * 1024)).toFixed(1) + ' GiB'
        if (value >= 1024 * 1024) return (value / (1024 * 1024)).toFixed(1) + ' MiB'
        if (value >= 1024) return (value / 1024).toFixed(1) + ' KiB'
        return value + ' B'
      }
      function assetsForView() {
        var inventory = assetLibrary || media, items = []
        ;['clips', 'savers'].forEach(function (pool) { (inventory[pool] || []).forEach(function (item) { items.push(Object.assign({ pool: pool, status: 'unknown' }, item)) }) })
        items = items.filter(function (item) {
          var enabled = ((cfg.media || {})[item.pool === 'clips' ? 'disabledClips' : 'disabledSavers'] || []).indexOf(item.id) < 0
          return (assetPool === 'all' || item.pool === assetPool) && (assetKind === 'all' || item.kind === assetKind) && (!assetSearch.trim() || (item.name + ' ' + item.id + ' ' + (item.mime || '')).toLocaleLowerCase().indexOf(assetSearch.trim().toLocaleLowerCase()) >= 0) && (assetFilter === 'all' || (assetFilter === 'enabled' ? enabled : assetFilter === 'disabled' ? !enabled : assetFilter === 'duplicate' ? !!item.duplicateOf : item.status === assetFilter))
        })
        items.sort(function (a, b) { var order = assetSort === 'size-desc' ? (Number(b.size) || 0) - (Number(a.size) || 0) : assetSort === 'modified-desc' ? (Number(b.modifiedAt) || 0) - (Number(a.modifiedAt) || 0) : String(a.name).localeCompare(String(b.name)); return order || String(a.id).localeCompare(String(b.id)) })
        return items
      }
      function batchAssets(enabled) {
        var next = life.current.draft, inventory = life.current.assetLibrary || media
        ;['clips', 'savers'].forEach(function (pool) { (inventory[pool] || []).forEach(function (item) { if (assetSelection.indexOf(pool + '/' + item.id) >= 0 && (!enabled || item.status === 'available' || !item.status)) next = toggleIn(next, pool === 'clips' ? 'disabledClips' : 'disabledSavers', item.id, enabled) }) })
        changeDraft(next, life.current.engine)
        setLibraryMessage('已在草稿中批量' + (enabled ? '启用' : '停用') + '所选素材；点击保存后生效。')
      }
      function assetCenterView() {
        var items = assetsForView(), capability = !!(payload && payload.capabilities && payload.capabilities.mediaImport), limits = assetLibrary && assetLibrary.limits
        function filter(label, path, value, updateValue, options) { return field(label, h('select', { 'data-path': 'assets.' + path, value: value, onChange: function (event) { updateValue(event.target.value) } }, options.map(function (pair) { return h('option', { key: pair[0], value: pair[0] }, pair[1]) })), '') }
        function tool(label, action, disabled) { return h('button', { type: 'button', className: 'dbn-cfg-btn', disabled: disabled, onClick: action }, label) }
        var statusNames = { available: '可用', missing: '缺失', unsupported: '格式不支持', blocked: '访问阻断', unknown: '库存待刷新' }
        return h('section', { className: 'dbn-cfg-sub dbn-studio-assets', 'aria-label': '片头与屏保素材库' },
          h('h4', { className: 'dbn-sr' }, '片头与屏保素材库'),
          h('p', { className: 'dbn-cfg-note' }, '导入和扫描立即更新本机素材库，启用与停用在保存后生效。'),
          h('div', { className: 'dbn-studio-actions' }, tool('刷新素材库', function () { return readAssets(false) }, !!libraryBusy), tool('重新扫描目录', function () { return readAssets(true) }, !!libraryBusy)),
          h('div', { className: 'dbn-cfg-grid dbn-studio-asset-filters' },
            field('素材搜索', h('input', { 'data-path': 'assets.search', type: 'search', value: assetSearch, placeholder: '文件名、ID 或 MIME', onChange: function (event) { setAssetSearch(event.target.value) } }), ''),
            filter('素材来源', 'pool', assetPool, setAssetPool, [['all', '所有来源'], ['clips', '片头'], ['savers', '屏保']]),
            filter('素材状态', 'status', assetFilter, setAssetFilter, [['all', '所有状态'], ['enabled', '草稿已启用'], ['disabled', '草稿已停用'], ['available', '可用'], ['missing', '缺失'], ['unsupported', '格式不支持'], ['blocked', '访问阻断'], ['duplicate', '重复']]),
            filter('素材视图', 'view', assetView, setAssetView, [['grid', '网格'], ['list', '列表']])),
          h('details', { className: 'dbn-tools' },
            h('summary', null, '导入素材与更多筛选' + (assetKind !== 'all' || assetSort !== 'name' ? ' · 已调整' : '')),
            capability && limits ? h('div', { className: 'dbn-drop',
              onDragOver: function (event) { event.preventDefault(); event.currentTarget.dataset.over = 'true' },
              onDragLeave: function (event) { delete event.currentTarget.dataset.over },
              onDrop: function (event) {
                event.preventDefault(); event.stopPropagation(); delete event.currentTarget.dataset.over
                var files = event.dataTransfer.files
                if (files.length !== 1) { setLibraryError('每次请拖入一个文件。'); return }
                return importAsset(files[0])
              }
            }, '拖入一个文件，立即导入' + (assetTarget === 'clips' ? '片头' : '屏保') + '素材库') : null,
            h('div', { className: 'dbn-cfg-grid' },
              filter('素材类型', 'kind', assetKind, setAssetKind, [['all', '所有类型'], ['video', '视频'], ['image', '图片']]),
            filter('素材排序', 'sort', assetSort, setAssetSort, [['name', '名称'], ['size-desc', '文件大小 · 从大到小'], ['modified-desc', '修改时间 · 从新到旧']]),
            descriptors['media.avoidRepeat'] && cfg.media && typeof cfg.media.avoidRepeat === 'boolean' ? switchField('避免连续重复（随机选择）', cfg.media.avoidRepeat, checkbox(['media', 'avoidRepeat']), '仅对随机选取的片头和屏保生效；固定选择保持原样，保存前只修改草稿。') : null,
            filter('导入目标', 'target', assetTarget, setAssetTarget, [['clips', '片头'], ['savers', '屏保']]),
            field('导入片头或屏保', h('input', { 'data-path': 'assets.import', type: 'file', accept: '.mp4,.m4v,.webm,.mov,.png,.jpg,.jpeg,.webp,.gif,.avif', disabled: !capability || !!libraryBusy || !limits, onChange: function (event) { var file = event.target.files[0]; event.target.value = ''; return importAsset(file) } }), !capability ? '宿主未开放素材导入。' : limits ? '单文件 ' + formatBytes(limits.fileBytes) + '；每池 ' + limits.poolFiles + ' 项；总容量 ' + formatBytes(limits.totalBytes) + '。' : '读取库存后显示实际导入上限。'))),
          libraryMessage ? h('p', { className: 'dbn-cfg-note', role: 'status' }, libraryMessage) : null,
          libraryError ? h('p', { className: 'dbn-cfg-note', role: 'alert', 'data-tone': 'error' }, libraryError) : null,
          assetLibrary && assetLibrary.warnings && assetLibrary.warnings.length ? h('p', { className: 'dbn-cfg-note', 'data-tone': 'warn' }, assetLibrary.warnings.join('；')) : null,
          h('div', { className: 'dbn-studio-actions' }, h('span', { role: 'status' }, items.length + ' 项结果 · 已选 ' + assetSelection.length + ' 项'), tool('全选当前结果', function () { setAssetSelection(function (previous) { return Array.from(new Set(previous.concat(items.filter(function (item) { return item.status === 'available' || item.status === 'unknown' }).map(function (item) { return item.pool + '/' + item.id })))) }) }, !items.length), tool('清空选择', function () { setAssetSelection([]) }, !assetSelection.length), tool('批量启用', function () { batchAssets(true) }, !assetSelection.length), tool('批量停用', function () { batchAssets(false) }, !assetSelection.length)),
          h('div', { className: 'dbn-studio-asset-grid', 'data-asset-view': assetView, 'aria-label': '素材结果', 'aria-busy': !!libraryBusy }, items.length ? items.map(function (item) {
            var key = item.pool + '/' + item.id, preferenceKey = item.pool === 'clips' ? 'disabledClips' : 'disabledSavers', enabled = (cfg.media[preferenceKey] || []).indexOf(item.id) < 0
            var available = item.status === 'available' || item.status === 'unknown', metadata = assetMetadata[key + '@' + item.modifiedAt + '@' + item.url]
            return h('article', { key: key, className: 'dbn-studio-asset', 'data-asset-id': item.id },
              h(AssetThumbnail, { item: item, metadata: metadata, cacheKey: key + '@' + item.modifiedAt + '@' + item.url, statusLabel: statusNames[item.status], active: activeZone === 'assets' && open, queue: assetProbeQueue.current, receive: function (cacheKey, result) { if (life.current.mounted) setAssetMetadata(function (previous) { var next = Object.assign({}, previous); next[cacheKey] = result; return next }) } }),
              h('div', { className: 'dbn-studio-asset-info' }, h('h5', { title: item.name + (item.modifiedAt ? ' · 修改于 ' + new Date(item.modifiedAt).toLocaleString() : '') }, item.name), h('p', { title: item.mime || item.kind }, (item.pool === 'clips' ? '片头' : '屏保') + ' · ' + formatBytes(item.size) + ' · ' + statusNames[item.status] + (item.duplicateOf ? ' · 重复：' + item.duplicateOf : '')), h('p', { className: 'dbn-studio-asset-codec', title: '文件头或容器内的编码声明，不代表当前浏览器的解码支持。' }, typeof item.codec === 'string' && item.codec.trim() ? '编码：' + item.codec.trim() + (item.codecSource === 'image-header' ? '（图像头部声明）' : '（容器声明）') : '编码未知'), h('p', { className: 'dbn-studio-asset-meta' }, metadata ? metadata.message : '分辨率 / 时长：待探测')),
              h('div', { className: 'dbn-studio-asset-switches' }, h('label', null, h('input', { type: 'checkbox', className: 'dbn-cfg-check', 'aria-label': '选择素材 ' + item.name, checked: assetSelection.indexOf(key) >= 0, disabled: !available, onChange: function (event) { var checked = event.target.checked; setAssetSelection(function (previous) { return checked ? Array.from(new Set(previous.concat(key))) : previous.filter(function (selected) { return selected !== key }) }) } }), '选择'), h('label', null, h('input', { type: 'checkbox', className: 'dbn-cfg-check', 'aria-label': '启用素材 ' + item.name, checked: enabled, disabled: !available, onChange: function (event) { toggleDisabled(preferenceKey, item.id, event.target.checked) } }), '草稿启用')))
          }) : h('p', { className: 'dbn-cfg-note' }, libraryBusy ? '正在读取…' : '没有匹配素材。可调整筛选，或导入后扫描。')))
      }


      var media = (payload && payload.media) || { clips: [], savers: [] }
      var paths = (payload && payload.paths) || {}
      var warnings = (payload && payload.warnings) || []
      var suiteCfg = Object.assign({},
        (cfg.legacy && cfg.legacy.suite) || {},
        (payload && payload.suiteConfig) || {},
        (cfg.extensions && cfg.extensions.suite) || {})

      function copyMusicPath() {
        var musicPath = typeof paths.music === 'string' ? paths.music : ''
        if (!musicPath) return Promise.resolve(false)
        function selectPath() {
          if (!life.current.mounted) return false
          var input = musicPathInput.current
          if (input) { input.focus(); input.select() }
          setMusicPathMessage('请选择路径后按 Ctrl+C 复制。')
          return false
        }
        var clipboard = window.navigator && window.navigator.clipboard
        if (!clipboard || typeof clipboard.writeText !== 'function') return Promise.resolve(selectPath())
        return Promise.resolve().then(function () { return clipboard.writeText(musicPath) }).then(function () {
          if (life.current.mounted) setMusicPathMessage('音乐路径已复制。')
          return true
        }, selectPath)
      }

      function engineValue(path) { return path.reduce(function (value, key) { return value && value[key] }, engineDraft) }
      function engineText(label, path, hint) { return field(label, h('input', { type: 'text', maxLength: path[0] === 'qrText' ? 400 : undefined, value: engineValue(path) || '', onChange: engineInput(path) }), hint || '') }
      function engineSelect(label, path, values, hint) { return field(label, h('select', { value: engineValue(path), onChange: engineInput(path) }, values.map(function (pair) { return h('option', { key: pair[0], value: pair[0] }, pair[1]) })), hint || '') }
      function actionButton(label, action) { return h('button', { key: label, type: 'button', className: 'dbn-cfg-btn', disabled: busy, onClick: function () { if (!busy) return action() } }, label) }
      function engineButtons(label, children) { return h('div', { key: label, 'data-zone': /目录|音乐试听/.test(label) ? 'assets' : /550C 预览/.test(label) ? 'playback' : 'identity', className: 'dbn-cfg-field' }, h('span', { className: 'dbn-cfg-label' }, label), h('div', { className: 'dbn-cfg-control', style: { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' } }, children)) }
      function musicStorageView() {
        var editor = currentEditor(), usage = null
        try { if (editor && typeof editor.settings.musicStorage === 'function') usage = editor.settings.musicStorage() } catch (_) {}
        var known = usage && !usage.unknownRaw && !usage.corrupt && Number.isFinite(usage.rawBytes) && Number.isFinite(usage.rawLimit)
        var summary = known ? '已存留原始音频 ' + usage.rawBytes + ' / ' + usage.rawLimit + ' B；剩余可新增 ' + usage.remainingRawBytes + ' B。' : '原始音频容量未知；暂停新增音频，重新读取曲库后核对。'
        if (usage && usage.overLimit) summary += '已超限，暂停新增音频；改名、播放偏好及移除仍可操作。'
        if (usage && usage.corrupt) summary += '曲库状态损坏，暂停写入和清理。'
        var physical = usage ? (usage.unknownRaw ? '已读存储文本（部分快照） UTF-8 ' : '曲库存储文本 UTF-8 ') + usage.physicalUtf8Bytes + ' B / UTF-16 ' + usage.physicalUtf16Bytes + ' B；浏览器配额未知，与原始音频预算分开计量。' : '浏览器配额未知。'
        return h('div', { key: 'library-size', 'data-zone': 'assets', 'data-music-storage': 'true', className: 'dbn-cfg-note dbn-cfg-span' },
          h('p', { role: usage && (usage.overLimit || usage.unknownRaw || usage.corrupt) ? 'alert' : 'status', 'aria-live': 'polite' }, summary),
          h('p', null, physical),
          h('p', null, '旧版曲目移除后保留原音频并继续占用容量；本插件导入的曲目完成清理后释放容量。容量按提交时的存储快照计量。'),
          usage && usage.cleanupPending ? h('p', null, '待清理本插件音频 ' + usage.cleanupPending + ' 项；保留数据继续计入预算。', actionButton('重试曲库清理', function () { return engineAction(function (settings) { return settings.write({}) }, refreshTracks) })) : null)
      }

      function receiveQr(value) { changeDraft(life.current.draft, Object.assign({}, life.current.engine, { qrText: value.text, qrPayload: value.payload })) }

      var dirty = !!baseline && (!sameDraft(draft, baseline.config) || !sameDraft(enginePreferences(engineDraft), enginePreferences(baseline.engine)))
      var busy = status === 'saving' || assetBusy
      var header = h('div', { className: 'dbn-cfg-bar' },
        h('strong', { className: 'dbn-brand' }, studioIcon('logo'), 'Nexus Studio'),
        h('span', {
          className: 'dbn-cfg-pill',
          'data-on': cfg.enabled ? 'true' : 'false',
        }, cfg.enabled ? '已启用' : '已禁用'),
        payload && payload.version
          ? h('span', { className: 'dbn-cfg-version', title: '插件版本' }, 'v' + String(payload.version))
          : null,
        h('span', { className: 'dbn-cfg-spacer' }),
        open ? [
          /* aria-disabled rather than disabled: a disabled button loses focus
             to <body>, which drops keyboard and screen-reader users out of the
             toolbar while the save round-trip runs. */
          h('button', {
            key: 'reload',
            type: 'button',
            className: 'dbn-cfg-btn',
            onClick: function () { if (!busy) return load() },
            'aria-disabled': busy ? 'true' : undefined,
          }, '重新读取'),
          h('button', { type: 'button', className: 'dbn-cfg-btn', 'aria-disabled': busy || !life.current.history.length ? 'true' : undefined, onClick: function () { if (!busy) undoDraft() } }, '撤销'),
          h('button', { type: 'button', className: 'dbn-cfg-btn', 'aria-disabled': busy ? 'true' : undefined, onClick: function () { if (!busy) checkDraft() } }, '校验草稿'),
          h('button', {
            key: 'save',
            type: 'button',
            className: 'dbn-cfg-btn dbn-cfg-btn--primary',
            onClick: function () { if (!busy) return save() },
            'aria-disabled': busy || payload.recovery && payload.recovery.blocked ? 'true' : undefined,
          }, busy ? '保存中…' : '保存'),
          h('button', {
            key: 'preview',
            type: 'button',
            className: 'dbn-cfg-btn',
            onClick: function () { if (!busy) return preview() },
            'aria-disabled': busy ? 'true' : undefined,
          }, '预览'),
        ] : null,
        h('button', {
          type: 'button',
          className: 'dbn-cfg-btn dbn-cfg-btn--ghost',
          'aria-expanded': open ? 'true' : 'false',
          'aria-controls': instance.current + '-body',
          onClick: function () { if (open) { cancelIdentityJob(); cancelMusicJob(); stopAudition(); if (assetProbeQueue.current) assetProbeQueue.current.cancelAll() }; setOpen(function (value) { return !value }) },
        }, open ? '收起' : '展开',
        h('span', {
          className: 'dbn-cfg-chev',
          'data-open': open ? 'true' : 'false',
          'aria-hidden': 'true',
        })))

      /* Live regions stay mounted and empty until something is announced:
         a role=status node inserted together with its text is not reliably
         spoken, and the collapsed state must still expose them. */
      var liveStatus = status === 'saving'
        ? '正在保存配置。'
        : status === 'saved'
          ? '已保存，下次启动生效。'
          : warnings.length ? '迁移或校验提示：' + warnings.join('；') : ''

      var definitions = [
section('片头', [
            section('播放与模板', [
              switchField('启用片头', cfg.enabled, checkbox(['enabled'])),
              field('播放频率', h('select', {
                value: cfg.boot.mode,
                onChange: select(['boot', 'mode']),
              },
              h('option', { value: 'session' }, '每个会话一次'),
              h('option', { value: 'daily' }, '每天一次'),
              h('option', { value: 'always' }, '每次启动')),
              '每天一次按本机日期计算。'),
              field('启动方式', h('select', {
                value: cfg.boot.choice,
                onChange: select(['boot', 'choice']),
              },
              h('option', { value: 'random' }, '随机：视频 或 suite 二选一'),
              h('option', { value: 'clip' }, '只播视频（animation）'),
              h('option', { value: 'suite' }, '只播 suite（原版引擎）'),
              h('option', { value: '550c' }, '只播 550C / UEG（原版引擎）'),
              h('option', { value: 'random-all' }, '随机：视频、suite、550C 三选一')),
              '随机模式下，各候选引擎的播放概率相同。'),
              field('suite 第一幕', (function () {
                var options = [h('option', { key: 'auto', value: 'auto' }, '跟随 suite 配置（auto）')]
                var list = (payload && payload.suiteTemplates) || []
                list.forEach(function (item) {
                  options.push(h('option', { key: item.id, value: item.id }, item.name + ' (' + item.id + ')'))
                })
                if (cfg.boot.suiteAct1 !== 'auto' && !list.some(function (item) { return item.id === cfg.boot.suiteAct1 })) {
                  options.push(h('option', { key: 'current', value: cfg.boot.suiteAct1 }, cfg.boot.suiteAct1))
                }
                return h('select', { value: cfg.boot.suiteAct1, onChange: select(['boot', 'suiteAct1']) }, options)
              })(), '来自 suite 包和 ~/.dsh/startup-templates 的模板。'),
              field('suite 第二幕', (function () {
                var options = [
                  h('option', { key: 'auto', value: 'auto' }, '跟随 suite 配置（auto）'),
                  h('option', { key: 'none', value: 'none' }, '不播第二幕（none）'),
                ]
                var list = (payload && payload.suiteTemplates) || []
                list.forEach(function (item) {
                  options.push(h('option', { key: item.id, value: item.id }, item.name + ' (' + item.id + ')' + (item.duration ? ' · ' + item.duration + 'ms' : '')))
                })
                if (cfg.boot.suiteAct2 !== 'auto' && cfg.boot.suiteAct2 !== 'none' && !list.some(function (item) { return item.id === cfg.boot.suiteAct2 })) {
                  options.push(h('option', { key: 'current', value: cfg.boot.suiteAct2 }, cfg.boot.suiteAct2))
                }
                return h('select', { value: cfg.boot.suiteAct2, onChange: select(['boot', 'suiteAct2']) }, options)
              })(), '原版限制：第二幕是可选的；auto 跟随旧 suite 配置。'),
            ], { level: 2 }),

            section('时长与节奏', [
              field('第二幕时长上限 (ms)', h('input', {
                type: 'number', min: 0, max: 120000,
                value: cfg.boot.suiteAct2Ms, onChange: number(['boot', 'suiteAct2Ms']),
              }), '0 = 按模板原长播放，不裁剪；填正数才截断。'),
              field('每步自动停留 (ms)', h('input', {
                type: 'number', min: 0, max: 60000,
                value: cfg.boot.suiteHoldMs, onChange: number(['boot', 'suiteHoldMs']),
              }), '0 = 按 suite 模板原速；填 3000 则每个文字步骤至少停留 3 秒。'),
              field('身份卡停留 (ms)', h('input', {
                type: 'number', min: 0, max: 60000,
                value: cfg.boot.suitePopupMs, onChange: number(['boot', 'suitePopupMs']),
              }), '0 = 按模板；只作用于“身份名称/身份编号/权限等级”确认卡，不影响其他画面。'),
              field('停留时间 (ms)', h('input', {
                type: 'number', min: 0, max: 60000,
                value: cfg.boot.holdMs, onChange: number(['boot', 'holdMs']),
              }), '0 表示片头播完立即交接。'),
              field('淡出时长 (ms)', h('input', {
                type: 'number', min: 200, max: 5000, step: 50,
                value: cfg.boot.fadeMs, onChange: number(['boot', 'fadeMs']),
              }), ''),
              field('硬上限 (ms)', h('input', {
                type: 'number', min: 5000, max: 120000,
                value: cfg.boot.maxMs, onChange: number(['boot', 'maxMs']),
              }), '无论素材是否结束，超过此时长必定交接。'),
            ], { level: 2 }),

            section('素材与交互', [
              field('播放素材', (function () {
                var options = [h('option', { key: 'auto', value: 'auto' }, '随机（每次启动从素材池抽取）')]
                media.clips.forEach(function (item) {
                  options.push(h('option', { key: item.id, value: item.id }, item.name + ' (' + item.id + ')'))
                })
                var known = media.clips.some(function (item) { return item.id === cfg.boot.clip })
                if (cfg.boot.clip !== 'auto' && !known) {
                  options.push(h('option', { key: 'current', value: cfg.boot.clip }, cfg.boot.clip))
                }
                return h('select', { value: cfg.boot.clip, onChange: select(['boot', 'clip']) }, options)
              })(), '默认随机；下方“素材池”可勾选参与随机的素材。'),
              field('进入主界面的方式', h('select', {
                value: cfg.boot.trigger,
                onChange: select(['boot', 'trigger']),
              },
              h('option', { value: 'auto' }, '按播放设置自动进入'),
              h('option', { value: 'click' }, '点击画面提前进入')), '片头始终自动播放；点击模式可提前进入主界面。'),
              switchField('点击画面可跳过', cfg.boot.clickToEnter, checkbox(['boot', 'clickToEnter'])),
              field('显示跳过提示', h('input', {
                type: 'checkbox', className: 'dbn-cfg-check', checked: cfg.boot.showHint, disabled: true,
                onChange: checkbox(['boot', 'showHint']),
              }), '当前版本固定隐藏跳过提示，保留原有偏好。'),
              field('提示延迟 (ms)', h('input', {
                type: 'number', min: 3000, max: 60000, step: 500, disabled: true,
                value: cfg.boot.hintAfterMs, onChange: number(['boot', 'hintAfterMs']),
              }), '静默启动期间，此项暂不生效。'),
              switchField('片头声音', cfg.boot.sound, checkbox(['boot', 'sound'])),
              sliderField('音量', cfg.boot.volume, ['boot', 'volume']),
            ], { level: 2 }),
          ], { stack: true }),

          section('suite 原版配置（高级）', [
            section('身份与交互', [
              suiteText('身份名称', 'identity', '终幕欢迎语和第二幕身份卡使用。'),
              suiteText('身份编号', 'identityId', ''),
              suiteText('权限等级', 'accessLevel', ''),
              suiteSwitch('需要人工确认', 'requireInteraction'),
              suiteSwitch('允许跳过（SKIP / Esc）', 'allowSkip'),
              suiteSelect('界面音效', 'sfx', [['audio', '真实素材（audio）'], ['synth', '现场合成（synth）']], ''),
              suiteSwitch('背景底噪', 'bedNoise'),
            ], { level: 2 }),
            section('语音与音效', [
              suiteSwitch('启用配音播报', 'voice'),
              suiteSelect('配音语言', 'voiceLang', [['en', '英文'], ['zh', '中文'], ['both', '中英双语']], ''),
              suiteText('配音音色名', 'voiceName', '留空自动挑选。'),
              suiteNumber('语速', 'voiceRate', 0.5, 2, 0.01, '默认 0.88。'),
              suiteNumber('音调', 'voicePitch', 0.5, 2, 0.01, '默认 0.85。'),
              suiteNumber('音量', 'voiceVolume', 0, 1, 0.01, ''),
              suiteSwitch('念台词前轻提示', 'voiceCue'),
              suiteSelect('语音来源', 'voiceSource', [['asset', '真声素材（asset）'], ['tts', 'TTS（tts）']], ''),
              suiteSelect('配音音色包', 'voicePack', [['f', '英文 F（默认）'], ['g', '日文 1'], ['h', '日文 2'], ['i', '日文 3'], ['j', '日文 4'], ['k', '日文 5']], ''),
              suiteSelect('声音效果', 'voiceFx', [['none', '无'], ['ai-mech', 'AI 机械'], ['robot', '机器人'], ['radio', '电台'], ['oldtv', '老电视'], ['dark', '低沉']], ''),
              suiteNumber('提示音后留白 (ms)', 'voiceLead', 0, 2000, 10, ''),
              suiteNumber('终幕欢迎延迟 (ms)', 'welcomeDelay', 0, 3000, 10, ''),
            ], { level: 2 }),
            section('背景音乐（用户自备）', [
              suiteSwitch('启用背景音乐', 'bgmEnabled'),
              suiteSwitch('整体循环', 'bgmLoop'),
              suiteText('主音乐文件名', 'bgmFile', '放在 ~/.dsh/startup-music。'),
              suiteText('第二段换曲', 'bgmFile2', '留空表示同一首。'),
              suiteNumber('音乐音量', 'bgmVolume', 0, 1, 0.01, ''),
              suiteNumber('拍速 BPM', 'bgmBpm', 30, 240, 1, ''),
              suiteNumber('第一段拍数', 'bgmBeats1', 1, 256, 1, ''),
              suiteNumber('第二段拍数', 'bgmBeats2', 1, 256, 1, ''),
              suiteNumber('第一段起点 (s)', 'bgm1Start', 0, 600, 0.1, ''),
              suiteNumber('第二段起点 (s)', 'bgm2Start', 0, 600, 0.1, ''),
              suiteNumber('第一段淡入 (s)', 'bgm1FadeIn', 0, 10, 0.1, ''),
              suiteNumber('第一段淡出 (s)', 'bgm1FadeOut', 0, 10, 0.1, ''),
              suiteNumber('第二段淡入 (s)', 'bgm2FadeIn', 0, 10, 0.1, ''),
              suiteNumber('第二段淡出 (s)', 'bgm2FadeOut', 0, 10, 0.1, ''),
              suiteNumber('两段交叉 (ms)', 'bgmCrossfade', 0, 10000, 50, ''),
              suiteSwitch('第二段循环', 'bgm2Loop'),
              suiteSwitch('配音时自动闪避', 'bgmDuck'),
            ], { level: 2 }),
            section('转场与视觉', [
              suiteSelect('主题', 'theme', [['light', '浅色'], ['dark', '深色']], ''),
              suiteNumber('速度倍率', 'speed', 0.35, 3, 0.05, ''),
              suiteSelect('第一幕入场', 'transitionIn', [['dissolve', '叠化'], ['flash', '闪白'], ['glitch', '故障'], ['scanline', '扫描线'], ['slide', '滑动'], ['iris', '光圈'], ['black', '黑场'], ['none', '无']], ''),
              suiteSelect('两幕衔接', 'transitionJoin', [['dissolve', '叠化'], ['flash', '闪白'], ['glitch', '故障'], ['scanline', '扫描线'], ['slide', '滑动'], ['iris', '光圈'], ['black', '黑场'], ['none', '无']], ''),
              suiteSelect('第二幕退场', 'transitionOut', [['dissolve', '叠化'], ['flash', '闪白'], ['glitch', '故障'], ['scanline', '扫描线'], ['slide', '滑动'], ['iris', '光圈'], ['black', '黑场'], ['none', '无']], ''),
              suiteNumber('转场时长 (ms)', 'transitionMs', 0, 5000, 10, ''),
              suiteSelect('转场方向', 'transitionDir', [['left', '左'], ['right', '右'], ['up', '上'], ['down', '下']], ''),
              suiteColor('主强调色', 'accent', '显示为中文颜色名；保存的仍是 suite 需要的色值。'),
              suiteColor('故障色 A', 'glitchA', ''),
              suiteColor('故障色 B', 'glitchB', ''),
              suiteSwitch('第一幕视频原声', 'act1VideoSound'),
              suiteSwitch('第二幕视频原声', 'act2VideoSound'),
            ], { level: 2 }),
            section('品牌与终幕文案', [
              suiteText('品牌 1', 'brand1', ''),
              suiteText('品牌 2', 'brand2', ''),
              suiteText('品牌 3A', 'brand3a', ''),
              suiteText('品牌 3B', 'brand3b', ''),
              suiteText('组织中文', 'orgZh', ''),
              suiteText('组织英文', 'orgEn', ''),
              suiteText('组织副标题', 'orgSub', ''),
              suiteText('欢迎框', 'welcomeBox', ''),
              suiteText('页脚', 'footer', ''),
            ], { level: 2 }),
            section('大肥鱼模板专属', [
              suiteText('连接用户名', 'bigfishUsername', ''),
              suiteText('提示标题', 'bigfishTitle', ''),
              suiteText('提示正文', 'bigfishDesc', ''),
              suiteSwitch('强制掉线彩蛋', 'bigfishForceEgg'),
              suiteSelect('模板内配音效果', 'bigfishVoiceFx', [['none', '无'], ['ai-mech', 'AI 机械'], ['robot', '机器人'], ['radio', '电台'], ['oldtv', '老电视'], ['dark', '低沉']], ''),
              suiteNumber('模板内配音音量 (0-100)', 'bigfishVoiceVolume', 0, 100, 1, ''),
            ], { level: 2 }),
            h('p', {
              className: 'dbn-cfg-note dbn-cfg-span',
              key: 'suite-note',
            }, '这些字段写入 nexus 配置的 extensions.suite，并覆盖 dsh-startup.json 的同名键；旧 suite 配置文件不会被改写。'),
          ], { stack: true }),

          section('550C / UEG 原版配置', engineDraft ? [
            section('550C 片头', [
              engineSelect('550C 片头档位', ['mode'], [['off', '关闭'], ['simple', '简易 · 约 4 秒'], ['full', '完整 · 约 17 秒']]),
              engineSelect('550C 配色', ['scheme'], [['amber', '琥珀'], ['green', '绿'], ['cyan', '青'], ['white', '白']]),
              engineButtons('550C 预览', [actionButton('预览 550C', function () { return preview('splash') })]),
            ], { level: 2 }),
            section('UEG 登录与身份卡', [
              engineSelect('UEG 登录界面', ['login'], [['off', '关闭'], ['ueg', 'UEG 登录界面']]),
              engineSelect('UEG 配音', ['voice'], [['off', '关闭'], ['female', '女声 · 开发中'], ['male', '男声']]),
              engineSelect('UEG 自动进入', ['autoplay'], [['on', '自动'], ['off', '手动确认']]),
              engineSelect('UEG 节奏', ['speed'], [['slow', '慢'], ['normal', '标准'], ['fast', '快']], '沿用原版偏好；当前 UEG 三幕播放采用原版固定节奏。'),
              engineText('UEG 用户名', ['user']),
              engineText('英文名 / 拼音', ['card', 'en']),
              engineText('职务 / 所属单位', ['card', 'post']),
              engineText('授权等级', ['card', 'level']),
              engineText('签发机构', ['card', 'issuer']),
              engineText('有效期', ['card', 'valid']),
              engineText('许可范围', ['card', 'scope']),
              engineText('生物特征', ['card', 'bio']),
              field('导入身份照片', h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', disabled: busy, onChange: function (event) { var file = event.target.files[0]; event.target.value = ''; if (file) return engineAction(function () { return importPhoto(file) }, function (photo) { updateEngine(['photo'], photo) }) } }), 'JPEG / PNG / WebP / GIF，最大 5 MiB、1600 万像素，8 秒处理超时；自动居中裁成 256 × 256，点击保存后生效。'),
              engineButtons('身份照片', [engineDraft.photo ? h('img', { key: 'photo', src: engineDraft.photo, alt: '身份照片预览', width: 76, height: 96, style: { objectFit: 'cover', borderRadius: 8 } }) : h('span', { key: 'empty' }, '使用默认照片'), actionButton('清除照片', function () { updateEngine(['photo'], '') })]),
              engineText('二维码内容', ['qrText'], '可填写链接或文字，再生成二维码。也可从图片识别。'),
              field('识别二维码图片', h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', disabled: busy, onChange: function (event) { var file = event.target.files[0]; event.target.value = ''; if (file) return engineAction(function (settings) { return decodeIdentityQr(settings, file) }, receiveQr) } }), '仅在本机识别；8 秒超时，切换分区或收起卡片会取消，旧二维码草稿保留。'),
              engineButtons('身份卡二维码', [actionButton('生成二维码', function () { return engineAction(function (settings) { return settings.makeQr(engineDraft.qrText) }, receiveQr) }), actionButton('清除二维码', function () { changeDraft(life.current.draft, Object.assign({}, life.current.engine, { qrText: '', qrPayload: '' })) }), h('span', { key: 'qr-state', role: 'status' }, engineDraft.qrPayload ? '已配置二维码，点击保存后生效。' : '未配置二维码')]),
              engineButtons('UEG 预览', [actionButton('预览 UEG', function () { return preview('ueg') })]),
            ], { level: 2 }),
            section('550C 背景音乐', [
              switchField('启用 550C 音乐', engineDraft.bgm.enabled, engineInput(['bgm', 'enabled'])),
              field('550C 音量', h('input', { type: 'number', min: 0, max: 1, step: 0.05, value: engineDraft.bgm.volume, onChange: engineInput(['bgm', 'volume'], true) }), '0 至 1。'),
              field('550C 音乐淡出 (ms)', h('input', { type: 'number', min: 300, max: 4000, step: 100, value: engineDraft.bgm.fade, onChange: engineInput(['bgm', 'fade'], true) }), ''),
              engineSelect('550C 当前曲目', ['bgm', 'current'], [['', '无']].concat(engineDraft.tracks.map(function (track) { return [track.id, track.name] }))),
              field('550C 音乐目录', h('input', { type: 'text', value: typeof paths.music === 'string' ? paths.music : '', readOnly: true, ref: musicPathInput, placeholder: '重新加载插件以获取音乐目录', onFocus: function (event) { event.target.select() } }), '音乐文件可集中放在这里，然后从下方“导入 550C 音乐”选择；导入后存入本机曲库。'),
              engineButtons('目录操作', [h('button', { key: 'copy-music-path', type: 'button', className: 'dbn-cfg-btn', disabled: typeof paths.music !== 'string' || !paths.music, onClick: copyMusicPath }, '复制音乐路径'), h('span', { key: 'music-path-message', role: 'status', 'aria-live': 'polite' }, musicPathMessage)]),
              field('导入 550C 音乐', h('input', { type: 'file', accept: 'audio/*', disabled: busy, onChange: function (event) { var file = event.target.files[0]; event.target.value = ''; if (file) return engineAction(function (settings) { return importMusicFile(settings, file) }, refreshTracks) } }), '导入、改名和移除立即生效；原始音频预算 3774464 B，包含仍存留的旧版和待清理音频。读取、解码与等待写入共用 8 秒超时，切换分区或收起卡片会取消导入。播放开关、选曲和音量通过顶部保存。'),
              engineButtons('音乐试听', [actionButton('试听当前曲目', function () { return engineAction(function (settings) { return settings.previewMusic(life.current.engine.bgm.current, draftAudioMix(life.current.draft.audio)) }) }), actionButton('停止试听', function () { return engineAction(function (settings) { return settings.stopMusic() }) })]),
              musicStorageView(),
              engineDraft.tracks.map(function (track, index) {
                var label = '曲目 ' + (index + 1)
                var inputId = nextId('track', track.id)
                var durationId = inputId + '-duration'
                return h('div', { key: track.id, 'data-zone': 'assets', className: 'dbn-cfg-track dbn-cfg-span', role: 'group', 'aria-label': label },
                  h('div', { className: 'dbn-cfg-track-head' },
                    h('label', { className: 'dbn-cfg-track-label', htmlFor: inputId }, label),
                    h('span', { className: 'dbn-cfg-track-time', id: durationId }, Math.round(Number(track.duration) || 0) + ' 秒')),
                  h('div', { className: 'dbn-cfg-track-edit' },
                    h('input', { id: inputId, className: 'dbn-cfg-input', type: 'text', value: track.name, 'aria-describedby': durationId, onChange: function (event) { var name = event.target.value; var next = Object.assign({}, life.current.engine, { tracks: life.current.engine.tracks.map(function (item) { return item.id === track.id ? Object.assign({}, item, { name: name }) : item }) }); life.current.engine = next; setEngineDraft(next) } }),
                    h('div', { className: 'dbn-cfg-track-actions' },
                      React.cloneElement(actionButton('保存曲名', function () { return engineAction(function (settings) { return settings.renameMusic(track.id, track.name) }, refreshTracks) }), { 'aria-label': '保存' + label + ' 的曲名' }),
                      React.cloneElement(actionButton('移除曲目', function () { setPendingDelete({ id: track.id, name: track.name, focus: inputId }) }), { 'aria-label': '移除' + label }))))
              }),
            ], { level: 2 }),
            h('p', { key: '550c-note', className: 'dbn-cfg-note dbn-cfg-span' }, '550C 与 UEG 沿用原有本机配置。普通配置点击顶部保存；预览只使用临时草稿。'),
          ] : [h('p', { key: '550c-loading', className: 'dbn-cfg-note dbn-cfg-span', role: editorFailure ? 'alert' : 'status' }, editorFailure ? '550C 配置读取失败：' + editorFailure + '。请重新打开插件页重试。' : '正在读取 550C 配置…')], { stack: true }),

          section('屏保', [
            switchField('启用屏保', cfg.saver.enabled, checkbox(['saver', 'enabled'])),
            field('空闲触发 (ms)', h('input', {
              type: 'number', min: 30000, max: 3600000, step: 1000,
              value: cfg.saver.idleMs, onChange: number(['saver', 'idleMs']),
            }), ''),
            field('轮换间隔 (ms)', h('input', {
              type: 'number', min: 0, max: 600000,
              value: cfg.saver.rotateMs, onChange: number(['saver', 'rotateMs']),
            }), '0 表示不轮换。'),
            field('指定素材', h('input', {
              value: cfg.saver.pool,
              placeholder: 'auto 或 saver-1',
              onChange: function (event) { update(['saver', 'pool'], event.target.value) },
            }), ''),
            switchField('显示退出提示', cfg.saver.hint, checkbox(['saver', 'hint'])),
            switchField('点击破屏', cfg.saver.breakEffect, checkbox(['saver', 'breakEffect'])),
            field('指针动效', h('select', { value: cfg.saver.pointerEffect || 'random', onChange: select(['saver', 'pointerEffect']) }, [['none', '关闭'], ['random', '随机'], ['ripples', '涟漪'], ['attract', '引力'], ['lens', '透镜']].map(function (item) { return h('option', { key: item[0], value: item[0] }, item[1]) })), '保留原版屏保指针表现；减少动态效果偏好仍由运行时处理。'),
            field('破屏风格', h('select', {
              value: cfg.saver.breakStyle, onChange: select(['saver', 'breakStyle']),
            },
            h('option', { value: 'random' }, '随机'),
            h('option', { value: 'particles' }, '粒子'),
            h('option', { value: 'fall' }, '坠落'),
            h('option', { value: 'glitch' }, '故障')), ''),
            switchField('屏保声音', cfg.saver.sound, checkbox(['saver', 'sound'])),
            sliderField('音量', cfg.saver.volume, ['saver', 'volume']),
          ]),

          cfg.wallpaper ? section('壁纸', [
            switchField('启用壁纸', cfg.wallpaper.enabled, checkbox(['wallpaper', 'enabled'])),
            field('壁纸图片', h('input', { type: 'text', value: cfg.wallpaper.image || '', onChange: select(['wallpaper', 'image']) }), '填写原配置使用的图片地址；保存前只编辑草稿，不会在设置卡中自动加载。'),
            field('壁纸颜色', h('input', { type: 'text', value: cfg.wallpaper.color || '', placeholder: '留空或颜色值，例如 #141b24', onChange: select(['wallpaper', 'color']) }), '壁纸配色与本设置卡片的深浅主题相互独立。'),
            sliderField('壁纸不透明度', cfg.wallpaper.opacity, ['wallpaper', 'opacity']),
          ]) : null,

          section('素材池', [
            paths.media
              ? h('p', { className: 'dbn-cfg-path dbn-cfg-span', key: 'path-media' }, '素材目录：' + paths.media)
              : null,
            paths.suite
              ? h('p', { className: 'dbn-cfg-path dbn-cfg-span', key: 'path-suite' }, 'suite 引擎目录：' + paths.suite)
              : null,
            h('p', { className: 'dbn-cfg-note dbn-cfg-span', key: 'media-draft' }, '本区同时管理片头、屏保和原版 550C 曲库。三类素材保留各自存储与ID。'),
          ], { stack: true }),

          section('高级', [
            switchField('诊断日志', cfg.advanced.diag, checkbox(['advanced', 'diag'])),
            switchField('启动追踪', cfg.advanced.trace, checkbox(['advanced', 'trace'])),
            field('减少动态效果', h('select', {
              value: cfg.boot.reducedMotion, onChange: select(['boot', 'reducedMotion']),
            },
            h('option', { value: 'auto' }, '跟随系统'),
            h('option', { value: 'on' }, '强制开启'),
            h('option', { value: 'off' }, '强制关闭')), ''),
          ])
      ]
      function qrPreview(payload) {
        try {
          var match = /^(\d+):([A-Za-z0-9+/]+={0,2})$/.exec(payload || '')
          var size = match && Number(match[1])
          if (!match || size < 21 || size > 177 || (size - 21) % 4 || typeof window.atob !== 'function') return null
          var bytes = window.atob(match[2]), commands = []
          if (bytes.length !== Math.ceil(size * size / 8)) return null
          for (var index = 0; index < size * size; index++) if (bytes.charCodeAt(index >> 3) & (1 << (7 - (index & 7)))) commands.push('M' + (index % size + 4) + ' ' + (Math.floor(index / size) + 4) + 'h1v1h-1z')
          return h('svg', { className: 'dbn-studio-qr', role: 'img', 'aria-label': '身份卡真实二维码', viewBox: '0 0 ' + (size + 8) + ' ' + (size + 8), shapeRendering: 'crispEdges' }, h('rect', { width: size + 8, height: size + 8, fill: '#fff' }), h('path', { d: commands.join(''), fill: '#000' }))
        } catch (failure) { return null }
      }
      function identityPreview() {
        if (!engineDraft) return h('p', { className: 'dbn-cfg-note' }, '身份编辑器加载后显示本地草稿。')
        var card = engineDraft.card || {}, qr = qrPreview(engineDraft.qrPayload)
        return h('figure', { className: 'dbn-studio-identity', 'aria-label': '身份卡草稿预览' },
          h('figcaption', null, 'UEG · 身份卡草稿', h('span', { className: 'dbn-studio-badge' }, '仅本机预览')),
          h('div', { className: 'dbn-studio-identity-body' },
            engineDraft.photo ? h('img', { className: 'dbn-studio-photo', src: engineDraft.photo, alt: '当前草稿身份照片', width: 112, height: 112 }) : h('div', { className: 'dbn-studio-photo dbn-studio-placeholder', role: 'img', 'aria-label': '默认照片占位' }, 'UEG'),
            h('div', { className: 'dbn-studio-identity-text' }, h('strong', null, engineDraft.user || '未填写姓名'), h('p', null, card.en || '英文名 / 拼音'), h('p', null, card.post || '职务 / 所属单位'), h('dl', null, [['授权等级', card.level], ['签发机构', card.issuer], ['有效期', card.valid], ['许可范围', card.scope], ['生物特征', card.bio]].map(function (pair) { return h('div', { key: pair[0] }, h('dt', null, pair[0]), h('dd', null, pair[1] || '—')) }))),
            qr || h('p', { className: 'dbn-cfg-note' }, '生成二维码后显示真实位矩阵。')),
          h('p', { className: 'dbn-cfg-note' }, '静态身份草稿；完整演出使用“预览 UEG”。'))
      }
      function drawGlobe(node) {
        if (!node || node.dataset.ready) return
        var ctx = node.getContext('2d')
        if (!ctx) return
        node.dataset.ready = 'yes'
        ctx.translate(480, 190)
        ctx.rotate(-0.32)
        var radius = 224, seed = 40
        function random() { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
        function ellipse(y, a, b, color) {
          ctx.strokeStyle = color
          ctx.beginPath()
          ctx.ellipse(0, y, a, b, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        var light = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.4)
        light.addColorStop(0, '#071828')
        light.addColorStop(0.62, '#0a2d3c')
        light.addColorStop(0.71, '#247180')
        light.addColorStop(1, 'transparent')
        ctx.fillStyle = light
        ctx.fillRect(-400, -400, 800, 800)
        for (var j = -11; j <= 11; j++) {
          var latitude = j / 12, arc = Math.sqrt(1 - latitude * latitude) * radius
          ellipse(latitude * radius * 0.97, arc, arc * 0.24, '#81f3ff5a')
          if (j > 0) ellipse(0, j / 12 * radius, radius, '#81f3ff57')
        }
        ctx.fillStyle = '#b7fffaad'
        for (var k = 0; k < 9500; k++) {
          var a = random() * Math.PI, t = random() * Math.PI
          var x = Math.cos(a) * Math.sin(t), y = Math.cos(t), z = Math.sin(t) * Math.sin(a)
          if (Math.sin(9*x + 2*y) + Math.cos(13*y + 3*x) + Math.sin(16*z + 4*x) + 0.7*Math.cos(29*x - 33*y) + random() > 1.35) ctx.fillRect(x*radius, y*radius, 2, 2)
        }
        ellipse(0, radius, radius, '#bcffff')
        ellipse(0, 392, 88, '#aeffff')
        ellipse(0, 405, 96, '#8dfbff77')
        ctx.setLineDash([2, 8])
        ctx.lineWidth = 4
        ellipse(0, 249, 249, '#94ffff88')
      }

      function sceneView(saver) {
        var effects = { dissolve: '叠化', flash: '闪白', glitch: '故障', scanline: '扫描线', slide: '滑动', iris: '光圈', black: '黑场', none: '无' }
        var entry = suiteCfg.transitionIn || 'dissolve'
        var wall = cfg.wallpaper || {}
        var title = saver ? (cfg.saver.enabled ? '空闲 ' + (cfg.saver.idleMs / 1000) + ' 秒后启动屏保' : '屏保已关闭') : 'Suite · 第一幕入场'
        var text = saver ? (wall.enabled ? '壁纸不透明度 ' + Math.round(wall.opacity * 100) + '% · 示意图' : '壁纸已关闭') : (effects[entry] || '跟随模板') + ' · 转场示意'
        function demonstrate(event) {
          var sample = event.currentTarget.parentNode.querySelector('.dbn-sample span')
          if (!sample.animate || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return
          var slide = { left: '100%,0', right: '-100%,0', up: '0,100%', down: '0,-100%' }
          var from = { dissolve: { opacity: 0 }, slide: { transform: 'translate(' + (slide[suiteCfg.transitionDir] || slide.left) + ')' }, flash: { filter: 'brightness(2)' }, black: { filter: 'brightness(0)' }, glitch: { transform: 'skewX(28deg)', filter: 'hue-rotate(160deg)' }, iris: { clipPath: 'circle(0%)' }, scanline: { clipPath: 'inset(0 0 100% 0)' } }
          if (from[entry]) sample.animate([from[entry], { opacity: 1, transform: 'none', clipPath: entry === 'iris' ? 'circle(80%)' : 'inset(0)', filter: 'none' }], { duration: Math.max(350, Number(suiteCfg.transitionMs) || 650), easing: 'ease-out' })
        }
        return h('div', { className: 'dbn-scene' },
          h('div', { className: 'dbn-sample', 'aria-hidden': true }, h('span', { style: saver ? { opacity: wall.enabled ? wall.opacity : 0.3 } : undefined }, studioIcon(saver ? 'saver' : 'logo'))),
          h('div', { className: 'dbn-step' }, h('strong', null, title), h('small', null, text)),
          saver ? actionButton('管理素材', function () { activateZone('assets'); focusId(instance.current + '-tab-assets') }) :
            h('button', { type: 'button', className: 'dbn-cfg-btn dbn-demo', onClick: demonstrate, disabled: entry === 'none' }, '演示入场'))
      }

      function studioIcon(key) {
        var icons = {
          logo: 'M2 8l10-6 10 6-10 6z M2 12l10 6 10-6 M2 16l10 6 10-6',
          overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
          playback: 'M6 3l14 9-14 9z', visual: 'M12 2l2.6 7.4L22 12l-7.4 2.5L12 22l-2.5-7.5L2 12l7.5-2.6z',
          audio: 'M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4',
          identity: 'M2 5h20v14H2z M6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M5 16q3-5 6 0 M14 10h5m-5 4h4',
          assets: 'M3 4h18v16H3z M3 17l6-7 5 6 3-4 4 5 M14 8h1',
          saver: 'M2 4h20v13H2z M8 21h8m-4-4v4',
          advanced: 'M3 6h5m4 0h9M3 12h12m4 0h2M3 18h2m4 0h12M8 4v4h4V4z M15 10v4h4v-4z M5 16v4h4v-4z',
          shuffle: 'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3l4-4m4-5 3-3h4m-3-3 3 3-3 3',
          check: 'M4 12l5 5 11-11'
        }
        return h('svg', { width: key === 'logo' ? 23 : 16, height: key === 'logo' ? 23 : 16, viewBox: '0 0 24 24', 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: icons[key] }))
      }

      function overviewView() {
        var choice = cfg.boot.choice, random = choice === 'random' || choice === 'random-all'
        var modes = [
          ['clip', '视频片头', 'VIDEO INTRO', 'assets'],
          ['suite', 'Suite 冷启动', 'BOOT SEQUENCE', 'logo'],
          ['550c', '550C / UEG', 'SYSTEM ACCESS', 'identity'],
          [random ? choice : 'random-all', '随机播放', 'SHUFFLE', 'shuffle']
        ]
        var mode = modes.find(function (entry) { return entry[0] === choice }) || modes[0]
        function options(label, key, pairs) {
          return h('div', { className: 'dbn-quick', role: 'group', 'aria-label': label }, h('span', null, label),
            h('div', { className: 'dbn-segments' }, pairs.map(function (pair) {
              return h('button', { type: 'button', key: pair[0], 'aria-pressed': cfg.boot[key] === pair[0], disabled: busy,
                onClick: function () { if (cfg.boot[key] !== pair[0]) update(['boot', key], pair[0]) } }, pair[1])
            })))
        }
        return h('div', { className: 'dbn-studio-overview', 'data-overview': true },
          h('div', { className: 'dbn-hero', 'data-mode': mode[3] },
            mode[0] === '550c' && activeZone === 'overview' ? h('canvas', { width: 820, height: 380, ref: drawGlobe, 'aria-hidden': true }) : h('div', { className: 'dbn-orbit', 'aria-hidden': true }, h('i'), h('i'), h('i')),
            h('small', null, mode[2]), h('strong', null, mode[1]),
            h('button', { className: 'dbn-cfg-btn', type: 'button', disabled: busy, onClick: function () { return preview() } }, studioIcon('playback'), '预览草稿')),
          h('div', { className: 'dbn-modes', role: 'group', 'aria-label': '选择启动模式' }, modes.map(function (entry) {
            var active = entry[0] === choice
            return h('button', { key: entry[3], type: 'button', 'data-mode': entry[3], 'aria-pressed': active, disabled: busy,
              onClick: function () { if (!active) update(['boot', 'choice'], entry[0]) } },
              h('span', null, studioIcon(entry[3]), entry[1]), active ? studioIcon('check') : null)
          })),
          random ? options('随机范围', 'choice', [['random', '视频与 Suite'], ['random-all', '全部三种']]) : null,
          options('播放频率', 'mode', [['always', '每次启动'], ['session', '每个会话'], ['daily', '每天一次']]),
          cfg.audio && descriptors['audio.masterVolume'] && typeof cfg.audio.masterVolume === 'number' ?
            h('label', { className: 'dbn-quick' }, '总音量', h('input', { type: 'range', className: 'dbn-cfg-range', min: 0, max: 1, step: 0.05,
              'aria-label': '快速调整总音量', disabled: busy, value: cfg.audio.masterVolume, onChange: number(['audio', 'masterVolume']),
              style: { '--pct': Math.round(cfg.audio.masterVolume * 100) + '%' } }), h('span', { className: 'dbn-cfg-value' }, cfg.audio.muted ? '已静音' : Math.round(cfg.audio.masterVolume * 100) + '%')) : null)
      }

      function runtimeView() {
        var runtime = window.__BOOT_NEXUS__, plan = runtime && runtime.plan
        return h('details', { className: 'dbn-diagnostics' }, h('summary', null, '运行状态与配置摘要'),
          h('div', { className: 'dbn-studio-states' },
            h('p', null, '草稿：' + (dirty ? '有未保存修改' : '与保存基线一致')),
            h('p', null, '保存基线：' + (baseline && baseline.digest ? String(baseline.digest).slice(0, 12) : '宿主未返回摘要')),
            h('p', null, '运行态：' + (runtime ? runtime.state || runtime.phase || '已加载' : '尚未加载') + (plan && plan.boot ? ' · ' + (plan.boot.choice || plan.boot.mode || '') : ''))))
      }
      function audioMixerView() {
        var fields = [['masterVolume', '总音量倍率'], ['muted', '全局静音'], ['videoVolume', '视频音量倍率'], ['suiteVolume', 'Suite 音量倍率'], ['musicVolume', '音乐音量倍率'], ['voiceVolume', '语音音量倍率'], ['effectsVolume', '音效音量倍率']]
        var declared = fields.filter(function (pair) { return descriptors['audio.' + pair[0]] && cfg.audio && cfg.audio[pair[0]] !== undefined })
        if (!declared.length) return h('p', { className: 'dbn-cfg-note' }, '当前宿主尚未声明统一音频倍率，原版声音偏好仍可独立编辑。')
        return h('section', { className: 'dbn-cfg-sub dbn-mix', 'aria-label': '统一音频混音' }, h('h4', { className: 'dbn-cfg-subtitle' }, '统一音频混音'),
          h('p', { className: 'dbn-cfg-note' }, '100% 保持原音量。预览与试听使用当前草稿，静音不会改动各组音量。'),
          h('div', { className: 'dbn-cfg-grid' }, declared.map(function (pair) { return pair[0] === 'muted' ? switchField(pair[1], cfg.audio[pair[0]], checkbox(['audio', pair[0]])) : sliderField(pair[1], cfg.audio[pair[0]], ['audio', pair[0]]) })))
      }
      function transferView() {
        return h('section', { className: 'dbn-cfg-sub', 'aria-label': '配置与草稿管理' }, h('h4', { className: 'dbn-cfg-subtitle' }, '配置与草稿管理'),
          h('p', { className: 'dbn-cfg-note' }, '配置文件仅包含 Nexus 主机草稿及扩展；身份照片、二维码和原生曲库保留在本机。导入只进入草稿。'),
          h('div', { className: 'dbn-studio-actions' }, actionButton('导出配置', exportConfig), actionButton('重置全部草稿', function () { resetDraft() })),
          field('导入配置文件', h('input', { type: 'file', accept: 'application/json,.json', 'data-path': 'transfer.import', disabled: busy, onChange: function (event) { var file = event.target.files[0]; event.target.value = ''; return importConfig(file) } }), '支持 Nexus Studio 导出格式及原有裸配置 JSON；上限 1 MB。'),
          exportText ? [field('导出配置内容', h('textarea', { rows: 8, value: exportText, readOnly: true, 'data-path': 'transfer.export', onFocus: function (event) { event.target.select() } }), '可复制或下载为 JSON。'), actionButton('下载配置 JSON', downloadConfig)] : null,
          field('编辑器主题', h('select', { value: uiTheme, 'data-path': 'ui.theme', onChange: function (event) { setUiTheme(event.target.value) } }, [['auto', '跟随系统'], ['dark', '深色'], ['light', '浅色']].map(function (item) { return h('option', { key: item[0], value: item[0] }, item[1]) })), '仅影响这张设置卡片。'))
      }
      function itemText(item) { if (typeof item === 'string' || typeof item === 'number') return String(item); if (!item || !item.props) return ''; return (Array.isArray(item.props.children) ? item.props.children : [item.props.children]).map(itemText).join(' ') }
      var specialPanels = { overview: overviewView(), visual: sceneView(false), saver: sceneView(true), identity: identityPreview(), audio: audioMixerView(), assets: assetCenterView(), advanced: h('div', null, transferView(), runtimeView()) }
      var searchResults = [], searchedPaths = Object.create(null)
      function collectSearch(item) {
        if (Array.isArray(item)) { item.forEach(collectSearch); return }
        if (!item || !item.props) return
        var path = item.props['data-field-path']
        if (path && item.props['data-zone']) {
          if (!searchedPaths[path] && (path + ' ' + itemText(item)).toLocaleLowerCase().indexOf(searchQuery.trim().toLocaleLowerCase()) >= 0) { searchedPaths[path] = true; searchResults.push({ path: path, label: itemText(item).slice(0, 84) }) }
          return
        }
        collectSearch(item.props.children)
      }
      if (searchQuery.trim()) { formGroups.forEach(function (group) { collectSearch(group.items) }); Object.keys(specialPanels).forEach(function (key) { collectSearch(specialPanels[key]) }) }
      var panels = STUDIO_ZONES.map(function (zone) {
        var groups = formGroups.map(function (group) {
          var items = group.items.filter(function (item) { return (item.props && item.props['data-zone'] || GROUP_ZONES[group.title] || 'advanced') === zone[0] })
          if (!items.length) return null
          var titleId = nextId('group', zone[0] + '-' + group.title)
          return h('section', { className: 'dbn-cfg-sub', 'data-group': group.title, key: group.title, 'aria-labelledby': titleId },
            h('h4', { className: 'dbn-cfg-subtitle', id: titleId }, group.title),
            h('div', { className: 'dbn-cfg-grid' }, items))
        })
        var extra = specialPanels[zone[0]]
        if (zone[0] === 'audio') {
          extra = h('div', null, extra, h('div', { className: 'dbn-jump' }, groups.filter(Boolean).map(function (group) {
            var title = group.props.children[0]
            return actionButton(title.props.children, function () {
              var node = document.getElementById(title.props.id)
              if (node) { node.tabIndex = -1; node.focus(); node.scrollIntoView({ block: 'start' }) }
            })
          })))
        }
        if (zone[0] === 'playback' && (cfg.boot.choice === '550c' || cfg.boot.choice === 'clip')) {
          var other = []
          groups = groups.map(function (group) {
            if (!group) return null
            var rows = group.props.children[1].props.children
            var keep = rows.filter(function (item) {
              var path = item.props && item.props['data-field-path'] || ''
              if (/^(boot\.suite|extensions\.suite\.)/.test(path)) { other.push(item); return false }
              return true
            })
            return keep.length ? h('section', Object.assign({}, group.props, { key: group.props['data-group'] }), group.props.children[0], h('div', { className: 'dbn-cfg-grid' }, keep)) : null
          })
          if (other.length) groups.push(h('details', { key: 'optional-suite', className: 'dbn-tools' }, h('summary', null, 'Suite 模板与节奏 · 当前未使用'), h('div', { className: 'dbn-cfg-grid' }, other)))
        }
        if (zone[0] === 'identity' && engineDraft) {
          var index = groups.findIndex(function (group) { return group && group.props['data-group'] === 'UEG 登录与身份卡' })
          if (index >= 0) extra = h('div', { className: 'dbn-identity-editor' }, groups.splice(index, 1)[0], extra)
        }
        var enable = zone[0] === 'overview' ? groups.find(function (group) { return group && group.props['data-group'] === '播放与模板' }) : null
        return h('section', { key: zone[0], id: instance.current + '-panel-' + zone[0], className: 'dbn-studio-panel', role: 'tabpanel', 'aria-labelledby': instance.current + '-tab-' + zone[0], hidden: activeZone !== zone[0], inert: activeZone !== zone[0] ? '' : undefined, tabIndex: 0 },
          h('div', { className: 'dbn-studio-panel-head' }, h('h3', null, enable ? '启动动画' : zone[1]), enable ? enable.props.children[1] : actionButton('重置本区', function () { resetDraft(zone[0]) })),
          extra, enable ? groups.filter(function (group) { return group !== enable }) : groups)
      })
      return h('div', { className: 'dbn-cfg', 'data-section': activeZone, 'data-ui-theme': uiTheme },
        h('style', { key: 'dbn-cfg-css' }, CFG_CSS), header,
        h('div', { className: 'dbn-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, liveStatus),
        h('div', { className: 'dbn-sr', role: 'alert', 'aria-live': 'assertive', 'aria-atomic': 'true' }, error || ''),
        h('div', { id: instance.current + '-body' }, open ? h('div', { className: 'dbn-cfg-body' },
          h('p', { className: 'dbn-cfg-note', role: 'status', 'data-dirty': dirty ? 'true' : 'false' }, dirty ? '未保存的草稿' : status === 'saved' ? '已保存。下次启动生效。' : '与已保存配置一致'),
          previewMessage ? h('p', { className: 'dbn-cfg-note', role: 'status' }, previewMessage) : null,
          error ? h('p', { className: 'dbn-cfg-note', 'data-tone': 'error' }, error) : null,
          issues.length ? h('div', { className: 'dbn-studio-issues', role: 'region', 'aria-label': '草稿校验问题' }, h('h3', null, '请修正以下字段'), h('ul', null, issues.map(function (issue) { return h('li', { key: issue.path, id: fieldId(issue.path) + '-issue' }, h('button', { type: 'button', className: 'dbn-cfg-btn', 'data-issue-path': issue.path, onClick: function () { focusIssue(issue.path) } }, issue.path + '：' + issue.message)) }))) : null,
          warnings.length ? h('p', { className: 'dbn-cfg-note', 'data-tone': 'warn' }, '迁移/校验提示：' + warnings.join('；')) : null,
          payload.recovery && payload.recovery.blocked ? h('p', { className: 'dbn-cfg-note', role: 'alert', 'data-tone': 'error' }, '原配置恢复阻断，保存暂停：' + (payload.recovery.readError || '备份尚未完成')) : null,
          pendingDelete ? h('div', { className: 'dbn-studio-confirm', role: 'alertdialog', 'aria-modal': 'false', 'aria-labelledby': instance.current + '-delete-title', onKeyDown: function (event) { if (event.key === 'Escape') { event.preventDefault(); setPendingDelete(null); focusId(pendingDelete.focus) } } }, h('h3', { id: instance.current + '-delete-title' }, '移除曲目“' + pendingDelete.name + '”？'), h('p', null, '此操作会立即移除本机曲库内容。播放偏好和身份草稿保持暂存。'), h('div', { className: 'dbn-studio-actions' }, h('button', { type: 'button', className: 'dbn-cfg-btn', ref: function (node) { if (node && typeof node.focus === 'function') node.focus() }, onClick: function () { var id = pendingDelete.focus; setPendingDelete(null); focusId(id) } }, '保留曲目'), actionButton('确认移除', function () { var selected = pendingDelete; return engineAction(function (settings) { return settings.removeMusic(selected.id) }, function (result, settings) { refreshTracks(result, settings); setPendingDelete(null); focusId(instance.current + '-tab-assets') }) }))) : null,
          h('div', { className: 'dbn-studio-layout' },
            h('div', { className: 'dbn-rail' },
          h('div', { className: 'dbn-studio-search' }, h('label', { className: 'dbn-sr', htmlFor: instance.current + '-search' }, '搜索设置'), h('input', { id: instance.current + '-search', type: 'search', className: 'dbn-cfg-input', value: searchQuery, placeholder: '搜索设置…', onChange: function (event) { setSearchQuery(event.target.value) } }), searchQuery.trim() ? h('div', { role: 'region', 'aria-label': '设置搜索结果', className: 'dbn-studio-search-results' }, searchResults.length ? searchResults.slice(0, 30).map(function (item) { return h('button', { key: item.path, type: 'button', className: 'dbn-cfg-btn', onClick: function () { setSearchQuery(''); focusIssue(item.path) } }, item.label) }) : h('p', null, '没有匹配字段。')) : null),
            h('div', { className: 'dbn-studio-nav', role: 'tablist', 'aria-label': 'Nexus Studio 配置分区' }, STUDIO_ZONES.map(function (zone) {
              return h('button', { key: zone[0], type: 'button', className: 'dbn-studio-tab', role: 'tab', id: instance.current + '-tab-' + zone[0], 'aria-selected': activeZone === zone[0], 'aria-controls': instance.current + '-panel-' + zone[0], tabIndex: navFocus === zone[0] ? 0 : -1, onFocus: function () { setNavFocus(zone[0]) }, onClick: function () { activateZone(zone[0]) }, onKeyDown: function (event) { navKey(event, zone[0]) } }, studioIcon(zone[0]), zone[1])
            }))), h('div', { className: 'dbn-studio-content' }, panels))) : null))
    }

    function BootNexusSummary(props) {
      var text = '开机动画、随机素材、声音与屏保'
      var runtime = props && props.runtime
      if (!runtime || typeof runtime.createElement !== 'function') return text
      var h = runtime.createElement
      /*
       * The card's leading square is owned by DSH's plugin manager and is
       * hard-coded per registration id. This small mark lives in the summary
       * slot instead, so it travels with the plugin bundle and survives
       * upgrades and installs on another machine.
       */
      return h('span', {
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          minWidth: 0,
          maxWidth: '100%',
        },
      }, h('img', {
        src: '/dsh-boot-nexus/icon/icon-64.png',
        alt: '',
        width: 18,
        height: 18,
        style: {
          width: '18px',
          height: '18px',
          borderRadius: '4px',
          objectFit: 'cover',
          flex: '0 0 auto',
        },
      }), h('span', {
        style: {
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        },
      }, text))
    }

    /*
     * A throw while rendering the card used to take the whole plugin detail
     * view down with it. Catch it at the slot boundary and leave a readable,
     * still-themed card behind. React.Component is optional so the summary
     * slot and the offline render harness keep working without it.
     */
    var CardBoundary = null
    try {
      if (React && typeof React.Component === 'function') {
        CardBoundary = class extends React.Component {
          constructor(props) {
            super(props)
            this.state = { failed: false, message: '' }
          }
          static getDerivedStateFromError(error) {
            return { failed: true, message: String((error && error.message) || error || '未知错误') }
          }
          render() {
            if (!this.state.failed) return this.props.children
            return React.createElement('div', {
              className: 'dbn-cfg-fallback',
              role: 'alert',
              style: {
                marginTop: 8,
                padding: '14px 16px',
                border: '1px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, .16))',
                borderRadius: 'var(--dsw-radius-lg, 16px)',
                background: 'var(--dsw-alias-bg-layer-1, rgba(22, 23, 26, .96))',
                color: 'var(--dsw-alias-label-primary, #f3f4f6)',
                fontSize: 13,
                lineHeight: '20px',
              },
            },
            React.createElement('strong', null, '开机动画配置卡片渲染失败'),
            React.createElement('p', {
              style: { margin: '6px 0 0', color: 'var(--dsw-alias-label-secondary, #b7bdc6)' },
            }, this.state.message + '。插件本身仍然生效，重新加载页面即可重试。'))
          }
        }
      }
    } catch (error) { CardBoundary = null }

    function BootNexusEntry(props) {
      var runtime = props && props.runtime
      var view = props && props.view
      var component = view === 'summary' ? BootNexusSummary : BootNexusCard
      if (runtime && typeof runtime.createElement === 'function') {
        var element = runtime.createElement(component, props)
        if (view === 'summary' || !CardBoundary) return element
        return runtime.createElement(CardBoundary, null, element)
      }
      if (view === 'summary') return BootNexusSummary()
      return BootNexusCard(props)
    }

    function registerCard(ctx) {
      if (!React || typeof React.createElement !== 'function') return
      if (!ctx || typeof ctx.inject !== 'function') return
      /*
       * A client bundle can be evaluated more than once during an HMR reload,
       * and ctx.inject may call back once per owner. A registration owned by a
       * previous callback survives in the slot, so two identical cards appear
       * side by side. One page-wide owner is the only reliable guard.
       */
      try {
        var previous = window[CARD_KEY]
        if (previous && typeof previous.dispose === 'function') previous.dispose()
      } catch (error) { /* a broken previous card must not block this one */ }
      try { window[CARD_KEY] = null } catch (error) { /* no window */ }

      ctx.inject(['slots'], function (owner) {
        try {
          var slots = null
          try { slots = owner.get('slots') } catch (error) { slots = owner.slots }
          if (!slots && owner.slots) slots = owner.slots
          if (!slots || typeof slots.inject !== 'function' || typeof slots.register !== 'function') return

          var registration = null
          function contribute() {
            if (registration !== null) return
            try { if (window[CARD_KEY]) return } catch (error) { /* no window */ }
            try {
              registration = []
              // All entry points share the original card and the same owner.
              ;[
                { name: SLOT, id: ENTRY_ID, order: 26 },
                { name: 'plugins.bundle.config', key: 'dsh-boot-nexus' },
              ].forEach(function (options) {
                options.label = function () { return '开机动画' }
                options.inject = function () { return { runtime: React } }
                registration.push(slots.inject(options.name, function () {
                  return slots.register(options, BootNexusEntry)
                }))
              })
              try { window[CARD_KEY] = { dispose: withdraw } } catch (error) { /* no window */ }
            } catch (error) {
              withdraw()
              console.warn('boot-nexus: settings card not registered', error)
            }
          }
          function withdraw() {
            if (registration === null) return
            var dispose = registration
            registration = null
            try {
              if (window[CARD_KEY] && window[CARD_KEY].dispose === withdraw) window[CARD_KEY] = null
            } catch (error) { /* no window */ }
            dispose.reverse().forEach(function (release) {
              try { if (typeof release === 'function') release() } catch (error) {
                console.warn('boot-nexus: settings card not withdrawn', error)
              }
            })
          }
          if (typeof owner.effect === 'function') {
            owner.effect(function () { contribute(); return withdraw }, 'boot-nexus: settings card')
          } else {
            contribute()
          }
        } catch (error) {
          console.warn('boot-nexus: settings card wiring failed', error)
        }
      })
    }

    function register550cSettings(ctx) {
      if (!React || !ctx || typeof ctx.inject !== 'function') return
      ctx.inject(['slots'], function (owner) {
        if (!owner || typeof owner.effect !== 'function') return
        owner.effect(function () {
          var active = true
          var engine = null
          var editor = null
          var script = null
          var deadline = null
          var controller = new AbortController()
          var key = '__DBN_550C_SETTINGS__'
          function clearDeadline() {
            if (deadline !== null) { window.clearTimeout(deadline); deadline = null }
          }
          function cleanup() {
            if (!active) return
            active = false
            controller.abort()
            if (editor && window.__DBN_550C_EDITOR__ === editor) {
              delete window.__DBN_550C_EDITOR__
              editorChanged()
            }
            clearDeadline()
            if (script) {
              script.onload = script.onerror = null
              if (script.parentNode) script.parentNode.removeChild(script)
            }
            if (engine) {
              try { engine.dispose() } catch (error) { console.warn('boot-nexus: 550c settings cleanup failed', error) }
              engine = null
            }
            if (window[key] === cleanup) delete window[key]
          }
          if (typeof window[key] === 'function') window[key]()
          window[key] = cleanup
          function fail(error) {
            if (!active) return
            console.warn('boot-nexus: 550c settings unavailable', error)
            editorError = String((error && error.message) || error)
            cleanup()
            editorChanged()
          }
          var runtimeLoad = null
          function loadStarter() {
            if (typeof window.__DBN_START__ === 'function') return Promise.resolve(window.__DBN_START__)
            if (runtimeLoad) return runtimeLoad
            runtimeLoad = new Promise(function (resolve, reject) {
              var node = document.createElement('script')
              var timer = null
              var settled = false
              function finish(error) {
                if (settled) return
                settled = true
                if (timer !== null) window.clearTimeout(timer)
                controller.signal.removeEventListener('abort', aborted)
                node.onload = node.onerror = null
                if (node.parentNode) node.parentNode.removeChild(node)
                if (error) reject(error)
                else if (typeof window.__DBN_START__ !== 'function') reject(new Error('Nexus preview entry missing'))
                else resolve(window.__DBN_START__)
              }
              function aborted() { finish(new Error('Nexus preview owner disposed')) }
              node.src = ROUTE + '/boot.js'
              node.setAttribute('data-dbn-manual', 'true')
              node.onload = function () { finish() }
              node.onerror = function () { finish(new Error('Nexus preview runtime load failed')) }
              controller.signal.addEventListener('abort', aborted, { once: true })
              timer = window.setTimeout(function () { finish(new Error('Nexus preview runtime timeout')) }, 10000)
              document.head.appendChild(node)
            }).catch(function (error) { runtimeLoad = null; throw error })
            return runtimeLoad
          }
          function preview550c(kind) {
            if (!active) return Promise.resolve(false)
            var api = window.__BOOT_NEXUS__
            if (api && typeof api.preview === 'function') return api.preview({ engine: '550c', preview: kind })
            return window.fetch(ROUTE + '/plan.json', { cache: 'no-store', signal: controller.signal })
              .then(function (response) {
                if (!response.ok) throw new Error('Nexus preview plan HTTP ' + response.status)
                return response.json()
              })
              .then(function (plan) {
                if (!active) return false
                if (!plan || !plan.engine550c || !plan.boot) throw new Error('Nexus preview plan missing 550c engine')
                plan = JSON.parse(JSON.stringify(plan))
                plan.enabled = true
                plan.choice = '550c'
                plan.engine550c.preview = kind
                plan.acts = [{ kind: '550c', engine: plan.engine550c }]
                plan.boot.maxMs = Math.max(Number(plan.boot.maxMs) || 0, 181000)
                return loadStarter().then(function (start) {
                  if (!active) return false
                  var next = start(plan)
                  if (!next || typeof next.clientReady !== 'function') throw new Error('Nexus preview start failed')
                  return next
                })
              })
              .catch(function (error) {
                if (active) console.warn('boot-nexus: 550c preview failed', error)
                return false
              })
          }
          function install(descriptor) {
            if (!active) return
            try {
              if (typeof window.__DBN_550C_FACTORY__ !== 'function') throw new Error('550c factory missing')
              engine = window.__DBN_550C_FACTORY__(React, {
                mode: 'settings', base: descriptor.base, storage: window.localStorage,
                preview: preview550c
              })
              if (!engine.settings) throw new Error('550C editor API missing')
              editor = { settings: engine.settings, preview: preview550c, active: function () { return active } }
              window.__DBN_550C_EDITOR__ = editor
              editorError = ''
              editorChanged()
            } catch (error) { fail(error) }
          }
          window.fetch(ROUTE + '/config', { cache: 'no-store', signal: controller.signal })
            .then(function (response) {
              if (!response.ok) throw new Error('550c config HTTP ' + response.status)
              return response.json()
            })
            .then(function (payload) {
              if (!active) return
              var descriptor = payload && payload.engine550c
              if (!descriptor || typeof descriptor.base !== 'string' || descriptor.base.indexOf(ROUTE + '/550c/') !== 0 || !/^\/[A-Za-z0-9_/-]+$/.test(descriptor.base)) throw new Error('550c descriptor unavailable')
              script = document.createElement('script')
              script.src = descriptor.base + '/engine.js'
              script.onload = function () { clearDeadline(); install(descriptor) }
              script.onerror = function () { fail(new Error('550c settings script load failed')) }
              deadline = window.setTimeout(function () { fail(new Error('550c settings script timeout')) }, 10000)
              document.head.appendChild(script)
            })
            .catch(fail)
          return cleanup
        }, 'boot-nexus: full 550c settings')
      })
    }

    exports.apply = function apply(ctx) {
      announce()
      try { window.setTimeout(function () { probe('after-800ms') }, 800) } catch (error) { /* no timer */ }
      try {
        registerCard(ctx)
        register550cSettings(ctx)
        if (ctx && typeof ctx.effect === 'function') {
          var clientOwner = {}
          window.__DBN_CLIENT_OWNER__ = clientOwner
          ctx.effect(function () {
            return function () {
              if (window.__DBN_CLIENT_OWNER__ !== clientOwner) return
              delete window.__DBN_CLIENT_OWNER__
              var runtime = window.__BOOT_NEXUS__
              if (runtime && typeof runtime.dispose === 'function') runtime.dispose()
            }
          }, 'boot-nexus: client runtime lifecycle')
        }
      } catch (error) {
        console.warn('boot-nexus: client half failed', error)
      }
    }

    exports.name = 'dsh-boot-nexus'

    return module.exports
  },
})
