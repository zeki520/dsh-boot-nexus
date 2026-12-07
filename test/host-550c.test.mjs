import test from 'node:test'
import assert from 'node:assert/strict'
import { stat, writeFile, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { createIsolatedHost, verifyHost550c } from '../scripts/verify-host-550c.mjs'

test('real installed Cordis/WebServer/Connection serve Nexus 550c and own its lifecycle', { timeout: 90000 }, async (t) => {
  const previousHome = process.env.DSH_HOME
  const host = await createIsolatedHost()
  t.after(() => host.close())
  const shell = await (await host.request('/')).text()
  for (const id of ['fixture-splash', 'fixture-ueg', 'fixture-skip', 'fixture-diagnostics']) {
    assert.ok(shell.includes('id="' + id + '"'), 'served fixture exposes ' + id)
  }
  assert.ok(shell.includes("document.addEventListener('DOMContentLoaded', start"), 'fixture sends real client-ready after DOM readiness')
  const config = await host.json('/dsh-boot-nexus/config')
  assert.equal(config.paths.music, join(host.home, 'startup-music'))
  assert.equal((await stat(config.paths.music)).isDirectory(), true)
  const customMusic = join(config.paths.music, 'user-track.mp3')
  await writeFile(customMusic, 'user music must survive plugin reapply')
  const report = await verifyHost550c(host)
  assert.equal(await readFile(customMusic, 'utf8'), 'user music must survive plugin reapply')
  assert.equal(report.scope, 'installed-service-composition')
  assert.equal(report.hostVersion, host.hostVersion)
  assert.equal(report.checks.every(check => check.status === 'pass'), true)
  assert.ok(report.checks.some(check => check.name === 'identity-failure'))
  assert.ok(report.checks.some(check => check.name === 'dispose-and-reapply'))
  assert.ok(report.checks.some(check => check.name === '550c-assets-and-range'))
  assert.deepEqual(report.savedChoices, ['550c', 'clip', 'suite', 'random-all'])
  assert.equal(report.coreModified, false)
  assert.equal(report.currentProfileModified, false)
  assert.equal(report.desktopVisualAcceptance, 'not-run')
  await host.close()
  assert.equal(process.env.DSH_HOME, previousHome, 'fixture restores the caller home')
  await assert.rejects(stat(host.home), { code: 'ENOENT' })
  await assert.rejects(host.request('/'), /fetch failed/, 'root disposal closes the real listener')
})

test('an occupied optional music path preserves the existing file and keeps Nexus serving', { timeout: 90000 }, async (t) => {
  const host = await createIsolatedHost()
  t.after(() => host.close())
  const musicPath = join(host.home, 'startup-music')
  await host.disposeNexus()
  await rm(musicPath, { recursive: true })
  await writeFile(musicPath, 'existing user file')
  await host.reapplyNexus()
  const config = await host.json('/dsh-boot-nexus/config')
  assert.equal(config.paths.music, undefined)
  assert.ok(config.warnings.some(warning => warning.includes('startup-music') && warning.includes('EEXIST')))
  assert.equal(await readFile(musicPath, 'utf8'), 'existing user file')
  assert.equal((await host.request('/dsh-boot-nexus/boot.js')).status, 200)
})
