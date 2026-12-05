/**
 * The single configuration truth for dsh-boot-nexus.
 *
 * One file: `$DSH_HOME/dsh-boot-nexus.json`, `schemaVersion: 2`.
 *
 * The two legacy plugins each owned a config file (and the animation plugin
 * owned a second, declarative settings namespace). Nexus reads those files
 * ONCE at first start, maps only the keys it understands, keeps every unknown
 * key under `legacy.*`, and never writes them back. If migration is ever run
 * again with unchanged sources the digest makes it a no-op.
 *
 * This module is pure except for the two small IO helpers at the bottom; the
 * pure half is what the tests exercise.
 */

import { createHash, randomBytes } from 'node:crypto'
import { basename, dirname, join } from 'node:path'
import { promises as fsp } from 'node:fs'
import { resolveAudioMix } from '../shared/audio-mix.js'

import { CONFIG_VERSION, MODES, TRIGGERS, REDUCED_MOTION, BREAK_STYLES, POINTER_EFFECTS, DEFAULTS, CONFIG_FIELDS, validateConfig } from '../shared/config-schema.js'
export { CONFIG_VERSION, MODES, TRIGGERS, REDUCED_MOTION, BREAK_STYLES, POINTER_EFFECTS, DEFAULTS, CONFIG_FIELDS, validateConfig }

const AUDIO_KEYS = Object.keys(DEFAULTS.audio)
const BOOT_KEYS = ['mode', 'clip', 'choice', 'suiteAct1', 'suiteAct2', 'suiteAct2Ms', 'suiteHoldMs', 'suitePopupMs', 'holdMs', 'fadeMs', 'sound', 'volume', 'trigger',
  'clickToEnter', 'showHint', 'hintAfterMs', 'maxMs', 'reducedMotion']
const SAVER_KEYS = ['enabled', 'idleMs', 'pool', 'breakEffect', 'breakStyle', 'hint',
  'pointerEffect', 'sound', 'volume', 'rotateMs']
const WALLPAPER_KEYS = ['enabled', 'image', 'color', 'opacity']
const TOP_KEYS = ['schemaVersion', 'enabled', 'audio', 'boot', 'saver', 'wallpaper', 'media',
  'advanced', 'extensions', 'legacy']

/** Keys the migration consumes from each legacy source. Everything else is kept. */
const SUITE_CONSUMED = ['enabled', 'sound', 'voice', 'volume', 'holdMs', 'fadeMs', 'mode', 'clip']
const ANIMATION_CONSUMED = [
  'enabled', 'fadeMs', 'enterMode', 'disabledClips', 'sound', 'clickToEnter', 'showHint',
  'screensaverEnabled', 'screensaverIdleMs', 'screensaverBreakEffect',
  'screensaverBreakStyle', 'screensaverHint', 'screensaverPointerEffect',
  'disabledScreensaver', 'screensaverSound', 'screensaverVolume', 'screensaverRotateMs',
]
const WALLPAPER_CONSUMED = ['enabled', 'image', 'color', 'opacity']

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const has = (o, k) => isObject(o) && Object.prototype.hasOwnProperty.call(o, k)

function clampNumber(value, min, max, fallback, warnings, label) {
  if (value === undefined || value === null || value === '') return fallback
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) {
    warnings.push(`${label}: not a number (${String(value)}), using ${fallback}`)
    return fallback
  }
  const clamped = Math.min(max, Math.max(min, n))
  if (clamped !== n) warnings.push(`${label}: ${n} clamped to ${clamped}`)
  return clamped
}

function asBool(value, fallback) {
  if (typeof value === 'boolean') return value
  if (value === 'true' || value === 1 || value === '1') return true
  if (value === 'false' || value === 0 || value === '0') return false
  return fallback
}

function asEnum(value, allowed, fallback, warnings, label) {
  if (typeof value === 'string' && allowed.includes(value)) return value
  if (value !== undefined && value !== null && value !== '') {
    warnings.push(`${label}: ${String(value)} is not one of ${allowed.join(', ')}; using ${fallback}`)
  }
  return fallback
}

function asString(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback
}

function asStringArray(value, warnings, label) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) {
    warnings.push(`${label}: expected an array, ignoring`)
    return []
  }
  return [...new Set(value.filter((v) => typeof v === 'string' && v.length > 0 && v.length <= 200))]
    .slice(0, 500)
}

