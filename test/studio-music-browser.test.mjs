import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { startUnifiedCardFixture } from '../scripts/verify-unified-card.mjs'
import { create550cFactory, PARTS } from '../scripts/build-550c.mjs'

const require = createRequire(new URL('./helpers/unified-card/package.json', import.meta.url))
const { chromium } = require('playwright')
const sources = Object.fromEntries(PARTS.map(path => [path, readFileSync(new URL('../assets/550c-upstream/' + path, import.meta.url), 'utf8')]))
const factory = create550cFactory({ sources, adapter: readFileSync(new URL('../src/client/550c-adapter.js', import.meta.url), 'utf8') }).code
function wav() {
  const data = Buffer.alloc(16044)
  data.write('RIFF', 0); data.writeUInt32LE(data.length - 8, 4); data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22)
  data.writeUInt32LE(8000, 24); data.writeUInt32LE(16000, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34)
  data.write('data', 36); data.writeUInt32LE(data.length - 44, 40)
  for (let sample = 0; sample < 8000; sample++) data.writeInt16LE(Math.round(Math.sin(sample * Math.PI * 2 * 220 / 8000) * 4000), 44 + sample * 2)
  return data
}
const storageSnapshot = page => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)])))

test('music UI passes cancellation through real WAV decoding, total deadline, owned quota publication and all cleanup boundaries', { timeout: 60000 }, async () => {
  const fixture = await startUnifiedCardFixture(), browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } })
  const errors = []
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    // Generate the latest owned adapter in memory; no lib output or shared build is modified.
    await context.route('**/engine.js*', route => route.fulfill({ contentType: 'application/javascript', body: factory }))
    await context.route('**/dsh-boot-nexus/assets', route => route.fulfill({ json: { ok: true, clips: [], savers: [], limits: { fileBytes: 536870912, poolFiles: 500, totalBytes: 4294967296 }, warnings: [], totals: { files: 0, bytes: 0 } } }))
    const page = await context.newPage(); page.on('pageerror', failure => errors.push(failure.message))
    await page.addInitScript(() => {
      const Original = window.FileReader
      window.FileReader = class extends Original {
        get readyState() { return this.stalled ? (this.aborted ? 2 : 1) : super.readyState }
        readAsArrayBuffer(file) {
          if (file.name === 'hang-read.wav') {
            this.stalled = true; this.file = file; window.__MUSIC_READER__ = this; window.__MUSIC_LATE_READ__ = this.onload
            return
          }
          super.readAsArrayBuffer(file)
        }
        release() { this.stalled = false; super.readAsArrayBuffer(this.file) }
        abort() { if (this.stalled) { this.aborted = true; window.__MUSIC_ABORTS__ = (window.__MUSIC_ABORTS__ || 0) + 1; return }; super.abort() }
      }
      window.__MUSIC_AUDIO_NODES__ = []
      const create = document.createElement.bind(document)
      const descriptor = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')
      document.createElement = function (tag, options) {
        const node = create(tag, options)
        if (tag === 'audio') {
          window.__MUSIC_AUDIO_NODES__.push(node)
          const add = node.addEventListener.bind(node), remove = node.removeEventListener.bind(node)
          node.addEventListener = (name, callback, options) => { if (name === 'loadedmetadata') node.lateMetadata = callback; return add(name, callback, options) }
          node.removeEventListener = (name, callback, options) => { if (name === 'loadedmetadata') node.metadataReleased = true; return remove(name, callback, options) }
          Object.defineProperty(node, 'src', { configurable: true, get() { return descriptor.get.call(node) }, set(value) {
            if (window.__MUSIC_HOLD_METADATA__) { window.__MUSIC_META_NODE__ = node; return }
            descriptor.set.call(node, value)
          } })
        }
        return node
      }
      window.__MUSIC_URLS__ = new Set()
      const createUrl = URL.createObjectURL.bind(URL), revokeUrl = URL.revokeObjectURL.bind(URL)
      URL.createObjectURL = blob => { const url = createUrl(blob); window.__MUSIC_URLS__.add(url); return url }
      URL.revokeObjectURL = url => { window.__MUSIC_URLS__.delete(url); return revokeUrl(url) }
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'dsh-550c-boot:bgm:nexus:v2:state' && window.__MUSIC_QUOTA__) { window.__MUSIC_QUOTA__ = false; throw new DOMException('fixture quota', 'QuotaExceededError') }
        set.call(this, key, value)
        if (key === 'dsh-550c-boot:bgm:nexus:v2:state' && window.__MUSIC_QUOTA_AFTER__) { window.__MUSIC_QUOTA_AFTER__ = false; throw new DOMException('fixture quota after committed publication', 'QuotaExceededError') }
      }
    })
    await page.goto(fixture.url); await page.waitForFunction(() => window.__DBN_550C_EDITOR__?.active())
    await page.evaluate(() => {
      const settings = window.__DBN_550C_EDITOR__.settings, original = settings.importMusic
      settings.importMusic = (file, options) => { window.__MUSIC_SIGNAL__ = options?.signal; return original(file, options) }
    })
    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    await page.getByLabel('UEG 用户名', { exact: true }).fill('Uncommitted music reader')
    await page.getByRole('tab', { name: '素材库', exact: true }).click()
    const picker = page.getByLabel('导入 550C 音乐', { exact: true })
    const select = name => picker.setInputFiles({ name, mimeType: 'audio/wav', buffer: wav() })
    await select('Valid.wav')
    await page.getByRole('textbox', { name: '曲目 1', exact: true }).waitFor()
    assert.equal(await page.evaluate(() => window.__MUSIC_SIGNAL__ instanceof AbortSignal), true, 'UI supplies native cancellation signal')
    assert.equal(await page.getByRole('textbox', { name: '曲目 1', exact: true }).inputValue(), 'Valid.wav')
    const saved = await page.evaluate(() => window.__DBN_550C_EDITOR__.settings.read())
    assert.equal(saved.tracks.length, 1); assert.equal(saved.tracks[0].duration, 1)
    assert.equal(saved.bgm.enabled, true); assert.equal(saved.bgm.current, saved.tracks[0].id)
    assert.notEqual(saved.user, 'Uncommitted music reader')
    assert.equal(await page.evaluate(() => window.__MUSIC_URLS__.size), 0)
    let persisted = await storageSnapshot(page)

    await page.evaluate(() => { window.__MUSIC_QUOTA__ = true })
    await select('Quota.wav')
    await page.getByRole('alert').filter({ hasText: 'fixture quota' }).first().waitFor()
    assert.equal(await storageSnapshot(page), persisted, 'quota before the single atomic publication leaves every committed byte unchanged')
    assert.equal(await page.getByRole('textbox', { name: '曲目 1', exact: true }).inputValue(), 'Valid.wav')
    assert.equal(await page.evaluate(() => window.__MUSIC_URLS__.size), 0)
    await page.evaluate(() => { window.__MUSIC_QUOTA_AFTER__ = true })
    await select('Committed-despite-proxy-throw.wav')
    await page.getByRole('textbox', { name: '曲目 2', exact: true }).waitFor()
    const committed = await page.evaluate(() => window.__DBN_550C_EDITOR__.settings.read())
    assert.equal(committed.tracks.length, 2); assert.equal(committed.tracks[1].name, 'Committed-despite-proxy-throw.wav'); assert.equal(committed.tracks[1].duration, 1)
    assert.equal(committed.bgm.current, saved.tracks[0].id, 'second publication retains the first current selection')
    const published = await storageSnapshot(page), oldPairs = JSON.parse(persisted), newPairs = new Map(JSON.parse(published))
    for (const [key, value] of oldPairs) if (key !== 'dsh-550c-boot:bgm:nexus:v2:state') assert.equal(newPairs.get(key), value, 'persist-then-throw preserves every prior audio original and every legacy key')
    const beforeState = JSON.parse(new Map(oldPairs).get('dsh-550c-boot:bgm:nexus:v2:state')), afterState = JSON.parse(newPairs.get('dsh-550c-boot:bgm:nexus:v2:state'))
    assert.equal(afterState.revision, beforeState.revision + 1); assert.equal(afterState.tracks.length, 2)
    assert.equal(newPairs.size, oldPairs.length + 1, 'one new original and the updated single state are the complete persistent change')
    assert.deepEqual((await page.getByRole('alert').allTextContents()).filter(text => text.trim()), [])
    persisted = published
    await page.getByRole('tab', { name: '音频', exact: true }).click()
    await page.getByLabel('550C 当前曲目', { exact: true }).selectOption(committed.tracks[1].id)
    await page.getByRole('tab', { name: '素材库', exact: true }).click()
    await page.getByRole('button', { name: '试听当前曲目', exact: true }).click()
    await page.waitForFunction(() => window.__MUSIC_AUDIO_NODES__.some(node => node.preload === 'auto' && node.readyState >= 1 && node.duration === 1))
    const audition = await page.evaluate(async () => {
      const audio = window.__MUSIC_AUDIO_NODES__.find(node => node.preload === 'auto' && node.getAttribute('src'))
      const bytes = new Uint8Array(await (await fetch(audio.src)).arrayBuffer())
      return { bytes: Array.from(bytes), duration: audio.duration, urls: window.__MUSIC_URLS__.size }
    })
    assert.deepEqual(Buffer.from(audition.bytes), wav(), 'unchanged native readBgmBytes reads the exact original from its immutable compatibility view')
    assert.equal(audition.duration, 1); assert.equal(audition.urls, 1)
    await page.getByRole('button', { name: '停止试听', exact: true }).click()
    assert.equal(await page.evaluate(() => window.__MUSIC_URLS__.size), 0)
    assert.equal(await page.evaluate(() => window.__MUSIC_AUDIO_NODES__.filter(node => node.preload === 'auto').every(node => node.getAttribute('src') === null && node.paused)), true)
    assert.equal(await storageSnapshot(page), persisted, 'native audition and stop never change persisted settings or records')
    await page.getByRole('tab', { name: '素材库', exact: true }).click()
    await picker.setInputFiles({ name: 'bad.wav', mimeType: 'audio/wav', buffer: Buffer.from('not audio') })
    await page.getByRole('alert').filter({ hasText: '音频格式未识别' }).first().waitFor()
    assert.equal(await storageSnapshot(page), persisted)

    await page.clock.install()
    await select('hang-read.wav')
    await page.clock.runFor(8100)
    await page.getByRole('alert').filter({ hasText: '8 秒' }).first().waitFor()
    assert.equal(await page.evaluate(() => window.__MUSIC_ABORTS__), 1)
    assert.equal(await page.evaluate(() => window.__MUSIC_READER__.onload), null)
    assert.equal(await storageSnapshot(page), persisted)

    // Reading consumes 6.5 seconds; metadata gets only the remainder of the same deadline.
    await select('hang-read.wav'); await page.clock.runFor(6500)
    await page.evaluate(() => { window.__MUSIC_HOLD_METADATA__ = true; window.__MUSIC_READER__.release() })
    await page.waitForFunction(() => !!window.__MUSIC_META_NODE__)
    assert.equal(await page.evaluate(() => window.__MUSIC_URLS__.size), 1)
    await page.clock.runFor(1600)
    await page.getByRole('alert').filter({ hasText: '8 秒' }).first().waitFor()
    assert.equal(await page.evaluate(() => window.__MUSIC_META_NODE__.metadataReleased), true)
    assert.equal(await page.evaluate(() => window.__MUSIC_META_NODE__.getAttribute('src')), null)
    assert.equal(await page.evaluate(() => window.__MUSIC_URLS__.size), 0)
    await page.evaluate(() => { window.__MUSIC_META_NODE__.lateMetadata?.(); window.__MUSIC_HOLD_METADATA__ = false })
    assert.equal(await storageSnapshot(page), persisted)

    await select('hang-read.wav')
    await page.getByRole('tab', { name: '音频', exact: true }).click()
    assert.equal(await page.evaluate(() => window.__MUSIC_SIGNAL__.aborted), true)
    assert.equal(await page.evaluate(() => window.__MUSIC_READER__.onload), null)
    await page.evaluate(() => window.__MUSIC_LATE_READ__?.())
    assert.deepEqual((await page.getByRole('alert').allTextContents()).filter(text => text.trim()), [], 'user cancellation is quiet; persistent empty live region stays mounted')
    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    assert.equal(await page.getByLabel('UEG 用户名', { exact: true }).inputValue(), 'Uncommitted music reader')
    await page.getByRole('tab', { name: '素材库', exact: true }).click()
    assert.equal(await page.getByRole('textbox', { name: '曲目 1', exact: true }).inputValue(), 'Valid.wav')
    assert.equal(await storageSnapshot(page), persisted)

    await select('hang-read.wav')
    await page.getByRole('button', { name: '收起', exact: true }).click()
    assert.equal(await page.evaluate(() => window.__MUSIC_SIGNAL__.aborted), true)
    assert.equal(await page.evaluate(() => window.__MUSIC_READER__.onload), null)
    await page.getByRole('button', { name: '展开', exact: true }).click()
    await select('hang-read.wav')
    await page.evaluate(() => window.__UNIFIED_CARD_FIXTURE__.root.unmount())
    assert.equal(await page.evaluate(() => window.__MUSIC_SIGNAL__.aborted), true)
    assert.equal(await page.evaluate(() => window.__MUSIC_READER__.onload), null)
    assert.equal(await page.evaluate(() => window.__MUSIC_ABORTS__), 4)
    assert.equal(await page.evaluate(() => window.__MUSIC_URLS__.size), 0)
    assert.equal(await storageSnapshot(page), persisted)
    assert.equal(fixture.state.writes.length, 0, 'music library operations never save host preferences')
    assert.deepEqual(errors, [])
  } finally { await context.close(); await browser.close(); await fixture.close() }
})

