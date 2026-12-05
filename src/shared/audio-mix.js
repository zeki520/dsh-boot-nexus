/** Playback-only multipliers. Defaults preserve every original engine's volume.
 * The schema rejects invalid saves; this defensive seam also tolerates old reads.
 * It never mutates native volumes, localStorage preferences, ramps or ownership.
 */
export function resolveAudioMix(input) {
  const audio = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
  const own = (key) => Object.prototype.hasOwnProperty.call(audio, key)
  const ratio = (key) => own(key) && typeof audio[key] === 'number' && Number.isFinite(audio[key])
    ? Math.min(1, Math.max(0, audio[key])) : 1
  const master = own('muted') && audio.muted === true ? 0 : ratio('masterVolume')
  return {
    video: master * ratio('videoVolume'), suite: master * ratio('suiteVolume'),
    music: master * ratio('musicVolume'), voice: master * ratio('voiceVolume'),
    effects: master * ratio('effectsVolume'),
  }
}