function extras(source, known) {
  if (!isObject(source)) return {}
  const out = {}
  for (const key of Object.keys(source)) if (!known.includes(key)) out[key] = source[key]
  return out
}

/**
 * Coerce a partial document into a complete, bounded config.
 *
 * Never throws: a file written by a future version, a hand-edited typo or a
 * legacy shape all come out as a usable config plus warnings. Runtime already
 * has to survive a bad config; making the parser throw would turn a bad field
 * into a black screen.
 */
export function normalize(raw) {
  return normalizeDetailed(raw).config
}

/**
 * Same coercion, but keeps the warnings for the caller that is about to write
 * the result or show it in diagnostics. `normalize` is the convenience wrapper
 * used anywhere a plain config is enough.
 */
export function normalizeDetailed(raw) {
  const warnings = []
  const input = isObject(raw) ? raw : {}
  if (raw !== undefined && !isObject(raw)) warnings.push('config is not an object; using defaults')

  const audioIn = isObject(input.audio) ? input.audio : {}
  const bootIn = isObject(input.boot) ? input.boot : {}
  const saverIn = isObject(input.saver) ? input.saver : {}
  const wallpaperIn = isObject(input.wallpaper) ? input.wallpaper : {}
  const mediaIn = isObject(input.media) ? input.media : {}
  const advancedIn = isObject(input.advanced) ? input.advanced : {}

  const audio = {}
  for (const key of AUDIO_KEYS) {
    const field = CONFIG_FIELDS['audio.' + key]
    audio[key] = field.type === 'boolean' ? asBool(audioIn[key], field.default)
      : clampNumber(audioIn[key], field.min, field.max, field.default, warnings, 'audio.' + key)
  }

  const boot = {
    mode: asEnum(bootIn.mode, MODES, DEFAULTS.boot.mode, warnings, 'boot.mode'),
    clip: asString(bootIn.clip, DEFAULTS.boot.clip) || DEFAULTS.boot.clip,
    choice: asEnum(bootIn.choice, ['random', 'random-all', 'clip', 'suite', '550c'], DEFAULTS.boot.choice, warnings, 'boot.choice'),
    suiteAct1: asString(bootIn.suiteAct1, DEFAULTS.boot.suiteAct1) || DEFAULTS.boot.suiteAct1,
    suiteAct2: asString(bootIn.suiteAct2, DEFAULTS.boot.suiteAct2) || DEFAULTS.boot.suiteAct2,
    suiteAct2Ms: clampNumber(bootIn.suiteAct2Ms, 0, 120000, DEFAULTS.boot.suiteAct2Ms, warnings, 'boot.suiteAct2Ms'),
    suiteHoldMs: clampNumber(bootIn.suiteHoldMs, 0, 60000, DEFAULTS.boot.suiteHoldMs, warnings, 'boot.suiteHoldMs'),
    suitePopupMs: clampNumber(bootIn.suitePopupMs, 0, 60000, DEFAULTS.boot.suitePopupMs, warnings, 'boot.suitePopupMs'),
    holdMs: clampNumber(bootIn.holdMs, 0, 120000, DEFAULTS.boot.holdMs, warnings, 'boot.holdMs'),
    fadeMs: clampNumber(bootIn.fadeMs, 200, 5000, DEFAULTS.boot.fadeMs, warnings, 'boot.fadeMs'),
    sound: asBool(bootIn.sound, DEFAULTS.boot.sound),
    volume: clampNumber(bootIn.volume, 0, 1, DEFAULTS.boot.volume, warnings, 'boot.volume'),
    trigger: asEnum(bootIn.trigger, TRIGGERS, DEFAULTS.boot.trigger, warnings, 'boot.trigger'),
    clickToEnter: asBool(bootIn.clickToEnter, DEFAULTS.boot.clickToEnter),
    showHint: asBool(bootIn.showHint, DEFAULTS.boot.showHint),
    hintAfterMs: clampNumber(bootIn.hintAfterMs, 3000, 60000, DEFAULTS.boot.hintAfterMs, warnings, 'boot.hintAfterMs'),
    maxMs: clampNumber(bootIn.maxMs, 5000, 120000, DEFAULTS.boot.maxMs, warnings, 'boot.maxMs'),
    reducedMotion: asEnum(bootIn.reducedMotion, REDUCED_MOTION, DEFAULTS.boot.reducedMotion, warnings, 'boot.reducedMotion'),
  }

  const saver = {
    enabled: asBool(saverIn.enabled, DEFAULTS.saver.enabled),
    idleMs: clampNumber(saverIn.idleMs, 30000, 3600000, DEFAULTS.saver.idleMs, warnings, 'saver.idleMs'),
    pool: asString(saverIn.pool, DEFAULTS.saver.pool) || DEFAULTS.saver.pool,
    breakEffect: asBool(saverIn.breakEffect, DEFAULTS.saver.breakEffect),
    breakStyle: asEnum(saverIn.breakStyle, BREAK_STYLES, DEFAULTS.saver.breakStyle, warnings, 'saver.breakStyle'),
    hint: asBool(saverIn.hint, DEFAULTS.saver.hint),
    pointerEffect: asEnum(saverIn.pointerEffect, POINTER_EFFECTS, DEFAULTS.saver.pointerEffect, warnings, 'saver.pointerEffect'),
    sound: asBool(saverIn.sound, DEFAULTS.saver.sound),
    volume: clampNumber(saverIn.volume, 0, 1, DEFAULTS.saver.volume, warnings, 'saver.volume'),
    rotateMs: clampNumber(saverIn.rotateMs, 0, 600000, DEFAULTS.saver.rotateMs, warnings, 'saver.rotateMs'),
  }

  const wallpaper = {
    enabled: asBool(wallpaperIn.enabled, DEFAULTS.wallpaper.enabled),
    image: asString(wallpaperIn.image, DEFAULTS.wallpaper.image).slice(0, 2048),
    color: asString(wallpaperIn.color, DEFAULTS.wallpaper.color).slice(0, 64),
    opacity: clampNumber(wallpaperIn.opacity, 0, 1, DEFAULTS.wallpaper.opacity, warnings, 'wallpaper.opacity'),
  }

  const media = {
    disabledClips: asStringArray(mediaIn.disabledClips, warnings, 'media.disabledClips'),
    disabledSavers: asStringArray(mediaIn.disabledSavers, warnings, 'media.disabledSavers'),
    avoidRepeat: asBool(mediaIn.avoidRepeat, DEFAULTS.media.avoidRepeat),
  }

  const advanced = {
    diag: asBool(advancedIn.diag, DEFAULTS.advanced.diag),
    trace: asBool(advancedIn.trace, DEFAULTS.advanced.trace),
  }

  const extensions = {
    ...(isObject(input.extensions) ? input.extensions : {}),
    ...extras(input, TOP_KEYS),
    ...(Object.keys(extras(audioIn, AUDIO_KEYS)).length ? { audio: { ...(isObject(input.extensions?.audio) ? input.extensions.audio : {}), ...extras(audioIn, AUDIO_KEYS) } } : {}),
    ...(Object.keys(extras(bootIn, BOOT_KEYS)).length ? { boot: { ...(isObject(input.extensions?.boot) ? input.extensions.boot : {}), ...extras(bootIn, BOOT_KEYS) } } : {}),
    ...(Object.keys(extras(saverIn, SAVER_KEYS)).length ? { saver: { ...(isObject(input.extensions?.saver) ? input.extensions.saver : {}), ...extras(saverIn, SAVER_KEYS) } } : {}),
    ...(Object.keys(extras(wallpaperIn, WALLPAPER_KEYS)).length ? { wallpaper: { ...(isObject(input.extensions?.wallpaper) ? input.extensions.wallpaper : {}), ...extras(wallpaperIn, WALLPAPER_KEYS) } } : {}),
    ...(Object.keys(extras(mediaIn, ['disabledClips', 'disabledSavers', 'avoidRepeat'])).length ? { media: { ...(isObject(input.extensions?.media) ? input.extensions.media : {}), ...extras(mediaIn, ['disabledClips', 'disabledSavers', 'avoidRepeat']) } } : {}),
    ...(Object.keys(extras(advancedIn, ['diag', 'trace'])).length ? { advanced: { ...(isObject(input.extensions?.advanced) ? input.extensions.advanced : {}), ...extras(advancedIn, ['diag', 'trace']) } } : {}),
  }

  const config = {
    schemaVersion: CONFIG_VERSION,
    enabled: asBool(input.enabled, DEFAULTS.enabled),
    audio,
    boot,
    saver,
    wallpaper,
    media,
    advanced,
    extensions,
    ...(isObject(input.legacy) ? { legacy: input.legacy } : {}),
  }
  return { config, warnings }
}

