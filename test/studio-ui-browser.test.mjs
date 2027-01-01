import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { startUnifiedCardFixture } from '../scripts/verify-unified-card.mjs'
import { CONFIG_SCHEMA, DEFAULTS } from '../src/shared/config-schema.js'

const require = createRequire(new URL('./helpers/unified-card/package.json', import.meta.url))
const { chromium } = require('playwright')

test('Studio uses actual React tabs with glass and reduced-transparency themes, 44px controls, container layout and restored preview focus', { timeout: 60000 }, async () => {
  const fixture = await startUnifiedCardFixture()
  const browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1050 }, locale: 'zh-CN', reducedMotion: 'reduce' })
  const errors = []
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    await context.route('**/dsh-boot-nexus/config', async route => { const response = await route.fetch(); const body = await response.json(); await route.fulfill({ json: { ...body, schema: CONFIG_SCHEMA, defaults: DEFAULTS, digest: 'real-react-fixture', capabilities: { draftPreview: true } } }) })
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => { window.__DBN_PREVIEW__ = async options => { window.__STUDIO_PREVIEW__ = options; return { started: true } } })
    await page.goto(fixture.url)
    await page.getByRole('tab', { name: '总览', exact: true }).waitFor()
    await page.waitForFunction(() => !!window.__DBN_550C_EDITOR__?.active())
    assert.equal(await page.getByRole('tab').count(), 8)
    const save = page.getByRole('button', { name: '保存', exact: true })
    assert.ok((await save.boundingBox()).height >= 44, 'toolbar controls have 44px target height')
    await page.getByRole('tab', { name: '播放与编排', exact: true }).click()
    await page.getByLabel('停留时间 (ms)', { exact: true }).fill('4567')
    const fieldId = await page.getByLabel('停留时间 (ms)', { exact: true }).getAttribute('id')
    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    await page.getByLabel('UEG 用户名', { exact: true }).fill('本地草稿 Astronaut')
    assert.match(await page.getByLabel('身份卡草稿预览', { exact: true }).innerText(), /本地草稿 Astronaut/)
    await page.getByRole('tab', { name: '播放与编排', exact: true }).click()
    assert.equal(await page.getByLabel('停留时间 (ms)', { exact: true }).inputValue(), '4567')
    assert.equal(await page.getByLabel('停留时间 (ms)', { exact: true }).getAttribute('id'), fieldId)
    const playback = page.getByRole('tab', { name: '播放与编排', exact: true })
    await playback.focus(); await page.keyboard.press('ArrowRight')
    assert.equal(await playback.getAttribute('aria-selected'), 'true', 'arrow changes focus without activation')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '视觉与动效')
    await page.keyboard.press('Enter')
    assert.equal(await page.getByRole('tab', { name: '视觉与动效', exact: true }).getAttribute('aria-selected'), 'true')
    await page.getByRole('tab', { name: '音频', exact: true }).click()
    assert.equal(await page.getByLabel('总音量倍率', { exact: true }).count(), 1)
    const master = page.getByLabel('总音量倍率', { exact: true }); await master.focus(); await page.keyboard.press('Home'); for (let step = 0; step < 10; step++) await page.keyboard.press('ArrowRight')
    assert.equal(await master.inputValue(), '0.5')
    await page.getByLabel('全局静音', { exact: true }).check()
    const preview = page.getByRole('button', { name: '预览', exact: true })
    await preview.click()
    await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); dispatchEvent(new CustomEvent('dbn:preview-end', { detail: { reason: 'test-completed' } })) })
    await page.waitForFunction(() => document.activeElement?.textContent === '预览')
    assert.equal(fixture.state.writes.length, 0)
    assert.equal(await page.evaluate(() => window.__STUDIO_PREVIEW__.config.boot.holdMs), 4567)
    assert.deepEqual(await page.evaluate(() => ({ master: window.__STUDIO_PREVIEW__.config.audio.masterVolume, muted: window.__STUDIO_PREVIEW__.config.audio.muted })), { master: 0.5, muted: true })
    await page.getByRole('tab', { name: '高级与诊断', exact: true }).click()
    const cdp = await context.newCDPSession(page)
    const transparency = value => cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value }] })
    for (const theme of ['light', 'dark']) {
      await transparency('no-preference')
      await page.getByLabel('编辑器主题', { exact: true }).selectOption(theme)
      const glass = await page.locator('.dbn-cfg').evaluate(root => getComputedStyle(root).backgroundColor)
      assert.match(glass, /0\.93\)$/, 'tinted glass keeps 93% surface opacity')
      await transparency('reduce')
      const paints = await page.locator('.dbn-cfg').evaluate(root => ({ root: getComputedStyle(root).backgroundColor, toolbar: getComputedStyle(root.querySelector('.dbn-cfg-bar')).backgroundColor }))
      assert.equal(paints.root, theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(20, 27, 36)')
      assert.equal(paints.toolbar, paints.root, 'wallpaper never leaks into reading surfaces')
    }
    await transparency('no-preference')
    await page.getByRole('tab', { name: '总览' }).click()
    await page.getByRole('button', { name: '随机播放' }).click()
    await page.getByRole('button', { name: '视频与 Suite', exact: true }).click()
    await page.getByRole('button', { name: '每天一次' }).click()
    await page.getByRole('slider', { name: '快速调整总音量' }).press('End')
    await page.getByRole('button', { name: '预览草稿' }).click()
    await page.waitForFunction(() => window.__STUDIO_PREVIEW__.config.boot.mode === 'daily')
    assert.equal(await page.evaluate(() => window.__STUDIO_PREVIEW__.config.boot.choice), 'random')
    assert.equal(await page.evaluate(() => window.__STUDIO_PREVIEW__.config.audio.masterVolume), 1)
    assert.equal(fixture.state.writes.length, 0)
    for (const width of [1180, 820, 390, 280]) {
      await page.evaluate(value => { document.querySelector('main').style.width = value + 'px'; document.querySelector('main').style.maxWidth = 'none' }, width)
      for (const zone of ['总览', '播放与编排', '视觉与动效', '音频', '身份与品牌', '素材库', '屏保与壁纸', '高级与诊断']) {
        await page.getByRole('tab', { name: zone, exact: true }).click()
        const geometry = await page.locator('.dbn-cfg').evaluate(root => ({ width: root.clientWidth, scrollWidth: root.scrollWidth, bad: [...root.querySelectorAll('button,input,select,textarea')].filter(node => node.getClientRects().length && (node.getBoundingClientRect().height < 43.5 || node.getBoundingClientRect().width < 43.5)).map(node => node.outerHTML.slice(0, 100)) }))
        assert.ok(geometry.scrollWidth <= geometry.width + 1, zone + ' at ' + width + 'px has no horizontal overflow')
        assert.deepEqual(geometry.bad, [], zone + ' at ' + width + 'px keeps 44px targets')
      }
    }
    await page.evaluate(() => { document.querySelector('main').style.width = '560px'; document.documentElement.style.fontSize = '200%' })
    assert.equal(await page.getByRole('tabpanel').count(), 1)
    assert.deepEqual(errors, [])
    await page.locator('.dbn-cfg').screenshot({ path: fileURLToPath(new URL('../docs/screenshots/nexus-studio-task3-narrow.png', import.meta.url)) })
  } finally { await context.close(); await browser.close(); await fixture.close() }
})

