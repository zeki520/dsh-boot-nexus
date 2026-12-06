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
const lockName = 'nexus-550c-music-v1:dsh-550c-boot:bgm:index'

// This ordering makes the UI's pre-write read stale while B is already ahead of A in the real WebLock queue.
test('host rejection restores the lock-held before snapshot after B commits ahead of UI writer A', { timeout: 30000 }, async t => {
  const fixture = await startUnifiedCardFixture()
  const browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1180, height: 1000 } })
  const errors = []
  let releaseHost, sawHostPost, page, posts = 0
  const hostGate = new Promise(resolve => { releaseHost = resolve })
  const hostPost = new Promise(resolve => { sawHostPost = resolve })
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.url ? route.continue() : route.abort())
    await context.route('**/engine.js*', route => route.fulfill({ contentType: 'application/javascript', body: factory }))
    await context.route('**/dsh-boot-nexus/config', async route => {
      if (route.request().method() !== 'POST') return route.continue()
      posts++
      sawHostPost(true)
      await hostGate
      return route.fulfill({ status: 409, json: { error: 'real host revision conflict' } })
    })
    page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(fixture.url)
    await page.waitForFunction(() => window.__DBN_550C_EDITOR__?.active())
    await page.evaluate(() => {
      const settings = window.__DBN_550C_EDITOR__.settings, original = settings.write
      const deepFrozen = value => !value || typeof value !== 'object' || (Object.isFrozen(value) && Object.values(value).every(deepFrozen))
      settings.write = (input, options) => original(input, options).then(result => {
        if (!Object.prototype.hasOwnProperty.call(window, '__A_RECEIPT_BEFORE__')) {
          window.__A_RECEIPT_BEFORE__ = result.receipt?.before === undefined ? null : JSON.stringify(result.receipt.before)
          window.__A_RECEIPT_FROZEN__ = Object.isFrozen(result.receipt) && deepFrozen(result.receipt.before)
        }
        return result
      })
    })
    const waitForQueue = async (expected, timeoutMs = 5000) => {
      const deadline = Date.now() + timeoutMs
      do {
        const matched = await page.evaluate(async ({ expected, name }) => {
          const state = await navigator.locks.query()
          const held = state.held.filter(lock => lock.name === name).length
          const pending = state.pending.filter(lock => lock.name === name).length
          return held === 1 && pending === expected
        }, { expected, name: lockName })
        if (matched) return true
        if (Date.now() >= deadline) return false
        await new Promise(resolve => setTimeout(resolve, 20))
      } while (true)
    }
    assert.equal(await waitForQueue(0, 100), false, 'zero pending without the held WebLock must fail')
    await page.evaluate(name => {
      window.__WRITER_B__ = window.__DBN_550C_FACTORY__(window.React, { mode: 'settings', base: '/fixture/550c', storage: localStorage })
      window.__LOCK_HOLDER__ = navigator.locks.request(name, { mode: 'exclusive' }, () => {
        window.__LOCK_HELD__ = true
        return new Promise(resolve => { window.__RELEASE_LOCK__ = resolve })
      })
    }, lockName)
    assert.equal(await waitForQueue(0), true, 'the named exclusive WebLock is actually held')
    assert.equal(await waitForQueue(999, 100), false, 'an impossible queue count must fail while the lock is held')
    const initial = await page.evaluate(() => window.__DBN_550C_EDITOR__.settings.read())

    await page.evaluate(() => {
      window.__B_WRITE__ = window.__WRITER_B__.settings.write({ user: 'Writer B', bgm: { enabled: true, volume: 0.25 } }).then(value => {
        window.__B_ACCEPTED__ = JSON.stringify(value)
        return { ok: true }
      }, error => ({ ok: false, message: error.message }))
    })
    assert.equal(await waitForQueue(1), true, 'B is the first pending writer')

    await page.getByRole('tab', { name: '身份与品牌', exact: true }).click()
    await page.getByLabel('UEG 用户名', { exact: true }).fill('Writer A')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    assert.equal(await waitForQueue(2), true, 'B and UI writer A are both pending behind the held lock')
    assert.deepEqual(await page.evaluate(() => window.__DBN_550C_EDITOR__.settings.read()), initial, 'B and A are queued while the lock-held storage is still the original snapshot')

    await page.evaluate(async () => { window.__RELEASE_LOCK__(); await window.__LOCK_HOLDER__ })
    const bResult = await page.evaluate(() => window.__B_WRITE__)
    assert.deepEqual(bResult, { ok: true }, 'B commits first')
    const expectedB = await page.evaluate(() => JSON.parse(window.__B_ACCEPTED__))
    assert.equal(expectedB.user, 'Writer B')
    assert.equal(expectedB.bgm.enabled, true)
    assert.equal(expectedB.bgm.volume, 0.25)
    assert.equal(await Promise.race([hostPost, new Promise(resolve => setTimeout(() => resolve(false), 5000))]), true, 'A commits and reaches the host after B')
    assert.equal(posts, 1)

    releaseHost()
    await page.getByRole('alert').filter({ hasText: '配置已在其他窗口更新' }).waitFor({ timeout: 5000 })
    const actual = await page.evaluate(() => window.__DBN_550C_EDITOR__.settings.read())
    assert.deepEqual(actual, expectedB, 'host rejection compensation restores B’s actual pre-A state, not UI’s stale pre-lock read')
    const receiptBefore = await page.evaluate(() => window.__A_RECEIPT_BEFORE__)
    assert.ok(receiptBefore, 'A write receipt exposes a lock-held before snapshot')
    assert.deepEqual(JSON.parse(receiptBefore), expectedB, 'receipt.before is the state read inside A’s lock')
    assert.equal(await page.evaluate(() => window.__A_RECEIPT_FROZEN__), true, 'receipt snapshot is deeply immutable')
    assert.equal(await page.getByLabel('UEG 用户名', { exact: true }).inputValue(), 'Writer A', 'rejected UI draft stays available')
    assert.equal(fixture.state.writes.length, 0)
    assert.deepEqual(errors, [])
    await page.evaluate(() => window.__WRITER_B__.dispose())
  } catch (error) {
    t.diagnostic(JSON.stringify({ posts, errors, locks: page ? await page.evaluate(() => navigator.locks.query()).catch(failure => ({ error: failure.message })) : null, alerts: page ? await page.getByRole('alert').allTextContents().catch(() => []) : [] }))
    throw error
  } finally {
    releaseHost()
    if (page) await page.evaluate(() => { window.__RELEASE_LOCK__?.(); window.__WRITER_B__?.dispose() }).catch(() => {})
    await context.close()
    await browser.close()
    await fixture.close()
  }
})