function firstDefined(sources, key) {
  for (const source of sources) if (has(source, key) && source[key] !== undefined) return source[key]
  return undefined
}

function consumedFilter(source, consumed, warnings, label) {
  const kept = {}
  if (!isObject(source)) return kept
  for (const key of Object.keys(source)) {
    if (!consumed.includes(key)) kept[key] = source[key]
  }
  return kept
}

/**
 * Merge the three legacy documents into one config.
 *
 * Ownership is per field, not per file, because the two plugins overlap only
 * partially. Animation owns the settings it declared (fade, sound, hint,
 * screensaver); suite owns the fields it alone had (hold/clip/mode). `enabled`
 * is the one field where either plugin saying "yes" keeps the boot screen:
 * disabling one of two formerly-independent plugins must not silently remove
 * the feature the other one provided.
 */
export function migrateLegacy({ suite, animation, wallpaper, mtimes = {}, now = Date.now() } = {}) {
  const warnings = []
  const a = isObject(animation) ? animation : {}
  const s = isObject(suite) ? suite : {}
  const w = isObject(wallpaper) ? wallpaper : {}

  const enabledVotes = [a.enabled, s.enabled].filter((v) => typeof v === 'boolean')
  const enabled = enabledVotes.length ? enabledVotes.some(Boolean) : DEFAULTS.enabled

  const animationEnter = a.enterMode
  const trigger = animationEnter === 'click' ? 'click' : DEFAULTS.boot.trigger

  const raw = {
    schemaVersion: CONFIG_VERSION,
    enabled,
    boot: {
      mode: asEnum(s.mode, MODES, DEFAULTS.boot.mode, warnings, 'legacy.suite.mode'),
      clip: asString(s.clip, DEFAULTS.boot.clip) || DEFAULTS.boot.clip,
      holdMs: clampNumber(s.holdMs, 0, 120000, DEFAULTS.boot.holdMs, warnings, 'legacy.suite.holdMs'),
      fadeMs: clampNumber(
        firstDefined([a, s], 'fadeMs'), 200, 5000, DEFAULTS.boot.fadeMs, warnings, 'legacy.fadeMs'),
      sound: asBool(firstDefined([a, s], 'sound'), DEFAULTS.boot.sound),
      volume: clampNumber(firstDefined([s, a], 'volume'), 0, 1, DEFAULTS.boot.volume, warnings, 'legacy.volume'),
      trigger,
      clickToEnter: asBool(a.clickToEnter, DEFAULTS.boot.clickToEnter),
      showHint: asBool(a.showHint, DEFAULTS.boot.showHint),
      reducedMotion: DEFAULTS.boot.reducedMotion,
    },
    saver: {
      enabled: asBool(a.screensaverEnabled, DEFAULTS.saver.enabled),
      idleMs: clampNumber(a.screensaverIdleMs, 30000, 3600000, DEFAULTS.saver.idleMs, warnings, 'legacy.screensaverIdleMs'),
      pool: DEFAULTS.saver.pool,
      breakEffect: asBool(a.screensaverBreakEffect, DEFAULTS.saver.breakEffect),
      breakStyle: asEnum(a.screensaverBreakStyle, BREAK_STYLES, DEFAULTS.saver.breakStyle, warnings, 'legacy.screensaverBreakStyle'),
      hint: asBool(a.screensaverHint, DEFAULTS.saver.hint),
      pointerEffect: asEnum(a.screensaverPointerEffect, POINTER_EFFECTS, DEFAULTS.saver.pointerEffect, warnings, 'legacy.screensaverPointerEffect'),
      sound: asBool(a.screensaverSound, DEFAULTS.saver.sound),
      volume: clampNumber(a.screensaverVolume, 0, 1, DEFAULTS.saver.volume, warnings, 'legacy.screensaverVolume'),
      rotateMs: clampNumber(a.screensaverRotateMs, 0, 600000, DEFAULTS.saver.rotateMs, warnings, 'legacy.screensaverRotateMs'),
    },
    wallpaper: {
      enabled: asBool(w.enabled, DEFAULTS.wallpaper.enabled),
      image: asString(w.image, DEFAULTS.wallpaper.image).slice(0, 2048),
      color: asString(w.color, DEFAULTS.wallpaper.color).slice(0, 64),
      opacity: clampNumber(w.opacity, 0, 1, DEFAULTS.wallpaper.opacity, warnings, 'legacy.wallpaper.opacity'),
    },
    media: {
      disabledClips: asStringArray(a.disabledClips, warnings, 'legacy.disabledClips'),
      disabledSavers: asStringArray(a.disabledScreensaver, warnings, 'legacy.disabledScreensaver'),
    },
    advanced: { ...DEFAULTS.advanced },
    legacy: {
      migratedAt: now,
      suite: consumedFilter(s, SUITE_CONSUMED, warnings, 'suite'),
      animation: consumedFilter(a, ANIMATION_CONSUMED, warnings, 'animation'),
      wallpaper: consumedFilter(w, WALLPAPER_CONSUMED, warnings, 'wallpaper'),
      sourceMtimes: { ...mtimes },
    },
  }

  const normalized = normalizeDetailed(raw)
  return { config: normalized.config, warnings: [...warnings, ...normalized.warnings] }
}

