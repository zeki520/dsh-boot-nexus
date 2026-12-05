import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { startUnifiedCardFixture } from '../scripts/verify-unified-card.mjs'

const require = createRequire(new URL('./helpers/unified-card/package.json', import.meta.url))
const { chromium } = require('playwright')

// Catches losing host declarations on decoder error or guessing codecs from MIME / decode success.
test('asset codec declarations remain independent of visibility probes and browser decoding', { timeout: 60000 }, async () => {
  const fixture = await startUnifiedCardFixture(), browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 3000 }, reducedMotion: 'reduce' })
  const pending = [], waiters = [], errors = []
  const take = () => pending.length ? Promise.resolve(pending.shift()) : new Promise(resolve => waiters.push(resolve))
  try {
    const library = { ok: true, clips: [
      { id: 'declared-video', name: 'A-declared.mp4', pool: 'clips', mime: 'video/mp4', kind: 'video', size: 12, modifiedAt: 1, status: 'available', codec: 'AV1', codecSource: 'mp4-stsd', url: '/dsh-boot-nexus/media/declared-video?t=fixture' },
      { id: 'declared-image', name: 'B-declared.png', pool: 'clips', mime: 'image/png', kind: 'image', size: 77, modifiedAt: 1, status: 'available', codec: 'PNG', codecSource: 'image-header', url: '/dsh-boot-nexus/media/declared-image?t=fixture' },
      { id: 'unknown-image', name: 'C-unknown.png', pool: 'clips', mime: 'image/png', kind: 'image', size: 77, modifiedAt: 1, status: 'available', codec: null, codecSource: 'unknown', url: '/dsh-boot-nexus/media/unknown-image?t=fixture' }
    ], savers: [], limits: { fileBytes: 536870912, poolFiles: 500, totalBytes: 4294967296 }, warnings: [], totals: { files: 3, bytes: 166 } }
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    await context.route('**/dsh-boot-nexus/assets', route => route.fulfill({ json: library }))
    await context.route('**/dsh-boot-nexus/media/**', route => { if (waiters.length) waiters.shift()(route); else pending.push(route) })
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(fixture.url)
    await page.getByRole('tab', { name: '总览', exact: true }).waitFor()
    const png = Buffer.from(await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 20; canvas.height = 30; canvas.getContext('2d').fillRect(0, 0, 20, 30); return canvas.toDataURL('image/png').split(',')[1] }), 'base64')
    await page.getByRole('tab', { name: '素材库', exact: true }).click()
    const declared = page.locator('[data-asset-id="declared-video"]'), image = page.locator('[data-asset-id="declared-image"]'), unknown = page.locator('[data-asset-id="unknown-image"]')
    await declared.waitFor()
    assert.match(await declared.innerText(), /编码：AV1（容器声明）/, 'host declaration is visible before a decoder response')
    assert.match(await image.innerText(), /编码：PNG（图像头部声明）/)
    assert.match(await unknown.innerText(), /编码未知/)
    assert.doesNotMatch(await declared.innerText(), /编码未知/, 'probe state never overwrites a known declaration')
    const first = await take(), second = await take()
    for (const route of [first, second]) {
      const video = new URL(route.request().url()).pathname.endsWith('/declared-video')
      await route.fulfill({ body: video ? Buffer.from('not-an-mp4') : png, contentType: video ? 'video/mp4' : 'image/png' })
    }
    const third = await take(); await third.fulfill({ body: png, contentType: 'image/png' })
    await page.waitForFunction(() => {
      const text = id => document.querySelector('[data-asset-id="' + id + '"]')?.textContent || ''
      return text('declared-video').includes('读取或解码失败') && text('declared-image').includes('20 × 30') && text('unknown-image').includes('20 × 30')
    })
    assert.match(await declared.innerText(), /编码：AV1（容器声明）/, 'failed browser decode keeps the declaration')
    assert.doesNotMatch(await declared.innerText(), /编码未知/)
    assert.match(await image.innerText(), /编码：PNG（图像头部声明）/)
    assert.match(await unknown.innerText(), /编码未知/, 'successful decoding does not invent a missing declaration')
    assert.match(await declared.locator('.dbn-studio-asset-codec').getAttribute('title'), /不代表.*解码支持/)
    assert.equal(fixture.state.writes.length, 0)
    assert.deepEqual(errors, [])
  } finally { await context.close(); await browser.close(); await fixture.close() }
})