test('asset metadata probes only visible cards, caps concurrency at two and cancels on section leave', { timeout: 60000 }, async () => {
  const fixture = await startUnifiedCardFixture(), browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 3000 }, reducedMotion: 'reduce' })
  const pending = [], waiters = [], active = new Set(), errors = []
  let maxActive = 0, mediaRequests = 0
  const take = () => pending.length ? Promise.resolve(pending.shift()) : new Promise(resolve => waiters.push(resolve))
  try {
    const library = { ok: true, clips: Array.from({ length: 6 }, (_, index) => ({ id: 'real-' + index, name: 'Image-' + index + '.png', pool: 'clips', mime: 'image/png', kind: 'image', size: 77, modifiedAt: 1, status: 'available', url: '/dsh-boot-nexus/media/real-' + index + '?t=fixture' })), savers: [], limits: { fileBytes: 536870912, poolFiles: 500, totalBytes: 4294967296 }, warnings: [], totals: { files: 6, bytes: 462 } }
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    await context.route('**/dsh-boot-nexus/assets', route => route.fulfill({ json: library }))
    await context.route('**/dsh-boot-nexus/media/**', route => { mediaRequests++; const entry = { route, request: route.request() }; active.add(entry.request); maxActive = Math.max(maxActive, active.size); if (waiters.length) waiters.shift()(entry); else pending.push(entry) })
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    page.on('requestfinished', request => active.delete(request))
    page.on('requestfailed', request => active.delete(request))
    await page.goto(fixture.url)
    await page.getByRole('tab', { name: '总览', exact: true }).waitFor()
    assert.equal(mediaRequests, 0, 'inactive media panel performs no media I/O')
    const png = Buffer.from(await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 20; canvas.height = 30; canvas.getContext('2d').fillRect(0, 0, 20, 30); return canvas.toDataURL('image/png').split(',')[1] }), 'base64')
    await page.getByRole('tab', { name: '素材库', exact: true }).click()
    await page.locator('[data-asset-id="real-0"]').scrollIntoViewIfNeeded()
    assert.equal(await page.locator('[data-asset-probe]').count(), 6, 'each result owns a visibility-bound lazy probe')
    const first = await take(), second = await take()
    assert.equal(mediaRequests, 2, 'at most two image decodes enter the network')
    const failedRequests = Promise.all([page.waitForEvent('requestfailed', { predicate: request => request === first.request }), page.waitForEvent('requestfailed', { predicate: request => request === second.request })])
    await page.getByRole('tab', { name: '播放与编排', exact: true }).click()
    await failedRequests
    assert.equal(active.size, 0, 'leaving the panel clears both decoding sources')
    assert.equal(mediaRequests, 2, 'queued invisible cards never start')
    await page.getByRole('tab', { name: '素材库', exact: true }).click()
    await page.locator('[data-asset-id="real-0"]').scrollIntoViewIfNeeded()
    for (let count = 0; count < 6; count++) { const next = await take(); await next.route.fulfill({ body: png, contentType: 'image/png' }); await page.locator('.dbn-studio-asset-thumb img').nth(count).waitFor() }
    assert.ok(maxActive <= 2, 'decoder slots remain bounded after cancellation and restart')
    assert.equal(await page.locator('.dbn-studio-asset-thumb img').count(), 6)
    assert.match(await page.locator('[data-asset-id="real-0"]').innerText(), /20 × 30/)
    assert.match(await page.locator('[data-asset-id="real-0"]').innerText(), /编码未知/)
    assert.deepEqual(errors, [])
    for (const width of [1180, 820, 390, 280]) {
      await page.evaluate(value => { document.querySelector('main').style.width = value + 'px'; document.querySelector('main').style.maxWidth = 'none' }, width)
      for (const view of ['grid', 'list']) {
        await page.getByLabel('素材视图', { exact: true }).selectOption(view)
        const geometry = await page.locator('.dbn-cfg').evaluate(root => ({ width: root.clientWidth, scroll: root.scrollWidth }))
        assert.ok(geometry.scroll <= geometry.width + 1, view + ' at ' + width + 'px never overflows')
      }
    }
    await page.locator('.dbn-cfg').screenshot({ path: fileURLToPath(new URL('../docs/screenshots/nexus-studio-task3-assets.png', import.meta.url)) })
  } finally { await context.close(); await browser.close(); await fixture.close() }
})