/** Stable hash of the config, used to skip no-op writes. */
export function configDigest(config) {
  return createHash('sha256').update(JSON.stringify(config)).digest('hex')
}

/**
 * Digest of the legacy sources, used for migration idempotency.
 *
 * Includes mtime and size, so a file edited in place re-triggers migration even
 * when its path is unchanged. Content is not read here: metadata is enough to
 * detect "the user touched it", and avoids hashing multi-megabyte wallpapers.
 */
export function legacyDigest({ suite, animation, wallpaper } = {}) {
  const describe = (source) => {
    if (!isObject(source)) return null
    return {
      path: typeof source.__path === 'string' ? source.__path : '',
      mtimeMs: typeof source.__mtimeMs === 'number' ? source.__mtimeMs : 0,
      size: typeof source.__size === 'number' ? source.__size : 0,
    }
  }
  return createHash('sha256')
    .update(JSON.stringify([describe(suite), describe(animation), describe(wallpaper)]))
    .digest('hex')
}

/** Build the plain, JSON-safe plan handed to the browser. */
export function toRuntimePlan(config, { version, media = {}, base = '', sessionId = '' } = {}) {
  const c = normalize(config)
  const audioMix = resolveAudioMix(c.audio)
  return {
    version: version || '0.0.0',
    ...(base ? { base } : {}),
    ...(sessionId ? { sessionId } : {}),
    enabled: c.enabled,
    audioMix,
    boot: { ...c.boot, volume: c.boot.volume * audioMix.video },
    saver: { ...c.saver, volume: c.saver.volume * audioMix.video },
    wallpaper: { ...c.wallpaper },
    media: {
      clips: Array.isArray(media.clips) ? media.clips : [],
      savers: Array.isArray(media.savers) ? media.savers : [],
      disabledClips: c.media.disabledClips.slice(),
      disabledSavers: c.media.disabledSavers.slice(),
      avoidRepeat: c.media.avoidRepeat,
    },
    advanced: { diag: c.advanced.diag, trace: c.advanced.trace },
  }
}

