/** Shared Nexus config registry. Reading legacy values remains tolerant; writes are validated. */
export const CONFIG_VERSION = 2
export const MODES = Object.freeze(['session', 'daily', 'always'])
export const TRIGGERS = Object.freeze(['auto', 'click'])
export const REDUCED_MOTION = Object.freeze(['auto', 'on', 'off'])
export const BREAK_STYLES = Object.freeze(['random', 'particles', 'fall', 'glitch'])
export const POINTER_EFFECTS = Object.freeze(['none', 'random', 'ripples', 'attract', 'lens'])

const field = (type, defaultValue, section, options = {}) => Object.freeze({ type, default: defaultValue,
  section, storage: 'dsh-boot-nexus.json', activation: 'reload-or-preview', ...options })
const number = (value, min, max, section, unit = 'ms', options = {}) => field('number', value, section, { min, max, unit, ...options })
const text = (value, section, maxLength = 200, options = {}) => field('string', value, section, { maxLength, ...options })
const boolean = (value, section, options = {}) => field('boolean', value, section, options)
const enumeration = (value, values, section) => field('string', value, section, { enum: values })
export const CONFIG_FIELDS = Object.freeze({
  schemaVersion: field('number', CONFIG_VERSION, 'advanced', { integer: true, min: 1, max: CONFIG_VERSION, activation: 'migration' }),
  enabled: boolean(true, 'overview'),
  'audio.masterVolume': number(1, 0, 1, 'audio', 'ratio'),
  'audio.muted': boolean(false, 'audio'),
  'audio.videoVolume': number(1, 0, 1, 'audio', 'ratio'),
  'audio.suiteVolume': number(1, 0, 1, 'audio', 'ratio'),
  'audio.musicVolume': number(1, 0, 1, 'audio', 'ratio'),
  'audio.voiceVolume': number(1, 0, 1, 'audio', 'ratio'),
  'audio.effectsVolume': number(1, 0, 1, 'audio', 'ratio'),
  'boot.mode': enumeration('session', MODES, 'playback'),
  'boot.clip': text('auto', 'playback'),
  'boot.choice': enumeration('random', ['random', 'random-all', 'clip', 'suite', '550c'], 'playback'),
  'boot.suiteAct1': text('auto', 'playback'),
  'boot.suiteAct2': text('auto', 'playback'),
  'boot.suiteAct2Ms': number(0, 0, 120000, 'playback'),
  'boot.suiteHoldMs': number(0, 0, 60000, 'playback'),
  'boot.suitePopupMs': number(0, 0, 60000, 'playback'),
  'boot.holdMs': number(0, 0, 120000, 'playback'),
  'boot.fadeMs': number(900, 200, 5000, 'visual'),
  'boot.sound': boolean(false, 'audio'),
  'boot.volume': number(0.6, 0, 1, 'audio', 'ratio', { dependsOn: ['boot.sound'] }),
  'boot.trigger': enumeration('auto', TRIGGERS, 'playback'),
  'boot.clickToEnter': boolean(true, 'playback'),
  'boot.showHint': boolean(true, 'visual'),
  'boot.hintAfterMs': number(12000, 3000, 60000, 'visual', 'ms', { dependsOn: ['boot.showHint'] }),
  'boot.maxMs': number(30000, 5000, 120000, 'advanced'),
  'boot.reducedMotion': enumeration('auto', REDUCED_MOTION, 'visual'),
  'saver.enabled': boolean(false, 'saver'),
  'saver.idleMs': number(180000, 30000, 3600000, 'saver', 'ms', { dependsOn: ['saver.enabled'] }),
  'saver.pool': text('auto', 'saver'),
  'saver.breakEffect': boolean(true, 'saver'),
  'saver.breakStyle': enumeration('random', BREAK_STYLES, 'saver'),
  'saver.hint': boolean(true, 'saver'),
  'saver.pointerEffect': enumeration('random', POINTER_EFFECTS, 'saver'),
  'saver.sound': boolean(false, 'audio'),
  'saver.volume': number(0.5, 0, 1, 'audio', 'ratio', { dependsOn: ['saver.sound'] }),
  'saver.rotateMs': number(0, 0, 600000, 'saver'),
  'wallpaper.enabled': boolean(false, 'saver'),
  'wallpaper.image': text('', 'saver', 2048),
  'wallpaper.color': text('', 'saver', 64, { format: 'color' }),
  'wallpaper.opacity': number(1, 0, 1, 'saver', 'ratio'),
  'media.disabledClips': field('array', Object.freeze([]), 'assets', { itemType: 'string', maxItems: 500, maxLength: 200 }),
  'media.disabledSavers': field('array', Object.freeze([]), 'assets', { itemType: 'string', maxItems: 500, maxLength: 200 }),
  'media.avoidRepeat': boolean(false, 'assets'),
  'advanced.diag': boolean(false, 'advanced'),
  'advanced.trace': boolean(false, 'advanced'),
  extensions: field('object', Object.freeze({}), 'advanced', { activation: 'extension-defined' }),
})
const defaults = {}
for (const [path, descriptor] of Object.entries(CONFIG_FIELDS)) {
  const [group, key] = path.split('.')
  if (key) (defaults[group] ||= {})[key] = descriptor.default
  else defaults[group] = descriptor.default
}
for (const value of Object.values(defaults)) if (value && typeof value === 'object') Object.freeze(value)
export const DEFAULTS = Object.freeze(defaults)
export const CONFIG_SCHEMA = Object.freeze({ version: CONFIG_VERSION, format: 'nexus-studio-config/v1', fields: CONFIG_FIELDS })

export function validateConfig(raw) {
  const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
  if (!object(raw)) return [{ path: '', code: 'type', message: 'config must be an object' }]
  const issues = []
  for (const group of ['boot', 'saver', 'wallpaper', 'audio', 'media', 'advanced', 'extensions', 'legacy']) {
    if (raw[group] !== undefined && !object(raw[group])) issues.push({ path: group, code: 'type', message: group + ' must be an object' })
  }
  for (const [path, d] of Object.entries(CONFIG_FIELDS)) {
    const [group, key] = path.split('.')
    const value = key ? raw[group]?.[key] : raw[group]
    if (value === undefined) continue
    let error = ''
    if (d.type === 'array') {
      if (!Array.isArray(value) || value.length > d.maxItems || value.some((v) => typeof v !== d.itemType || v.length === 0 || v.length > d.maxLength)) error = 'expected a bounded array of media IDs'
    } else if (d.type === 'object') { if (!object(value)) error = 'expected an object' }
    else if (typeof value !== d.type) error = 'expected ' + d.type
    else if (d.type === 'number' && (!Number.isFinite(value) || value < d.min || value > d.max || (d.integer && !Number.isInteger(value)))) error = 'expected ' + d.min + '–' + d.max + (d.unit ? ' ' + d.unit : '')
    else if (d.enum && !d.enum.includes(value)) error = 'expected one of ' + d.enum.join(', ')
    else if (d.maxLength && value.length > d.maxLength) error = 'text exceeds ' + d.maxLength + ' characters'
    if (error) issues.push({ path, code: 'validation', message: path + ': ' + error })
  }
  return issues
}