for (const aba of [false, true]) test('real Storage UI host rejection preserves B' + (aba ? ' after ABA' : ''), { timeout: 30000 }, async t => {
  const startedAt = Date.now(), phases = [], mark = (phase, detail = {}) => { phases.push({ phase, ms: Date.now() - startedAt, ...detail }); t.diagnostic(JSON.stringify(phases.at(-1))) }
  mark('launch')
  const fixture = await startUnifiedCardFixture(), browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1180, height: 1000 } }), errors = []
  let releaseHost, receivedHost, receiveTimer, page, posts = 0
  const received = new Promise(resolve => { receivedHost = resolve }), held = new Promise(resolve => { releaseHost = resolve })
  const locksAt = async phase => {
    const locks = await page.evaluate(async () => { const value = await navigator.locks.query(), name = 'nexus-550c-music-v1:dsh-550c-boot:bgm:index'; return { held: value.held.filter(lock => lock.name === name).length, pending: value.pending.filter(lock => lock.name === name).length } })
    mark(phase, { locks }); assert.deepEqual(locks, { held: 0, pending: 0 }, 'the real origin WebLock is released before ' + phase)
  }
  try {
    mark('routes')
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    await context.route('**/engine.js*', route => route.fulfill({ contentType: 'application/javascript', body: factory }))
    await context.route('**/dsh-boot-nexus/config', async route => {
      if (route.request().method() !== 'POST') return route.continue()
      posts++; mark('host-post'); receivedHost(true); await held
      return route.fulfill({ status: 409, json: { error: 'real host revision conflict' } })
    })
    page = await context.newPage(); page.on('pageerror', error => errors.push(error.message))
    await page.goto(fixture.url); mark('page-ready'); await page.waitForFunction(() => window.__DBN_550C_EDITOR__?.active()); mark('editor-ready')
    await page.evaluate(() => {
      window.__WRITER_B__ = window.__DBN_550C_FACTORY__(window.React, { mode: 'settings', base: '/fixture/550c', storage: localStorage })
    })
    mark('writer-b-ready')
    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    await page.getByLabel('UEG 用户名', { exact: true }).fill('Native writer A'); mark('draft-ready')
    const boundedReceived = Promise.race([received, new Promise(resolve => { receiveTimer = setTimeout(() => resolve(false), 5000) })])
    await page.getByRole('button', { name: '保存', exact: true }).evaluate(button => { button.click(); button.click() }); mark('save-clicked')
    const posted = await boundedReceived; clearTimeout(receiveTimer)
    assert.equal(posted, true, 'host POST was not reached: ' + JSON.stringify({ phases, errors, locks: await page.evaluate(async () => navigator.locks.query()), alerts: await page.getByRole('alert').allTextContents() }))
    assert.equal(posts, 1, 'two rapid UI clicks produce one awaited native write and one host POST')
    assert.equal(await page.evaluate(() => window.__DBN_550C_EDITOR__.settings.read().user), 'Native writer A'); await locksAt('native-a-committed')
    const accepted = await page.evaluate(async aba => {
      await window.__WRITER_B__.settings.write({ user: 'Native writer B', bgm: { enabled: true, volume: 0.25 } })
      if (aba) await window.__WRITER_B__.settings.write({ user: 'Native writer A' })
      return { snapshot: JSON.stringify(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)])), revision: JSON.parse(localStorage.getItem('dsh-550c-boot:bgm:nexus:v2:state')).revision }
    }, aba)
    assert.ok(accepted.revision >= (aba ? 3 : 2)); await locksAt('native-b-committed')
    releaseHost(); mark('host-released')
    await page.getByRole('alert').filter({ hasText: '恢复失败' }).first().waitFor({ timeout: 5000 }); await locksAt('rollback-conflict-visible')
    assert.equal(await storageSnapshot(page), accepted.snapshot, 'conditional compensation does not change any B key, original, or revision')
    const actual = await page.evaluate(() => window.__DBN_550C_EDITOR__.settings.read())
    assert.equal(actual.user, aba ? 'Native writer A' : 'Native writer B'); assert.equal(actual.bgm.volume, 0.25)
    assert.equal(await page.getByLabel('UEG 用户名', { exact: true }).inputValue(), 'Native writer A', 'rejected UI draft remains editable')
    assert.equal(fixture.state.writes.length, 0); assert.equal(posts, 1); assert.deepEqual(errors, [])
    await page.evaluate(() => window.__WRITER_B__.dispose()); mark('verified')
  } catch (error) {
    t.diagnostic(JSON.stringify({ phases, posts, errors, locks: page ? await page.evaluate(async () => navigator.locks.query()).catch(error => ({ error: error.message })) : null, alerts: page ? await page.getByRole('alert').allTextContents().catch(() => []) : [] }))
    throw error
  } finally { clearTimeout(receiveTimer); releaseHost(); await context.close(); await browser.close(); await fixture.close() }
})