/** A missing canonical name is fresh only when no retained generation exists. */
async function retainedConfigGenerations(file, fs) {
  if (typeof fs.readdir !== 'function') throw Object.assign(new Error('config recovery requires a directory scan'), { code: 'CONFIG_FS_UNSUPPORTED' })
  let names
  try { names = await fs.readdir(dirname(file)) }
  catch (error) { if (error.code === 'ENOENT') return []; throw error }
  if (!Array.isArray(names)) throw new TypeError('config recovery directory scan must return names')
  const prefix = basename(file)
  return names.filter(name => typeof name === 'string' && (name.startsWith(prefix + '.tmp-') || name.startsWith(prefix + '.previous-')))
    .sort().map(name => join(dirname(file), name))
}

/** Keep defaults in memory until the original can be read and backed up. */
export async function readConfigFile(file, { fs = fsp, now = Date.now } = {}) {
  let text
  try { text = await fs.readFile(file, 'utf8') } catch (error) {
    if (error?.code === 'ENOENT') {
      const missing = { config: normalize({}), exists: false, raw: null, warnings: [] }
      try {
        const paths = await retainedConfigGenerations(file, fs)
        if (!paths.length) return missing
        return { ...missing, writeBlocked: true, recoveryPending: true, recoveryPaths: paths,
          warnings: ['config is missing with retained generations; explicit recovery is required before migration or saving'] }
      } catch (recoveryError) {
        return { ...missing, writeBlocked: true, recoveryError: recoveryError.code || 'RECOVERY_SCAN_ERROR',
          warnings: ['config is missing and recovery scan failed (' + (recoveryError.message || recoveryError) + '); migration and writes are blocked'] }
      }
    }
    return { config: normalize({}), exists: true, readError: error?.code || 'READ_ERROR', writeBlocked: true,
      warnings: ['config read failed: ' + (error?.message || error) + '; original file has not been changed'] }
  }
  let parsed
  try { parsed = JSON.parse(text) } catch (error) {
    const attemptedBackup = file + '.corrupt-' + now()
    let backupError
    try { await fs.copyFile(file, attemptedBackup) } catch (failure) { backupError = failure }
    return { config: normalize({}), exists: true, raw: text, corrupt: true, backupSucceeded: !backupError,
      ...(backupError ? { writeBlocked: true, backupError: backupError.code || 'BACKUP_ERROR' } : { backup: attemptedBackup }),
      warnings: [backupError ? 'config corrupted; backup failed (' + (backupError.message || backupError) + '); original file has not been changed'
        : 'config corrupted (' + error.message + '); original kept at ' + attemptedBackup] }
  }
  const result = normalizeDetailed(parsed)
  const future = Number(parsed?.schemaVersion) > CONFIG_VERSION
  return { config: result.config, exists: true, raw: text, ...(future ? { futureSchema: true, writeBlocked: true } : {}),
    warnings: future ? result.warnings.concat('config schema is newer than this plugin; writes are blocked to preserve data') : result.warnings }
}