test('QR import keeps prior draft through timeout navigation unmount and late decode without persistent writes', { timeout: 60000 }, async () => {
  const fixture = await startUnifiedCardFixture(), browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } })
  const errors = []
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    const page = await context.newPage(); page.on('pageerror', failure => errors.push(failure.message))
    await page.addInitScript(() => {
      const Original = window.FileReader
      window.FileReader = class extends Original {
        get readyState() { return this.stalled ? 1 : super.readyState }
        readAsDataURL(file) { if (file.name === 'hang-qr.png') { this.stalled = true; window.__QR_READ__ = this; window.__QR_LATE__ = this.onload; return }; super.readAsDataURL(file) }
        abort() { if (this.stalled) { window.__QR_ABORTS__ = (window.__QR_ABORTS__ || 0) + 1; return }; super.abort() }
      }
    })
    await page.goto(fixture.url); await page.waitForFunction(() => window.__DBN_550C_EDITOR__?.active())
    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    await page.evaluate(() => { const settings = window.__DBN_550C_EDITOR__.settings, decode = settings.decodeQr.bind(settings); settings.decodeQr = (file, options) => { window.__QR_SIGNAL__ = options?.signal; return decode(file, options) } })
    const qrText = page.getByLabel('二维码内容', { exact: true }), picker = page.getByLabel('识别二维码图片', { exact: true })
    await qrText.fill('prior local QR'); await page.getByRole('button', { name: '生成二维码', exact: true }).click()
    await page.getByRole('img', { name: '身份卡真实二维码', exact: true }).waitFor()
    const storageBefore = await page.evaluate(() => JSON.stringify(localStorage))
    const png = Buffer.from(await page.evaluate(async () => {
      const value = await window.__DBN_550C_EDITOR__.settings.makeQr('decoded fixture QR')
      const [length, raw] = value.payload.split(':'), size = Number(length), bytes = atob(raw), scale = 8
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = (size + 8) * scale
      const paint = canvas.getContext('2d'); paint.fillStyle = '#fff'; paint.fillRect(0, 0, canvas.width, canvas.height); paint.fillStyle = '#000'
      for (let bit = 0; bit < size * size; bit++) if (bytes.charCodeAt(bit >> 3) & (1 << (7 - (bit & 7)))) paint.fillRect((bit % size + 4) * scale, (Math.floor(bit / size) + 4) * scale, scale, scale)
      return canvas.toDataURL('image/png').split(',')[1]
    }), 'base64')
    await picker.setInputFiles({ name: 'real-qr.png', mimeType: 'image/png', buffer: png })
    await page.waitForFunction(() => document.querySelector('[data-field-path="engine.qrText"] input')?.value === 'decoded fixture QR')
    assert.equal(await qrText.inputValue(), 'decoded fixture QR')
    const prior = await page.getByRole('img', { name: '身份卡真实二维码', exact: true }).evaluate(node => node.outerHTML)
    await page.clock.install()
    await picker.setInputFiles({ name: 'hang-qr.png', mimeType: 'image/png', buffer: png })
    await page.waitForFunction(() => !!window.__QR_READ__)
    assert.equal(await page.evaluate(() => window.__QR_SIGNAL__ instanceof AbortSignal), true, 'UI supplies the native cancellable signal')
    await page.clock.runFor(8100)
    await page.getByRole('alert').filter({ hasText: '8 秒' }).first().waitFor()
    assert.equal(await page.evaluate(() => window.__QR_ABORTS__), 1, 'timeout aborts the native reader')
    assert.equal(await qrText.inputValue(), 'decoded fixture QR')
    await picker.setInputFiles({ name: 'hang-qr.png', mimeType: 'image/png', buffer: png })
    await page.getByRole('tab', { name: '播放与编排', exact: true }).click()
    assert.equal(await page.evaluate(() => window.__QR_READ__.onload), null)
    await page.evaluate(() => window.__QR_LATE__?.())
    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    assert.equal(await qrText.inputValue(), 'decoded fixture QR')
    assert.equal(await page.getByRole('img', { name: '身份卡真实二维码', exact: true }).evaluate(node => node.outerHTML), prior)
    await picker.setInputFiles({ name: 'hang-qr.png', mimeType: 'image/png', buffer: png })
    await page.evaluate(() => window.__UNIFIED_CARD_FIXTURE__.root.unmount())
    assert.equal(await page.evaluate(() => window.__QR_READ__.onload), null)
    assert.equal(await page.evaluate(() => window.__QR_ABORTS__), 3)
    assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), storageBefore)
    assert.equal(fixture.state.writes.length, 0)
    assert.deepEqual(errors, [])
  } finally { await context.close(); await browser.close(); await fixture.close() }
})

