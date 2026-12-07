import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { compileFunction } from 'node:vm'

const FLOOR = '>=0.2.2-rc.1'
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const root = process.env.DSH_INSTALLED_ROOT
const hostTest = root ? test : test.skip
const gateRows = [
  ['0.2.2-rc.0', false],
  ['0.2.2-rc.1', true],
  ['0.2.2-rc.2', true],
  ['0.2.2-rc.3', true],
  ['0.2.2-rc.4', true],
  ['0.2.2-rc.5', true],
  ['0.2.2', true],
  ['0.2.2-rc.6', true],
  ['0.2.3-alpha.0', true],
  ['0.3.0-alpha.0', true],
  ['1.0.0-rc.1', true],
]

const hostManifest = () => ({ name: manifest.name, version: manifest.version, engines: { dsh: FLOOR } })
const moduleFile = name => join(root, 'node_modules', '@deepseek-ai', name, 'lib', 'index.js')
let boot
let parseMarketIndex
let marketCompatibility
if (root) {
  boot = await import(pathToFileURL(moduleFile('dsh-app-boot')).href)
  ;({ parseMarketIndex } = await import(pathToFileURL(moduleFile('dsh-plugin-market-index')).href))
  // The adapter is private. Instrument its verbatim installed source; the dependency
  // is the real exported host evaluator. No replacement SemVer implementation is used.
  const source = await readFile(moduleFile('dsh-plugin-market'), 'utf8')
  const start = source.indexOf('function compatibilityOf(name, version, exemptions, runtimeVersion) {')
  assert.notEqual(start, -1, 'installed market adapter exists at the audited seam')
  const end = source.indexOf('\n//#endregion', start)
  assert.notEqual(end, -1, 'installed market adapter has a complete source boundary')
  marketCompatibility = compileFunction(source.slice(start, end) + '\nreturn compatibilityOf', ['evaluatePluginCompatibility'])(boot.evaluatePluginCompatibility)
}

// This synthetic format-1 fixture checks the host protocol. Nexus is currently a
// GitHub-only tarball entry; the official index builder skips it when npm is null.
// Passing here does not claim a live Nexus listing or metadata propagation.
function marketFixture(versionEngines = { dsh: FLOOR }) {
  return {
    format: 1,
    title: 'Nexus compatibility fixture',
    plugins: [{
      name: manifest.name,
      versions: [{ version: manifest.version, publishTimestamp: 0, source: { type: 'npm' }, engines: versionEngines }],
    }],
  }
}

function marketVersion(fixture) {
  return parseMarketIndex(fixture, 'https://fixture.invalid/plugins.json').plugins[0].versions[0]
}

test('package declares the tested rc.1 admission floor', () => {
  assert.equal(manifest.engines?.dsh, FLOOR)
})

hostTest('the unmodified installed host reports rc.5', () => {
  assert.equal(boot.getDshRuntimeVersion(), '0.2.2-rc.5')
  assert.equal(boot.evaluatePluginCompatibility(hostManifest()), undefined)
})

hostTest('real installed host evaluator separates rc.0 from rc.1 through rc.5 and stable', t => {
  for (const [runtimeVersion, expected] of gateRows) {
    const issue = boot.evaluatePluginCompatibility(hostManifest(), {}, runtimeVersion)
    assert.equal(issue === undefined, expected, runtimeVersion)
    if (!expected) {
      assert.deepEqual(issue.requirements, { 'engines.dsh': FLOOR })
      assert.equal(issue.exempted, false)
    }
    t.diagnostic(JSON.stringify({ runtimeVersion, compatible: issue === undefined }))
  }
})

hostTest('an engines.dsh declaration takes precedence over legacy DSH peers', () => {
  const candidate = { ...hostManifest(), peerDependencies: { '@deepseek-ai/dsh-client-ui': '<0.0.1' } }
  assert.equal(boot.evaluatePluginCompatibility(candidate, {}, '0.2.2-rc.5'), undefined)
})

hostTest('the previous missing declaration admits rc.0 and is not an rc.1 floor', () => {
  const previous = { name: manifest.name, version: '0.9.1', engines: { node: '>=22.19.0' }, peerDependencies: { '@deepseek-ai/schemastery': '^3.18.0' } }
  assert.equal(boot.evaluatePluginCompatibility(previous, {}, '0.2.2-rc.0'), undefined)
})

hostTest('real format-1 parser and market adapter preserve the per-version floor', () => {
  const version = marketVersion(marketFixture())
  assert.deepEqual(version.engines, { dsh: FLOOR })
  for (const [runtimeVersion, expected] of gateRows) {
    const result = marketCompatibility(manifest.name, version, {}, runtimeVersion)
    assert.equal(result.compatible, expected, runtimeVersion)
    if (!expected) {
      assert.deepEqual(result.requirements, { 'engines.dsh': FLOOR })
      assert.equal(result.exempted, false)
    }
  }
})

hostTest('engines placed at index or plugin level are discarded and do not gate market admission', () => {
  const fixture = marketFixture(undefined)
  delete fixture.plugins[0].versions[0].engines
  fixture.engines = { dsh: FLOOR }
  fixture.plugins[0].engines = { dsh: FLOOR }
  const version = marketVersion(fixture)
  assert.deepEqual(version.engines, {})
  assert.equal(marketCompatibility(manifest.name, version, {}, '0.2.2-rc.0').compatible, true)
})

hostTest('real format-1 parser rejects workspace and malformed DSH ranges', () => {
  for (const dsh of ['workspace:^', 'not-a-version-range']) {
    assert.throws(() => marketVersion(marketFixture({ dsh })), /must not be a workspace: range|must be a SemVer range/)
  }
})