/** Own config recovery, write serialization and exact-byte generation conflicts. */
export async function createConfigRepository({ file, fs = fsp, now = Date.now, migrate = async () => ({ config: normalize({}), warnings: [] }) }) {
  let loaded = await readConfigFile(file, { fs, now })
  let state = loaded.config
  let baselineRaw = loaded.raw
  let warnings = loaded.warnings.slice()
  const clone = (value) => JSON.parse(JSON.stringify(value))
  const failure = (status, code, message, extra = {}) => Object.assign(new Error(message), { status, code, ...extra })
  function adopt(disk) {
    loaded = disk
    warnings = disk.warnings.slice()
    if (!disk.writeBlocked) { state = disk.config; baselineRaw = disk.raw }
  }
  if (!loaded.exists && !loaded.writeBlocked) {
    const migration = await migrate()
    state = normalize(migration.config)
    warnings = migration.warnings || []
    try {
      const saved = await writeConfigFileAtomic(file, state, { fs, now, expectedRaw: null })
      baselineRaw = saved.raw
      loaded = { config: state, exists: true, raw: baselineRaw, warnings }
    } catch (error) {
      if (error.code !== 'CONFIG_CONFLICT') throw error
      adopt(await readConfigFile(file, { fs, now }))
      warnings.push('configuration changed during migration; existing file retained; reload before saving')
    }
  }
  let writeChain = Promise.resolve()
  async function persist(input) {
    const raw = isObject(input) && has(input, 'config') ? input.config : input
    const issues = validateConfig(raw)
    if (issues.length) throw failure(422, 'CONFIG_INVALID', 'configuration validation failed', { issues })
    const disk = await readConfigFile(file, { fs, now })
    if (disk.writeBlocked) {
      const code = disk.recoveryPending || disk.recoveryError ? 'CONFIG_RECOVERY_BLOCKED'
        : disk.readError ? 'CONFIG_READ_BLOCKED' : disk.futureSchema ? 'CONFIG_SCHEMA_BLOCKED' : 'CONFIG_BACKUP_BLOCKED'
      adopt(disk)
      throw failure(423, code, warnings.join('; '))
    }
    const currentDigest = configDigest(state)
    const expected = isObject(input) ? input.expectedDigest : undefined
    const externalChange = disk.raw !== baselineRaw
    if (externalChange || (expected !== undefined && expected !== currentDigest)) {
      if (externalChange) adopt(disk)
      throw failure(409, 'CONFIG_CONFLICT', 'configuration changed; reload before saving', { digest: configDigest(state) })
    }
    const next = normalize(raw)
    if (!disk.corrupt && disk.exists && configDigest(next) === currentDigest) return { ok: true, unchanged: true, config: clone(state), digest: currentDigest }
    let saved
    try { saved = await writeConfigFileAtomic(file, next, { fs, now, expectedRaw: disk.raw }) }
    catch (error) {
      if (error.code === 'CONFIG_CONFLICT') {
        adopt(await readConfigFile(file, { fs, now }))
        error.digest = configDigest(state)
      }
      throw error
    }
    state = next
    baselineRaw = saved.raw
    warnings = []
    loaded = { config: state, exists: true, raw: baselineRaw, warnings }
    return { ok: true, config: clone(state), digest: saved.digest }
  }
  return {
    get config() { return clone(state) }, get digest() { return configDigest(state) }, get warnings() { return warnings.slice() },
    get recovery() { return { blocked: loaded.writeBlocked === true, corrupt: loaded.corrupt === true, backup: loaded.backup || null, readError: loaded.readError || null,
      pending: loaded.recoveryPending === true, paths: (loaded.recoveryPaths || []).slice(), scanError: loaded.recoveryError || null } },
    save(input) { const run = writeChain.catch(() => {}).then(() => persist(input)); writeChain = run.catch(() => {}); return run },
  }
}