test('identity photo validates 5MiB/16MP, preserves the real 256 JPEG crop and cancels failed or stale reads', { timeout: 60000 }, async () => {
  const fixture = await startUnifiedCardFixture(), browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } })
  const errors = []
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    const page = await context.newPage(); page.on('pageerror', failure => errors.push(failure.message))
    await page.addInitScript(() => {
      const Original = window.FileReader
      window.FileReader = class extends Original {
        readAsDataURL(file) { if (file.name === 'hang.png') { this.stalled = true; window.__PHOTO_READ__ = this; window.__PHOTO_LATE__ = this.onload; return }; super.readAsDataURL(file) }
        abort() { if (this.stalled) { window.__PHOTO_ABORTS__ = (window.__PHOTO_ABORTS__ || 0) + 1; return }; super.abort() }
      }
    })
    await page.goto(fixture.url); await page.waitForFunction(() => window.__DBN_550C_EDITOR__?.active())
    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    const photo = page.getByLabel('导入身份照片', { exact: true })
    assert.equal(await photo.getAttribute('accept'), 'image/jpeg,image/png,image/webp,image/gif')
    const storageBefore = await page.evaluate(() => JSON.stringify(localStorage))
    const png = Buffer.from(await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = 200; const context = canvas.getContext('2d'); context.fillStyle = 'red'; context.fillRect(0, 0, 100, 200); context.fillStyle = '#00ff00'; context.fillRect(100, 0, 200, 200); context.fillStyle = 'blue'; context.fillRect(300, 0, 100, 200); return canvas.toDataURL('image/png').split(',')[1] }), 'base64')
    await photo.setInputFiles({ name: 'valid.png', mimeType: 'image/png', buffer: png })
    const image = page.getByRole('img', { name: '身份照片预览', exact: true }); await image.waitFor()
    const good = await image.getAttribute('src'); assert.ok(good.startsWith('data:image/jpeg;base64,'))
    const pixels = await image.evaluate(image => { const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; const context = canvas.getContext('2d'); context.drawImage(image, 0, 0); return { width: canvas.width, height: canvas.height, rgb: [...context.getImageData(16, 16, 1, 1).data] } })
    assert.equal(pixels.width, 256); assert.equal(pixels.height, 256); assert.ok(pixels.rgb[1] > 240 && pixels.rgb[0] < 15 && pixels.rgb[2] < 15, 'original centered square crop remains green')
    await photo.setInputFiles({ name: 'bad.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>') })
    await page.getByRole('alert').filter({ hasText: 'JPEG' }).first().waitFor()
    assert.equal(await image.getAttribute('src'), good)
    await photo.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(5242881) })
    await page.getByRole('alert').filter({ hasText: '5 MiB' }).first().waitFor(); assert.equal(await image.getAttribute('src'), good)
    const giant = Buffer.from(await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 4001; canvas.height = 4000; return canvas.toDataURL('image/png').split(',')[1] }), 'base64')
    await photo.setInputFiles({ name: 'many-pixels.png', mimeType: 'image/png', buffer: giant })
    await page.getByRole('alert').filter({ hasText: '1600 万像素' }).first().waitFor(); assert.equal(await image.getAttribute('src'), good)
    await photo.setInputFiles({ name: 'corrupt.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    await page.getByRole('alert').filter({ hasText: '解码失败' }).first().waitFor(); assert.equal(await image.getAttribute('src'), good)
    await page.clock.install()
    await photo.setInputFiles({ name: 'hang.png', mimeType: 'image/png', buffer: png })
    await page.waitForFunction(() => !!window.__PHOTO_READ__)
    await page.clock.runFor(8100)
    await page.getByRole('alert').filter({ hasText: '8 秒' }).first().waitFor()
    assert.equal(await image.getAttribute('src'), good)
    assert.equal(await page.evaluate(() => window.__PHOTO_ABORTS__), 1)
    await photo.setInputFiles({ name: 'hang.png', mimeType: 'image/png', buffer: png })
    await page.getByRole('tab', { name: '播放与编排', exact: true }).click()
    assert.equal(await page.evaluate(() => window.__PHOTO_READ__.onload), null)
    await page.evaluate(() => window.__PHOTO_LATE__?.())
    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    assert.equal(await image.getAttribute('src'), good, 'late cancelled image never overwrites the previous photo')
    await photo.setInputFiles({ name: 'hang.png', mimeType: 'image/png', buffer: png })
    await page.evaluate(() => window.__UNIFIED_CARD_FIXTURE__.root.unmount())
    assert.equal(await page.evaluate(() => window.__PHOTO_READ__.onload), null)
    assert.equal(await page.evaluate(() => window.__PHOTO_ABORTS__), 3)
    assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), storageBefore)
    assert.equal(fixture.state.writes.length, 0)
    assert.deepEqual(errors, [])
  } finally { await context.close(); await browser.close(); await fixture.close() }
})


