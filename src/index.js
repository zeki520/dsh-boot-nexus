/**
 * dsh-boot-nexus — Host half.
 *
 * One plugin, one index row set, one full-screen layer, one config truth.
 *
 * The Host half does not draw anything. It resolves the plan, serves the media
 * allowlist, mounts the runtime and contributes the one script row. The browser
 * half (lib/runtime.js) owns every pixel and every timer after that.
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { promises as fsp } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import z from '@deepseek-ai/schemastery'

import {
  PLUGIN_NAME,
  PLUGIN_VERSION,
  ROUTE_BASE,
  INJECT,
} from './shared/constants.js'
import {
  normalize,
  migrateLegacy,
  createConfigRepository,
  validateConfig,
  configDigest,
  toRuntimePlan,
} from './host/config.js'
import { CONFIG_SCHEMA, DEFAULTS } from './shared/config-schema.js'
import { resolveAudioMix } from './shared/audio-mix.js'
import { CRITICAL_CSS } from './host/css.js'
import { buildRows, contribute } from './host/rows.js'
import { mediaIds, createAssetRepository, ensureMediaDirectory } from './host/assets.js'
import { seedBundledMedia } from './host/seed.js'
import { buildBootActs, buildSuitePlan, effectiveSuiteConfig, findSuitePackage, listSuiteTemplates, rewriteSplash } from './host/suite.js'
import { createSuiteRoutes } from './host/suite-routes.js'
import { create550cRoutes, build550cPlan } from './host/550c-routes.js'
import { resolveBootChoice } from './host/choices.js'
import { createRoutes, createTrustFence, mountRoutes } from './host/routes.js'

const packageRoot = fileURLToPath(new URL('.', import.meta.url))
const runtimePath = join(packageRoot, '..', 'lib', 'runtime.js')

const VOLATILE_REF = Symbol.for('cosmokit.volatile.write')
const isLive = (value) => typeof value === 'object' && value !== null && VOLATILE_REF in value

function readField(config, key) {
  const value = config?.[key]
  return isLive(value) && typeof value.get === 'function' ? value.get() : value
}

function materialize(value) {
  if (isLive(value)) {
    return typeof value.get === 'function' ? materialize(value.get()) : undefined
  }
  if (Array.isArray(value)) return value.map(materialize)
  if (value && typeof value === 'object') {
    const out = {}
    for (const key of Object.keys(value)) out[key] = materialize(value[key])
    return out
  }
  return value
}

/**
 * Only two host-side paths are configurable. Everything the user sees lives in
 * `$DSH_HOME/dsh-boot-nexus.json`; putting behaviour fields here as well would
 * recreate the two-truths bug this plugin exists to remove.
 */
export const Config = z.object({
  configFile: z.string().default(''),
  mediaDir: z.string().default(''),
})

async function readJsonFile(file, log) {
  try {
    const st = await fsp.stat(file)
    if (!st.isFile()) return null
    const text = await fsp.readFile(file, 'utf8')
    return { value: JSON.parse(text), mtimeMs: st.mtimeMs, size: st.size }
  } catch (error) {
    if (error && error.code !== 'ENOENT') log(`legacy read failed ${file}: ${error.message}`)
    return null
  }
}

async function readFirstJson(files, log) {
  for (const file of files) {
    const hit = await readJsonFile(file, log)
    if (hit) return hit
  }
  return null
}

function publicEntry(entry) {
  return { id: entry.id, name: entry.name, mime: entry.mime, kind: entry.kind, size: entry.size }
}