/**
 * Stage a generation, capture and verify the expected bytes, then publish with
 * a hard link that never replaces an existing canonical file. Each repository
 * serializes its own calls. Retained draft/previous paths make conflicts and
 * failed recovery explicit. This is not a power-loss durability guarantee or
 * an atomic CAS against an external process holding an old writable handle.
 */
export async function writeConfigFileAtomic(file, config, { fs = fsp, now = Date.now, expectedRaw } = {}) {
  const failure = (status, code, message, extra = {}) => Object.assign(new Error(message), { status, code, ...extra })
  if (typeof fs.link !== 'function') throw failure(500, 'CONFIG_FS_UNSUPPORTED', 'config publication requires no-clobber hard links')
  const normalized = normalize(config)
  const payload = { ...normalized }
  delete payload.warnings
  const text = JSON.stringify(payload, null, 2) + '\n'
  if (expectedRaw === undefined) {
    try { expectedRaw = await fs.readFile(file, 'utf8') }
    catch (error) { if (error.code === 'ENOENT') expectedRaw = null; else throw error }
  }
  if (expectedRaw !== null && typeof expectedRaw !== 'string') throw new TypeError('expectedRaw must be exact UTF-8 bytes or null')
  if (expectedRaw === null) {
    const paths = await retainedConfigGenerations(file, fs)
    if (paths.length) throw failure(423, 'CONFIG_RECOVERY_BLOCKED', 'retained config generations require explicit recovery before publication', { recoveryPaths: paths })
  }
  const suffix = process.pid + '-' + now() + '-' + randomBytes(16).toString('hex')
  const tmp = file + '.tmp-' + suffix, previous = file + '.previous-' + suffix
  let staged = false, captured = false, published = false
  await fs.mkdir(dirname(file), { recursive: true })
  try {
    await fs.writeFile(tmp, text, { encoding: 'utf8', flag: 'wx', mode: 0o600 })
    staged = true
    if (expectedRaw !== null) {
      try { await fs.rename(file, previous) }
      catch (error) {
        if (error.code === 'ENOENT') throw failure(409, 'CONFIG_CONFLICT', 'configuration disappeared before capture', { cause: error })
        throw error
      }
      captured = true
      if (await fs.readFile(previous, 'utf8') !== expectedRaw) throw failure(409, 'CONFIG_CONFLICT', 'captured configuration changed; reload before saving')
    }
    try { await fs.link(tmp, file) }
    catch (error) {
      if (error.code === 'EEXIST') throw failure(409, 'CONFIG_CONFLICT', 'another configuration owns the file; reload before saving', { cause: error })
      throw error
    }
    published = true
  } catch (cause) {
    let error = cause
    if (captured && !published) {
      try { await fs.link(previous, file) }
      catch (recoveryError) {
        if (recoveryError.code !== 'EEXIST') error = failure(500, 'CONFIG_RESTORE_FAILED', 'configuration recovery requires retained files', { cause, recoveryError })
      }
    }
    if (staged && (captured || error.code === 'CONFIG_CONFLICT')) {
      error.draftPath = tmp
      if (captured) error.previousPath = previous
    } else if (staged) {
      try { await fs.rm(tmp, { force: true }) } catch { /* only a fully staged file is owned */ }
    }
    throw error
  }
  try { await fs.rm(tmp, { force: true }) } catch { /* committed file owns the bytes */ }
  if (captured) try { await fs.rm(previous, { force: true }) } catch { /* harmless retained generation */ }
  return { file, bytes: Buffer.byteLength(text), digest: configDigest(payload), raw: text }
}
