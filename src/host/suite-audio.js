/** Playback-only adaptation of the pinned Suite source. Native envelopes,
 * crossfades, buses, source volumes and all on-disk upstream files stay intact.
 * Exact anchors fail closed if a future runtime changes an audited audio sink.
 */
export function rewriteSuiteAudio(source) {
  if (typeof source !== 'string') throw new TypeError('suite audio source mismatch')
  let out = source
  function patch(from, to, count = 1) {
    const parts = out.split(from)
    if (parts.length - 1 !== count) throw new Error('suite audio source mismatch: expected ' + count + ' occurrence(s) of ' + from.slice(0, 70))
    out = parts.join(to)
  }
  patch('  var audio = (function () {', 
    "  function dbnSuiteGain(kind) {\n" +
    "    var mix = window.__DBN_SUITE_AUDIO_MIX__\n" +
    "    var value = mix && Object.prototype.hasOwnProperty.call(mix, kind) ? mix[kind] : undefined\n" +
    "    return typeof value === 'number' && isFinite(value) ? Math.min(1, Math.max(0, value)) : 1\n" +
    "  }\n\n  var audio = (function () {")
  patch('function vol(gain) { return Math.max(0.0002, (gain == null ? 0.05 : gain) * clamp01(C.soundVolume, 0, 1) * 2) }',
    "function vol(gain) { return Math.max(0.0002, (gain == null ? 0.05 : gain) * clamp01(C.soundVolume, 0, 1) * 2) * dbnSuiteGain('effects') }")
  patch('function tone(freq, dur, type, gain, delay, glideTo) {', "function tone(freq, dur, type, gain, delay, glideTo) {\n      if (dbnSuiteGain('effects') === 0) return")
  patch('function noise(dur, gain) {', "function noise(dur, gain) {\n      if (dbnSuiteGain('effects') === 0) return")
  patch('g.gain.setValueAtTime(0.0001, t0)', "g.gain.setValueAtTime(Math.max(Number.MIN_VALUE, 0.0001 * dbnSuiteGain('effects')), t0)")
  patch('g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)', "g.gain.exponentialRampToValueAtTime(Math.max(Number.MIN_VALUE, 0.0001 * dbnSuiteGain('effects')), t0 + dur)")
  patch('g.gain.value = Math.min(1, (gain == null ? 0.85 : gain) * clamp01(C.voiceVolume, 0, 1) * 1.6)',
    "g.gain.value = Math.min(1, (gain == null ? 0.85 : gain) * clamp01(C.voiceVolume, 0, 1) * 1.6) * dbnSuiteGain('voice')")
  patch('g.gain.value = Math.min(1, (gain == null ? 0.55 : gain) * clamp01(C.soundVolume, 0, 1) * 2)',
    "g.gain.value = Math.min(1, (gain == null ? 0.55 : gain) * clamp01(C.soundVolume, 0, 1) * 2) * dbnSuiteGain('effects')")
  patch('var bedTarget = Math.min(1, 0.85 * clamp01(C.voiceVolume, 0, 1) * 1.6)',
    "var bedTarget = Math.min(1, 0.85 * clamp01(C.voiceVolume, 0, 1) * 1.6) * dbnSuiteGain('effects')")
  patch('u.volume = clamp01(C.voiceVolume, 0, 1)', "u.volume = clamp01(C.voiceVolume, 0, 1) * dbnSuiteGain('voice')", 2)
  patch('baseVol = clamp(num(C.bgmVolume, 0.5), 0, 1)', "baseVol = clamp(num(C.bgmVolume, 0.5), 0, 1) * dbnSuiteGain('music')")
  patch('vnode.defaultMuted = !vSoundOn', "vnode.defaultMuted = !vSoundOn\n        vnode.volume = dbnSuiteGain('video')")
  patch('vol *= busVol', "vol *= busVol * dbnSuiteGain(busKey === 'voice' ? 'voice' : busKey === 'music' ? 'music' : 'effects')")
  patch("          function setVol(v2) { try { if (fxChain && fxChain.gain) fxChain.gain.gain.value = v2; else a.volume = v2 } catch (eS2) {} }\n          var p = a.play()", "          function setVol(v2) { try { if (fxChain && fxChain.gain) fxChain.gain.gain.value = v2; else a.volume = v2 } catch (eS2) {} }\n          a.volume = fxChain ? 1 : (fin ? 0 : vol)\n          if (fin) setVol(0)\n          var p = a.play()")
  return out
}
