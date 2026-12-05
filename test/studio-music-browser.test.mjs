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

test('music UI passes cancellation through real WAV decoding, total deadline, quota rollback and all cleanup boundaries', { timeout: 60000 }, async () => {
  const fixture = await startUnifiedCardFixture(), browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } })
  const errors = []
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    // Generate the latest owned adapter in memory; no lib output or shared build is modified.
    await context.route('**/engine.js*', route => route.fulfill({ contentType: 'application/javascript', body: factory }))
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
      const create = document.createElement.bind(document)
      const descriptor = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')
      document.createElement = function (tag, options) {
        const node = create(tag, options)
        if (tag === 'audio') {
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
        set.call(this, key, value)
        if (key === 'dsh-550c-boot:bgm:index' && window.__MUSIC_QUOTA__) { window.__MUSIC_QUOTA__ = false; throw new DOMException('fixture quota', 'QuotaExceededError') }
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
    const persisted = await storageSnapshot(page)

    await page.evaluate(() => { window.__MUSIC_QUOTA__ = true })
    await select('Quota.wav')
    await page.getByRole('alert').filter({ hasText: 'fixture quota' }).first().waitFor()
    assert.equal(await storageSnapshot(page), persisted, 'quota after partial index write rolls back data and index')
    assert.equal(await page.getByRole('textbox', { name: '曲目 1', exact: true }).inputValue(), 'Valid.wav')
    assert.equal(await page.evaluate(() => window.__MUSIC_URLS__.size), 0)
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