export async function apply(ctx, config) {
  /* Reapply owns a new playback session and revokes every previous route token. */
  const installSessionId = randomUUID()
  const mediaToken = randomUUID()
  const suiteToken = randomBytes(32).toString('hex')
  const suiteNonce = randomBytes(16).toString('hex')
  const engine550cToken = randomBytes(32).toString('hex')
  const engine550cNonce = randomBytes(16).toString('hex')
  const options = materialize(config) || {}
  const home = process.env.DSH_HOME || join(homedir(), '.dsh')
  const suiteBase = `${ROUTE_BASE}/suite/${suiteToken}`
  const engine550cRoot = join(packageRoot, '..', 'assets', '550c-upstream')
  const engine550cBase = `${ROUTE_BASE}/550c/${engine550cToken}`
  const engine550c = build550cPlan({ base: engine550cBase, nonce: engine550cNonce })
  const upstream550cVersion = JSON.parse(readFileSync(join(engine550cRoot, 'package.json'), 'utf8')).version
  const upstream550cCommit = 'df7d202f62088897f476961ef87f408fb525b1ac'
  const suitePkg = findSuitePackage()
  let splashSource = ''
  let splashCss = ''
  if (suitePkg.ok) {
    try {
      splashSource = rewriteSplash(readFileSync(join(suitePkg.root, 'lib', 'splash.js'), 'utf8'), suiteBase)
      splashCss = readFileSync(join(suitePkg.root, 'lib', 'splash.css'), 'utf8')
    } catch (error) {
      diag(`suite: disabled (${error && error.message ? error.message : error})`)
    }
  } else {
    diag(`suite: disabled (${suitePkg.reason})`)
  }
  const configFile = readField(options, 'configFile') || join(home, 'dsh-boot-nexus.json')
  const mediaRoot = readField(options, 'mediaDir') || join(home, 'boot-nexus', 'media')
  const clipsDir = join(mediaRoot, 'clips')
  const saversDir = join(mediaRoot, 'savers')
  const musicDir = join(home, 'startup-music')
  const diagFile = join(home, 'dsh-boot-nexus-diag.log')
  let runtime
  try {
    runtime = readFileSync(runtimePath, 'utf8')
  } catch (error) {
    throw new Error(`dsh-boot-nexus: cannot read ${runtimePath}; run "npm run build" before installing (${error.message})`)
  }
  let iconPng = null
  try {
    iconPng = readFileSync(join(packageRoot, '..', 'assets', 'icon', 'icon-64.png'))
  } catch {
    /* the card falls back to the slot's default artwork */
  }

  let diagStarted = false
  function diag(line) {
    try {
      if (!diagStarted) {
        writeFileSync(diagFile, '')
        diagStarted = true
      }
      appendFileSync(diagFile, `${new Date().toISOString()} ${line}\n`)
    } catch {
      /* diagnostics are best effort by design */
    }
  }

  diag(`apply ${PLUGIN_NAME}@${PLUGIN_VERSION} home=${home}`)
  if (!runtime.includes('function dbnBootMain')) {
    throw new Error('dsh-boot-nexus: lib/runtime.js is missing the runtime; run `npm run build`')
  }

  await ensureMediaDirectory(clipsDir, { create: true })
  await ensureMediaDirectory(saversDir, { create: true })
  let musicAvailable = false
  let musicWarning = ''
  try {
    await fsp.mkdir(musicDir, { recursive: true })
    musicAvailable = true
  } catch (error) {
    musicWarning = `550C 音乐目录准备失败：${musicDir} (${error && error.message ? error.message : error})`
    diag(musicWarning)
  }
  /**
   * A fresh install has no media anywhere on disk, and an empty pool means no
   * intro and no screensaver at all. The package ships a small default set
   * under assets/media; copy it in once so the first launch already animates.
   */
  await seedBundledMedia({
    bundleDir: join(packageRoot, '..', 'assets', 'media'),
    mediaRoot,
    log: (line) => diag(line),
  })

  const repository = await createConfigRepository({
    file: configFile,
    migrate: async () => {
    const suite = await readJsonFile(join(home, 'dsh-startup.json'), diag)
    const wallpaper = await readJsonFile(join(home, 'chat-wallpaper.json'), diag)
    const animation = await readFirstJson([
      join(home, 'dsh-boot-animation.json'),
      join(home, 'boot-animation.json'),
      join(home, 'settings', 'boot-animation.json'),
      join(home, 'boot-nexus', 'legacy-animation.json'),
    ], diag)
    const migrated = migrateLegacy({
      suite: suite?.value,
      animation: animation?.value,
      wallpaper: wallpaper?.value,
      mtimes: {
        suite: suite?.mtimeMs,
        animation: animation?.mtimeMs,
        wallpaper: wallpaper?.mtimeMs,
      },
    })
      return migrated
    },
  })
  for (const warning of repository.warnings) diag('config warning: ' + warning)

  const assetRepository = await createAssetRepository({
    root: mediaRoot,
    urlFor: (id) => ROUTE_BASE + '/media/' + encodeURIComponent(id) + '?t=' + encodeURIComponent(mediaToken),
  })
  const mediaPlan = assetRepository.plan
  diag(`media: ${mediaPlan.clips.length} clips, ${mediaPlan.savers.length} savers`)

  function buildCurrentSuite(input = repository.config) {
    if (!suitePkg.ok || !splashSource) return { ok: false, reason: suitePkg.reason || 'suite-runtime-missing' }
    const current = normalize(input)
    return buildSuitePlan({
      home,
      suiteRoot: suitePkg.root,
      routeBase: ROUTE_BASE,
      token: suiteToken,
      nonce: suiteNonce,
      act1: current.boot.suiteAct1,
      act2: current.boot.suiteAct2,
      act2Ms: current.boot.suiteAct2Ms,
      stepHoldMs: current.boot.suiteHoldMs,
      popupMs: current.boot.suitePopupMs,
      config: current,
    })
  }

  const ephemeralSuites = new Map()
  function prunePreviews() {
    for (const [base, item] of ephemeralSuites) if (item.expires <= Date.now()) ephemeralSuites.delete(base)
    while (ephemeralSuites.size >= 8) ephemeralSuites.delete(ephemeralSuites.keys().next().value)
  }
  ctx.effect(() => () => ephemeralSuites.clear())

  function getPlan(input = repository.config, { ephemeral = false } = {}) {
    const current = normalize(input)
    const plan = toRuntimePlan(current, {
      version: PLUGIN_VERSION,
      media: mediaPlan,
      sessionId: installSessionId,
    })
    if (ephemeral) plan.ephemeral = true
    plan.base = ROUTE_BASE
    plan.mediaToken = mediaToken
    plan.media.clips = mediaPlan.clips.map(publicEntry)
    plan.media.savers = mediaPlan.savers.map(publicEntry)
    plan.media.ids = mediaIds(mediaPlan)

    let choice = resolveBootChoice(current.boot.choice)
    const playback550c = { ...engine550c, audioMix: plan.audioMix || resolveAudioMix(current.audio) }
    plan.engine550c = playback550c
    let suite = null
    let choiceFallback = null
    if (choice === 'suite') {
      const built = buildCurrentSuite(current)
      if (built.ok && ephemeral) {
        prunePreviews()
        built.base = suiteBase + '/preview/' + randomBytes(16).toString('hex')
        ephemeralSuites.set(built.base, { plan: built, expires: Date.now() + 300000 })
      }
      if (built.ok) {
        suite = {
          base: built.base,
          url: built.base + '/frame',
          nonce: built.nonce,
          act1Id: built.act1Id,
          act2Id: built.act2Id,
          trimMs: built.trimMs,
          durationMs: built.durationMs,
        }
      } else {
        choice = 'clip'
        choiceFallback = built.reason || 'suite-unavailable'
        if (!ephemeral) diag(`suite: fallback to clip (${choiceFallback})`)
      }
    }
    plan.choice = choice
    plan.choiceFallback = choiceFallback
    /* A suite choice owns its own two acts. It must never hand over to the
       animation pool: that produced a third, unrelated video after suite's
       act2. If the frame fails, fail open to the desktop instead. */
    plan.acts = buildBootActs(choice, suite, playback550c)
    if (choice === 'suite') plan.boot.maxMs = Math.max(plan.boot.maxMs, 180000)
    if (choice === '550c') plan.boot.maxMs = Math.max(plan.boot.maxMs, engine550c.timeoutMs + 1000)
    return plan
  }

  function getConfigPayload() {
    const current = repository.config
    let suiteConfig = {}
    try {
      suiteConfig = effectiveSuiteConfig({ home, config: current })
    } catch {
      /* an unavailable suite must not make the settings card unreadable */
    }
    return {
      config: current,
      warnings: musicWarning ? repository.warnings.concat(musicWarning) : repository.warnings,
      recovery: repository.recovery,
      schema: CONFIG_SCHEMA,
      defaults: DEFAULTS,
      capabilities: { draftPreview: true, configImportExport: true, configDigest: true, mediaImport: true },
      media: mediaIds(mediaPlan),
      suiteTemplates: listSuiteTemplates({ home, suiteRoot: suitePkg.ok ? suitePkg.root : null }),
      suiteConfig,
      engine550c: { ...engine550c, upstreamVersion: upstream550cVersion, upstreamCommit: upstream550cCommit },
      paths: {
        home,
        media: mediaRoot,
        clips: join(mediaRoot, 'clips'),
        savers: join(mediaRoot, 'savers'),
        ...(musicAvailable ? { music: musicDir } : {}),
        config: configFile,
        suite: suitePkg.ok ? suitePkg.root : '',
      },
      digest: configDigest(current),
      version: PLUGIN_VERSION,
    }
  }

  async function saveConfig(input) {
    const result = await repository.save(input)
    return { ...result, media: mediaIds(mediaPlan) }
  }

  function getPreview(body) {
    const raw = body && typeof body === 'object' && Object.prototype.hasOwnProperty.call(body, 'config') ? body.config : body
    const issues = validateConfig(raw)
    if (body?.engine !== undefined && !['clip', 'suite', '550c', 'random', 'random-all'].includes(body.engine)) issues.push({ path: 'engine', message: 'unknown preview engine' })
    if (body?.engineSettings !== undefined) issues.push({ path: 'engineSettings', message: 'browser identity settings stay in browser memory' })
    if (issues.length) throw Object.assign(new Error('preview validation failed'), { status: 422, code: 'CONFIG_INVALID', issues })
    const draft = normalize(raw)
    if (body?.engine) draft.boot.choice = body.engine
    return getPlan(draft, { ephemeral: true })
  }

  const trust = createTrustFence(ctx.connection, { enabled: true })
  const routes = createRoutes({
    getPlan,
    mediaPlan,
    runtime,
    version: PLUGIN_VERSION,
    trust,
    mediaToken,
    iconPng,
    getConfig: getConfigPayload,
    assetRepository,
    saveConfig,
    getPreview,
    appendDiag: (payload) => diag(`client ${JSON.stringify(payload)}`),
  })
  const suiteRoutes = suitePkg.ok && splashSource
    ? createSuiteRoutes({
        base: suiteBase,
        getPlan: (req) => {
          let pathname
          try { pathname = new URL(req?.url || '', 'http://localhost').pathname } catch { return null }
          if (pathname.startsWith(suiteBase + '/preview/')) {
            const key = pathname.split('/').slice(0, suiteBase.split('/').length + 2).join('/')
            const item = ephemeralSuites.get(key)
            if (!item || item.expires <= Date.now()) { ephemeralSuites.delete(key); return null }
            return item.plan
          }
          return buildCurrentSuite()
        },
        suiteRoot: suitePkg.root,
        splashSource,
        splashCss,
        home,
      })
    : []
  const engine550cRoutes = create550cRoutes({
    base: engine550cBase, nonce: engine550cNonce, trust, root: engine550cRoot,
    enginePath: join(packageRoot, '..', 'lib', '550c-engine.js'),
    version: PLUGIN_VERSION, upstreamVersion: upstream550cVersion, upstreamCommit: upstream550cCommit,
    getAudioMix: () => resolveAudioMix(repository.config.audio),
  })
  const allRoutes = routes.concat(suiteRoutes, engine550cRoutes)

  function onIndexInject(table) {
    if (!repository.config.enabled) return { added: 0, skipped: 'disabled' }
    try {
      const rows = buildRows({ plan: getPlan(), runtime, css: CRITICAL_CSS, version: PLUGIN_VERSION })
      const result = contribute(table, rows)
      diag(`inject: ${JSON.stringify(result)}`)
      return result
    } catch (error) {
      diag(`inject failed: ${error && error.stack ? error.stack : error}`)
      return { added: 0, skipped: 'error' }
    }
  }

  ctx.effect(() => {
    const off = ctx.on('webserver/index-inject', onIndexInject)
    return () => off()
  })

  ctx.effect(() => {
    const dispose = mountRoutes(ctx.webServer, allRoutes)
    diag(`routes: mounted ${allRoutes.length} under ${ROUTE_BASE}`)
    return () => {
      dispose()
      diag('routes: removed')
    }
  })

  diag('apply: ready')
}

export const name = PLUGIN_NAME
export const inject = INJECT

export default { name, inject, apply, Config }