test('real Storage queued native save expires before host POST and keeps draft', { timeout: 30000 }, async () => {
  const fixture = await startUnifiedCardFixture(), browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1180, height: 1000 } }), errors = []
  let posts = 0
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    await context.route('**/engine.js*', route => route.fulfill({ contentType: 'application/javascript', body: factory }))
    await context.route('**/dsh-boot-nexus/config', route => { if (route.request().method() === 'POST') posts++; return route.continue() })
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message))
    await page.goto(fixture.url); await page.waitForFunction(() => window.__DBN_550C_EDITOR__?.active())
    const before = await storageSnapshot(page)
    await page.evaluate(() => {
      window.__LOCK_HOLDER__ = navigator.locks.request('nexus-550c-music-v1:dsh-550c-boot:bgm:index', async () => {
        window.__LOCK_HELD__ = true; await new Promise(resolve => { window.__RELEASE_LOCK__ = resolve })
      })
    })
    await page.waitForFunction(() => window.__LOCK_HELD__)
    await page.clock.install()
    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    await page.getByLabel('UEG 用户名', { exact: true }).fill('Waiting native writer')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await page.clock.runFor(8100)
    await page.getByRole('alert').filter({ hasText: '8 秒' }).first().waitFor()
    assert.equal(posts, 0); assert.equal(await storageSnapshot(page), before)
    assert.equal(await page.getByLabel('UEG 用户名', { exact: true }).inputValue(), 'Waiting native writer')
    await page.evaluate(async () => { window.__RELEASE_LOCK__(); await window.__LOCK_HOLDER__ })
    assert.equal(await storageSnapshot(page), before, 'the expired queued request performs no late writes after release')
    assert.equal(fixture.state.writes.length, 0); assert.deepEqual(errors, [])
  } finally { await context.close(); await browser.close(); await fixture.close() }
})

test('real Storage large WAV removal recovers only owned bytes across repeated imports and preserves full legacy raw', { timeout: 45000 }, async () => {
  const fixture = await startUnifiedCardFixture(), browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1180, height: 1100 } }), errors = []
  const legacy = wav(), large = Buffer.alloc(1887234); legacy.copy(large, 0, 0, 44); large.writeUInt32LE(large.length - 8, 4); large.writeUInt32LE(large.length - 44, 40)
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    await context.route('**/engine.js*', route => route.fulfill({ contentType: 'application/javascript', body: factory }))
    await context.route('**/dsh-boot-nexus/assets', route => route.fulfill({ json: { ok: true, clips: [], savers: [], limits: {}, warnings: [], totals: { files: 0, bytes: 0 } } }))
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(original => {
      const prefix = 'dsh-550c-boot:bgm:'
      window.__LEGACY_ORIGINALS__ = { [prefix + 'data:legacy']: original, [prefix + 'index']: JSON.stringify([{ id: 'legacy', name: 'Legacy.wav', mime: 'audio/wav', bytes: 16044, duration: 1, createdAt: 1 }]), [prefix + 'current']: 'legacy', [prefix + 'enabled']: '0' }
      for (const [key, value] of Object.entries(window.__LEGACY_ORIGINALS__)) localStorage.setItem(key, value)
    }, legacy.toString('base64'))
    await page.goto(fixture.url); await page.waitForFunction(() => window.__DBN_550C_EDITOR__?.active())
    await page.getByRole('tab', { name: '素材库', exact: true }).click()
    const picker = page.getByLabel('导入 550C 音乐', { exact: true })
    for (let cycle = 0; cycle < 3; cycle++) {
      await picker.setInputFiles({ name: 'Large-' + cycle + '.wav', mimeType: 'audio/wav', buffer: large })
      const track = page.getByRole('textbox', { name: '曲目 2', exact: true }); await track.waitFor()
      const imported = await page.evaluate(() => window.__DBN_550C_EDITOR__.settings.musicStorage())
      assert.equal(imported.rawBytes, 16044 + large.length); assert.equal(imported.overLimit, false); assert.equal(imported.unknownRaw, false); assert.equal(imported.cleanupPending, 0)
      await track.fill('Renamed large ' + cycle); await page.getByRole('button', { name: '保存曲目 2 的曲名', exact: true }).click()
      await page.waitForFunction(name => window.__DBN_550C_EDITOR__.settings.read().tracks[1]?.name === name, 'Renamed large ' + cycle)
      await page.getByRole('button', { name: '移除曲目 2', exact: true }).click()
      await page.getByRole('alertdialog').getByRole('button', { name: '确认移除', exact: true }).click()
      await track.waitFor({ state: 'detached' })
      const removed = await page.evaluate(() => ({ usage: window.__DBN_550C_EDITOR__.settings.musicStorage(), owned: Object.keys(localStorage).filter(key => key.startsWith('dsh-550c-boot:bgm:nexus:v2:data:')).length, legacyUnchanged: Object.entries(window.__LEGACY_ORIGINALS__).every(([key, raw]) => localStorage.getItem(key) === raw) }))
      assert.equal(removed.usage.rawBytes, 16044); assert.equal(removed.usage.cleanupPending, 0); assert.equal(removed.owned, 0); assert.equal(removed.legacyUnchanged, true)
    }
    await page.getByRole('button', { name: '移除曲目 1', exact: true }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: '确认移除', exact: true }).click()
    await page.getByRole('textbox', { name: '曲目 1', exact: true }).waitFor({ state: 'detached' })
    const hidden = await page.evaluate(() => ({ usage: window.__DBN_550C_EDITOR__.settings.musicStorage(), legacyUnchanged: Object.entries(window.__LEGACY_ORIGINALS__).every(([key, raw]) => localStorage.getItem(key) === raw) }))
    assert.equal(hidden.usage.rawBytes, 16044); assert.equal(hidden.legacyUnchanged, true)
    await page.evaluate(() => { localStorage.setItem('dsh-550c-boot:bgm:data:unindexed-full', btoa(String.fromCharCode(0).repeat(3774464 - 16044))) })
    await picker.setInputFiles({ name: 'No-room.wav', mimeType: 'audio/wav', buffer: legacy })
    await page.getByRole('alert').filter({ hasText: '容量已满' }).first().waitFor()
    const full = await page.evaluate(async () => {
      const settings = window.__DBN_550C_EDITOR__.settings
      await settings.write({ user: 'Metadata works at raw cap' })
      return { usage: settings.musicStorage(), user: settings.read().user, legacyUnchanged: Object.entries(window.__LEGACY_ORIGINALS__).every(([key, raw]) => localStorage.getItem(key) === raw) }
    })
    assert.equal(full.usage.rawBytes, 3774464); assert.equal(full.usage.remainingRawBytes, 0); assert.equal(full.usage.overLimit, false); assert.equal(full.user, 'Metadata works at raw cap'); assert.equal(full.legacyUnchanged, true)
    assert.equal(fixture.state.writes.length, 0); assert.deepEqual(errors, [])
  } finally { await context.close(); await browser.close(); await fixture.close() }
})

