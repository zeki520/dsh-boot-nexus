#!/usr/bin/env node
/**
 * Isolated real-browser verification for the registered unified plugin card.
 * No host GUI/session/profile is accessed. Only explicit assets are served.
 *
 * npm install --prefix test/helpers/unified-card --no-save --ignore-scripts --no-audit --no-fund react@18.3.1 react-dom@18.3.1 playwright@1.58.2
 * node scripts/verify-unified-card.mjs --self-test
 * node scripts/verify-unified-card.mjs --serve [--port 0]
 * node scripts/verify-unified-card.mjs [--interactions] [--channel msedge]
 *
 * --self-test verifies harness plumbing and a real React hook; it is not a
 * verdict on production code. Run the default mode only after source is green.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE = path.join(ROOT, 'test/helpers/unified-card');
const localRequire = createRequire(path.join(FIXTURE, 'package.json'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const ROUTE = '/dsh-boot-nexus';
const ENGINE = ROUTE + '/550c/fixture';
const MUSIC_PATH = 'F:\\测试夹具\\音乐 素材\\550C';
export const REQUIRED_CONTROLS = Object.freeze([
  '启动方式', 'suite 第一幕', '身份名称', '550C 片头档位', '550C 配色',
  'UEG 登录界面', 'UEG 用户名', '二维码内容', '导入身份照片', '导入 550C 音乐',
]);

function html(selftest) {
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Boot Nexus unified-card isolated fixture</title><link rel="icon" href="data:,">' +
    '<style>html{color-scheme:dark;background:#11151c;color:#ecedf1;font-family:Arial,"Microsoft YaHei",sans-serif}body{margin:0;padding:24px}main{max-width:1180px;margin:auto}h1{font-size:20px}p.fixture-note{color:#aab1c0;font-size:12px}#fixture-root{min-height:180px}</style>' +
    '<script defer src="/fixture/react.js"></script><script defer src="/fixture/react-dom.js"></script>' +
    '<script defer src="/fixture/bridge.js"></script>' +
    (selftest ? '' : '<script defer src="/fixture/plugin.js"></script>') +
    '<script defer src="/fixture/mount.js"></script></head><body><main>' +
    '<h1>Boot Nexus · isolated React verification</h1>' +
    '<p class="fixture-note">Independent loopback fixture · in-memory Host configuration · real React/ReactDOM and generated 550C engine</p>' +
    '<div id="fixture-root"></div></main></body></html>';
}

async function jsonBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > 4 * 1024 * 1024) throw new Error('Fixture body exceeds 4 MiB');
  }
  return body ? JSON.parse(body) : {};
}

export async function startUnifiedCardFixture({ port = 0, host = '127.0.0.1' } = {}) {
  if (host !== '127.0.0.1') throw new Error('Fixture must bind to loopback');
  const { DEFAULTS } = await import(pathToFileURL(path.join(ROOT, 'src/host/config.js')));
  const state = { config: clone(DEFAULTS), paths: { music: MUSIC_PATH }, writes: [], requests: [], failNextSave: false };
  const versions = {};
  for (const name of ['react', 'react-dom', 'playwright']) versions[name] = localRequire(name + '/package.json').version;
  const files = new Map([
    ['/fixture/react.js', path.join(path.dirname(localRequire.resolve('react/package.json')), 'umd/react.development.js')],
    ['/fixture/react-dom.js', path.join(path.dirname(localRequire.resolve('react-dom/package.json')), 'umd/react-dom.development.js')],
    ['/fixture/bridge.js', path.join(FIXTURE, 'browser-fixture.js')],
    ['/fixture/plugin.js', path.join(ROOT, 'src/client/index.js')],
    [ENGINE + '/engine.js', path.join(ROOT, 'lib/550c-engine.js')],
    [ENGINE + '/ueg/assets/jsqr.js', path.join(ROOT, 'assets/550c-upstream/preview/assets/jsqr.js')],
    [ENGINE + '/ueg/assets/qrcode-gen.js', path.join(ROOT, 'assets/550c-upstream/preview/assets/qrcode-gen.js')],
  ]);
  function payload() {
    return { version: 'unified-card-fixture', config: clone(state.config),
      media: { clips: [], savers: [] }, suiteConfig: {}, suiteTemplates: [], paths: clone(state.paths), warnings: [],
      engine550c: { base: ENGINE } };
  }
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    state.requests.push({ method: req.method, pathname: url.pathname });
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-content-type-options', 'nosniff');
    const send = (status, type, value) => { res.writeHead(status, { 'content-type': type }); res.end(value); };
    const json = (status, value) => send(status, 'application/json; charset=utf-8', JSON.stringify(value));
    try {
      if (url.pathname === '/' && req.method === 'GET') return send(200, 'text/html; charset=utf-8', html(url.searchParams.has('selftest')));
      if (url.pathname === '/fixture/mount.js') return send(200, 'text/javascript; charset=utf-8', 'window.__UNIFIED_CARD_FIXTURE__.mount();');
      if (url.pathname === '/fixture/meta') return json(200, { root: ROOT, dependencies: FIXTURE, versions, source: files.get('/fixture/plugin.js'), generatedEngine: files.get(ENGINE + '/engine.js'), fixtureOnly: true });
      if (url.pathname === '/fixture/state' && req.method === 'GET') return json(200, { config: state.config, writes: state.writes, requests: state.requests, failNextSave: state.failNextSave });
      if (url.pathname === '/fixture/fail-next-save' && req.method === 'POST') { state.failNextSave = true; return json(200, { armed: true }); }
      if (url.pathname === '/fixture/music-path' && req.method === 'POST') {
        const value = await jsonBody(req);
        state.paths = value.present === false ? {} : { music: MUSIC_PATH };
        return json(200, { paths: state.paths });
      }
      if (url.pathname === ROUTE + '/diag' && req.method === 'POST') { await jsonBody(req); return send(204, 'text/plain', ''); }
      if (url.pathname === ROUTE + '/config') {
        if (req.method === 'GET') return json(200, payload());
        if (req.method === 'POST') {
          const incoming = await jsonBody(req);
          if (state.failNextSave) { state.failNextSave = false; return json(503, { error: 'Injected unified-card fixture save failure' }); }
          if (!incoming.config || typeof incoming.config !== 'object') return json(400, { error: 'config object required' });
          state.config = clone(incoming.config);
          state.writes.push({ at: Date.now(), config: clone(state.config) });
          return json(200, payload());
        }
      }
      const target = files.get(url.pathname);
      if (target && req.method === 'GET') return send(200, 'text/javascript; charset=utf-8', await readFile(target));
      return json(404, { error: 'Not a fixture route', pathname: url.pathname });
    } catch (error) { return json(500, { error: error.message }); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); });
  return { url: 'http://' + host + ':' + server.address().port, state, versions,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())) };
}

async function browserEvidence(page) {
  return page.evaluate(() => {
    const s = window.__UNIFIED_CARD_FIXTURE__;
    return { ready: s && s.ready, reactVersion: s && s.reactVersion, reactDOMVersion: s && s.reactDOMVersion,
      slot: s && s.slot, registrations: s && s.registrations, errors: s && s.errors,
      consoleErrors: s && s.consoleErrors, previews: s && s.previews,
      editorReady: !!(window.__DBN_550C_EDITOR__ && typeof window.__DBN_550C_EDITOR__.active === 'function' && window.__DBN_550C_EDITOR__.active()),
      cards: document.querySelectorAll('.dbn-cfg').length,
      fallback: document.querySelector('.dbn-cfg-fallback')?.textContent || '',
      labels: Array.from(document.querySelectorAll('.dbn-cfg label')).map((label) => label.textContent.trim()),
      localStorage: Object.fromEntries(Object.keys(localStorage).sort().map((key) => [key, localStorage.getItem(key)])),
    };
  });
}

async function interactionChecks(page, url, checks, artifactDir) {
  const initial = await browserEvidence(page);
  const before = await (await page.request.get(url + '/fixture/state')).json();
  const mode = page.getByLabel('启动方式', { exact: true });
  const originalMode = await mode.inputValue();
  const nextMode = await mode.locator('option').evaluateAll((options, original) => options.find((option) => option.value !== original && !option.disabled)?.value, originalMode);
  assert.ok(nextMode, '启动方式 has another selectable value');
  await mode.selectOption(nextMode);
  const identity = page.getByLabel('身份名称', { exact: true });
  const originalIdentity = await identity.inputValue();
  const nextIdentity = 'Unified React Fixture';
  await identity.fill(nextIdentity);
  const nextUegUser = 'Unified 550C Fixture';
  await page.getByLabel('UEG 用户名', { exact: true }).fill(nextUegUser);
  const qrText = 'https://fixture.invalid/unified?身份=联合地球政府';
  await page.getByLabel('二维码内容', { exact: true }).fill(qrText);
  await page.getByRole('button', { name: '生成二维码', exact: true }).click();
  await page.getByText('已配置二维码，点击保存后生效。', { exact: true }).waitFor();
  const photoBytes = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 180;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#1177bb'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#ffcc33'; ctx.fillRect(100, 30, 120, 120);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByLabel('导入身份照片', { exact: true }).setInputFiles({ name: 'fixture-photo.png', mimeType: 'image/png', buffer: Buffer.from(photoBytes, 'base64') });
  await page.getByAltText('身份照片预览', { exact: true }).waitFor();
  await page.waitForFunction(() => { const img = document.querySelector('img[alt="身份照片预览"]'); return img?.complete && img.naturalWidth === 256 && img.naturalHeight === 256; });
  checks.push('Actual QR encoder generates Chinese content and actual Image/FileReader/canvas crops imported photo to 256x256 without persisting draft');
  const pending = await (await page.request.get(url + '/fixture/state')).json();
  assert.equal(pending.writes.length, before.writes.length, 'Edits stay staged until shared Save');
  assert.deepEqual((await browserEvidence(page)).localStorage, initial.localStorage, '550C storage stays staged until shared Save');
  const save = page.locator('.dbn-cfg-bar').getByRole('button', { name: '保存', exact: true });
  await save.click();
  await page.waitForFunction(async () => (await (await fetch('/fixture/state')).json()).writes.length > 0);
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.dbn-cfg-bar button')).some((button) => /已保存/.test(button.textContent)) || /已保存/.test(document.querySelector('.dbn-cfg')?.textContent || ''));
  const saved = await (await page.request.get(url + '/fixture/state')).json();
  const after = await browserEvidence(page);
  assert.equal(saved.config.boot.choice, nextMode, 'Shared Save persists original video/suite configuration');
  assert.equal(saved.config.extensions.suite.identity, nextIdentity, 'Shared Save persists original suite identity');
  assert.notDeepEqual(after.localStorage, initial.localStorage, 'Shared Save persists the 550C edit');
  const assets = await page.evaluate(async () => {
    const editor = window.__DBN_550C_EDITOR__.settings;
    const prefs = editor.read();
    const [size, encoded] = prefs.qrPayload.split(':'); const count = Number(size);
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    const scale = 8, quiet = 4;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = (count + quiet * 2) * scale;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = 'black';
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) { const index = y * count + x; if (bytes[index >> 3] & (1 << (7 - (index & 7)))) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale); }
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const decoded = await editor.decodeQr(new File([blob], 'fixture-qr.png', { type: 'image/png' }));
    const img = new Image(); img.src = prefs.photo; await img.decode();
    return { qrText: prefs.qrText, decoded, modules: count, encoderLoaded: typeof window.qrcode === 'function', decoderLoaded: typeof window.jsQR === 'function', photoWidth: img.naturalWidth, photoHeight: img.naturalHeight };
  });
  assert.equal(assets.qrText, qrText, 'Shared Save persists original Unicode QR text');
  assert.equal(assets.decoded, qrText, 'Real encoder and real jsQR decoder roundtrip Chinese content');
  assert.equal(assets.encoderLoaded, true); assert.equal(assets.decoderLoaded, true);
  assert.equal(assets.photoWidth, 256); assert.equal(assets.photoHeight, 256);
  checks.push('Saved QR matrix decodes back to exact Chinese text using real jsQR; saved photo is a real 256x256 image');
  await page.reload();
  await page.waitForFunction(() => window.__DBN_550C_EDITOR__?.active() && document.querySelector('.dbn-cfg'));
  await page.waitForFunction((name) => Array.from(document.querySelectorAll('input')).some((input) => input.value === name), nextIdentity);
  assert.equal(await page.getByLabel('身份名称', { exact: true }).inputValue(), nextIdentity, '550C identity survives real reload');
  assert.equal(await page.getByLabel('启动方式', { exact: true }).inputValue(), nextMode, 'Original settings survive real reload');
  assert.equal(await page.getByLabel('UEG 用户名', { exact: true }).inputValue(), nextUegUser, '550C username survives real reload');
  assert.equal(await page.getByLabel('二维码内容', { exact: true }).inputValue(), qrText, 'QR text survives reload');
  await page.waitForFunction(() => { const img = document.querySelector('img[alt="身份照片预览"]'); return img?.complete && img.naturalWidth === 256 && img.naturalHeight === 256; });
  const screenshotSaved = path.join(artifactDir, 'unified-card-saved.png');
  const screenshot550c = path.join(artifactDir, 'unified-card-550c.png');
  await page.screenshot({ path: screenshotSaved, fullPage: true });
  await page.locator('.dbn-cfg-sec').filter({ has: page.getByRole('heading', { name: '550C / UEG 原版配置', exact: true }) }).screenshot({ path: screenshot550c });
  checks.push('Shared save stages and persists original settings, 550C edits, QR text and photo across reload');
  const stable = await browserEvidence(page);
  await page.getByLabel('UEG 用户名', { exact: true }).fill('Uncommitted fixture failure');
  await page.request.post(url + '/fixture/fail-next-save');
  await page.locator('.dbn-cfg-bar').getByRole('button', { name: '保存', exact: true }).click();
  await page.getByText('Injected unified-card fixture save failure', { exact: false }).first().waitFor();
  assert.deepEqual((await browserEvidence(page)).localStorage, stable.localStorage, 'Failed host save leaves persisted 550C preferences unchanged');
  checks.push('Failed shared Save keeps 550C persisted preferences unchanged');
  return { originalMode, originalIdentity, nextMode, nextIdentity, nextUegUser, assets, screenshotSaved, screenshot550c };
}

// Production breaks caught here: wrong copied value, lost read-only attribute,
// missing success/fallback feedback, incomplete selection and accidental saves.
async function musicPathChecks(page, url, checks) {
  const field = page.getByLabel('550C 音乐目录', { exact: true });
  const button = page.getByRole('button', { name: '复制音乐路径', exact: true });
  const baseline = await (await page.request.get(url + '/fixture/state')).json();
  const initial = await browserEvidence(page);
  const storageWritesBefore = await page.evaluate(() => window.__UNIFIED_CLIPBOARD__.storageWrites.slice());
  assert.equal(await field.inputValue(), MUSIC_PATH, 'Music field displays exact Unicode Windows payload path');
  assert.equal(await field.evaluate((input) => input.readOnly), true, 'Music directory is read-only');
  assert.equal(await button.isEnabled(), true, 'Known music path enables copy');
  checks.push('Music directory is read-only and displays exact Unicode Windows path; copy is enabled');

  const invariant = async (name) => {
    const current = await (await page.request.get(url + '/fixture/state')).json();
    assert.deepEqual(current.writes, baseline.writes, name + ': no Host save');
    assert.deepEqual(current.config, baseline.config, name + ': Host config unchanged');
    assert.equal(current.requests.filter((request) => request.method === 'POST' && request.pathname === ROUTE + '/config').length,
      baseline.requests.filter((request) => request.method === 'POST' && request.pathname === ROUTE + '/config').length, name + ': no config POST');
    assert.deepEqual((await browserEvidence(page)).localStorage, initial.localStorage, name + ': 550C preferences unchanged');
    assert.deepEqual(await page.evaluate(() => window.__UNIFIED_CLIPBOARD__.storageWrites), storageWritesBefore, name + ': no local/session Storage mutation calls');
  };
  await button.click();
  await page.getByText('音乐路径已复制。', { exact: true }).waitFor();
  const copied = await page.evaluate(() => ({ attempts: window.__UNIFIED_CLIPBOARD__.attempts, writes: window.__UNIFIED_CLIPBOARD__.writes.slice() }));
  assert.deepEqual(copied, { attempts: 1, writes: [MUSIC_PATH] }, 'Production copy handler writes exact path once to isolated boundary');
  await invariant('Successful copy');
  checks.push('Copy reports success, writes exact Unicode path once and leaves Host/550C configuration untouched');

  const screenshot = path.join(ROOT, 'docs/screenshots/music-path-081.png');
  await mkdir(path.dirname(screenshot), { recursive: true });
  const musicSection = page.getByRole('region', { name: '550C 背景音乐', exact: true });
  await musicSection.screenshot({ path: screenshot });

  const fallbacks = [];
  for (const mode of ['reject', 'throw', 'missing', 'no-writeText']) {
    await page.evaluate((nextMode) => {
      window.__UNIFIED_CLIPBOARD__.mode = nextMode;
      const input = Array.from(document.querySelectorAll('input')).find((element) => element.readOnly && element.value === window.__UNIFIED_CLIPBOARD__.writes[0]);
      input.setSelectionRange(0, 0); input.blur();
    }, mode);
    await button.click();
    await page.getByText(/Ctrl\+C/).waitFor();
    const selection = await field.evaluate((input) => ({ active: document.activeElement === input, start: input.selectionStart, end: input.selectionEnd, value: input.value }));
    assert.deepEqual(selection, { active: true, start: 0, end: MUSIC_PATH.length, value: MUSIC_PATH }, mode + ': fallback focuses and selects the complete exact path');
    await invariant('Clipboard ' + mode);
    fallbacks.push({ mode, ...selection });
    checks.push('Clipboard ' + mode + ' selects full music path, prompts Ctrl+C and leaves Host/550C preferences untouched');
  }
  const boundary = await page.evaluate(() => ({ attempts: window.__UNIFIED_CLIPBOARD__.attempts, writes: window.__UNIFIED_CLIPBOARD__.writes.slice() }));
  assert.deepEqual(boundary, { attempts: 3, writes: [MUSIC_PATH] }, 'Only success and two failing writer branches invoke page-owned writeText; missing APIs do not');

  await page.request.post(url + '/fixture/music-path', { data: { present: false } });
  await page.reload();
  await field.waitFor();
  assert.equal(await field.inputValue(), '', 'Absent paths.music displays an empty path');
  assert.equal(await button.isDisabled(), true, 'Absent paths.music disables copy');
  await invariant('Absent paths.music');
  checks.push('Missing paths.music disables copy and leaves Host/550C configuration untouched');
  await page.request.post(url + '/fixture/music-path', { data: { present: true } });
  await page.reload();
  await field.waitFor();
  assert.equal(await field.inputValue(), MUSIC_PATH, 'Music path restores through actual payload reload');
  await invariant('Music path restored');
  const storageWritesAfter = await page.evaluate(() => window.__UNIFIED_CLIPBOARD__.storageWrites.slice());
  return { path: MUSIC_PATH, copied, fallbacks, boundary, storageWritesBefore, storageWritesAfter, screenshot, clipboard: 'Page-owned controllable boundary; operating-system clipboard never used', limitations: ['Host paths.music API represented by fixture payload', 'Native clipboard permission integration intentionally isolated; no full music playback'] };
}

// Actual file input -> FileReader/audio metadata -> native library -> real React UI.
async function musicTrackChecks(page, url, checks) {
  await page.reload(); // Discard the intentionally failed-save draft from interactionChecks.
  const section = page.getByRole('region', { name: '550C 背景音乐', exact: true });
  const fileInput = page.getByLabel('导入 550C 音乐', { exact: true });
  await fileInput.waitFor();
  const before = await (await page.request.get(url + '/fixture/state')).json();
  const read = () => page.evaluate(() => {
    const prefs = window.__DBN_550C_EDITOR__.settings.read();
    return { tracks: prefs.tracks.map(({ id, name, duration }) => ({ id, name, duration })), bgm: prefs.bgm, username: prefs.uegUsername };
  });
  const wav = (seconds) => {
    const samples = 8000 * seconds, bytes = samples * 2;
    const buffer = Buffer.alloc(44 + bytes);
    buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + bytes, 4); buffer.write('WAVEfmt ', 8);
    buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
    buffer.writeUInt32LE(8000, 24); buffer.writeUInt32LE(16000, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
    buffer.write('data', 36); buffer.writeUInt32LE(bytes, 40);
    return buffer;
  };
  for (const [index, seconds] of [18, 23].entries()) {
    await fileInput.setInputFiles({ name: '550C bgm1.wav', mimeType: 'audio/wav', buffer: wav(seconds) });
    await page.waitForFunction((count) => document.querySelectorAll('.dbn-cfg-track').length === count && !document.querySelector('input[type="file"][disabled]'), index + 1);
  }
  await page.evaluate(() => Promise.all(window.__UNIFIED_BLOB_PENDING__));
  const imported = await read();
  assert.equal(imported.tracks.length, 2);
  assert.notEqual(imported.tracks[0].id, imported.tracks[1].id, 'Same filename retains separate native storage identities');
  assert.deepEqual(imported.tracks.map(({ name }) => name), ['550C bgm1.wav', '550C bgm1.wav']);
  assert.deepEqual(imported.tracks.map(({ duration }) => Math.round(duration)), [18, 23], 'Real audio metadata is decoded');
  const first = page.getByRole('group', { name: '曲目 1', exact: true });
  const second = page.getByRole('group', { name: '曲目 2', exact: true });
  assert.equal(await first.getByRole('textbox', { name: '曲目 1', exact: true }).count(), 1);
  assert.equal(await second.getByRole('textbox', { name: '曲目 2', exact: true }).count(), 1);
  assert.equal(await section.getByText(/曲目名称|曲目操作/).count(), 0, 'Redundant two-row labels are gone');
  for (const { id } of imported.tracks) {
    assert.equal((await section.innerText()).includes(id), false, 'Internal IDs stay out of visible music text');
    assert.equal(await section.locator('[aria-label]').evaluateAll((nodes, trackId) => nodes.some((node) => node.getAttribute('aria-label').includes(trackId)), id), false, 'Accessible names do not expose internal IDs');
  }
  checks.push('Two same-name WAV files import through actual UI with separate IDs, decoded 18/23-second durations and compact accessible groups without leaked IDs');
  const stable = (await browserEvidence(page)).localStorage;
  const selection = page.getByLabel('550C 当前曲目', { exact: true });
  await selection.selectOption(imported.tracks[1].id);
  const editedName = '远航 · 穿越星海.wav';
  await second.getByRole('textbox').fill(editedName);
  assert.equal(await first.getByRole('textbox').inputValue(), '550C bgm1.wav', 'Editing duplicate second song does not change first');
  assert.deepEqual((await read()).tracks, imported.tracks, 'Names are staged until Save name');
  assert.equal((await read()).bgm.current, imported.bgm.current, 'Selecting a song stays staged');
  assert.deepEqual((await browserEvidence(page)).localStorage, stable, 'Editing and selecting perform no persisted writes');
  await second.getByRole('textbox').focus();
  await page.keyboard.press('Tab');
  assert.equal(await second.getByRole('button', { name: '保存曲目 2 的曲名', exact: true }).evaluate((button) => button === document.activeElement), true, 'Tab from song name reaches its Save name control');
  await page.keyboard.press('Tab');
  assert.equal(await second.getByRole('button', { name: '移除曲目 2', exact: true }).evaluate((button) => button === document.activeElement), true, 'Next Tab reaches matching Remove song control');
  checks.push('Editing the second duplicate changes only its draft; current selection and names stay staged without storage writes; keyboard focus follows name/save/remove');
  await second.getByRole('button', { name: '保存曲目 2 的曲名', exact: true }).click();
  await page.waitForFunction((name) => window.__DBN_550C_EDITOR__.settings.read().tracks[1]?.name === name, editedName);
  const renamed = await read();
  assert.deepEqual(renamed.tracks.map(({ id, name }) => ({ id, name })), [
    { id: imported.tracks[0].id, name: '550C bgm1.wav' }, { id: imported.tracks[1].id, name: editedName },
  ]);
  assert.equal(await selection.inputValue(), imported.tracks[1].id, 'Immediate library refresh preserves staged current selection');
  assert.equal(renamed.bgm.current, imported.bgm.current, 'Rename does not commit staged selection');
  checks.push('Save name immediately persists only the matching native track ID and preserves staged selection without committing preferences');

  const desktopScreenshot = path.join(ROOT, 'docs/screenshots/music-tracks-082.png');
  const narrowScreenshot = path.join(ROOT, 'docs/screenshots/music-tracks-082-narrow.png');
  await mkdir(path.dirname(desktopScreenshot), { recursive: true });
  await section.screenshot({ path: desktopScreenshot });
  const layouts = [];
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 1100 });
    // Stress native select sizing and input clipping with one long, unbroken name.
    await second.getByRole('textbox').fill('STARLIGHT_'.repeat(16) + '.wav');
    const layout = await section.evaluate((root) => {
      const bounds = root.getBoundingClientRect();
      const groups = Array.from(root.querySelectorAll('.dbn-cfg-track')).map((group) => {
        const box = group.getBoundingClientRect();
        return { width: box.width, scrollWidth: group.scrollWidth, clientWidth: group.clientWidth,
          controlsFit: Array.from(group.querySelectorAll('input,button')).every((control) => { const r = control.getBoundingClientRect(); return r.left >= box.left && r.right <= box.right + 1; }),
          touchTargets: Array.from(group.querySelectorAll('input,button')).every((control) => control.getBoundingClientRect().height >= 44) };
      });
      return { viewport: innerWidth, documentWidth: document.documentElement.scrollWidth, sectionWidth: bounds.width, groups };
    });
    assert.ok(layout.documentWidth <= width, width + 'px page has no horizontal overflow');
    assert.ok(layout.groups.every((group) => group.scrollWidth <= group.clientWidth + 1 && group.controlsFit && group.touchTargets), width + 'px music groups fit with 44px touch targets');
    layouts.push(layout);
    await second.getByRole('textbox').fill(editedName);
    if (width === 390) await section.screenshot({ path: narrowScreenshot });
  }
  checks.push('390px and 320px music groups fit without horizontal overflow even with a long unbroken song name; mobile controls are at least 44px tall');
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.reload();
  await first.waitFor();
  assert.equal(await first.getByRole('textbox').inputValue(), '550C bgm1.wav');
  assert.equal(await second.getByRole('textbox').inputValue(), editedName, 'Immediate rename survives real reload without top Save');
  assert.equal(await selection.inputValue(), imported.bgm.current, 'Unsaved current selection is discarded on reload');
  await selection.selectOption(imported.tracks[1].id);
  await second.getByRole('button', { name: '移除曲目 2', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.dbn-cfg-track').length === 1 && window.__DBN_550C_EDITOR__.settings.read().tracks.length === 1);
  assert.deepEqual((await read()).tracks.map(({ id, name }) => ({ id, name })), [{ id: imported.tracks[0].id, name: '550C bgm1.wav' }], 'Remove second keeps first identity and name');
  assert.equal(await selection.locator('option[value="' + imported.tracks[1].id + '"]').count(), 0);
  assert.equal(await selection.inputValue(), imported.bgm.current, 'Removing staged current track falls back to remaining track');
  await page.reload();
  await first.waitFor();
  assert.equal(await page.locator('.dbn-cfg-track').count(), 1, 'Removal survives real reload');
  assert.deepEqual((await (await page.request.get(url + '/fixture/state')).json()).writes, before.writes, 'Import, rename, selecting, and remove never implicitly call shared Host Save');
  checks.push('Immediate rename/removal survive real reload; removing second keeps first track and ordinary preferences are never implicitly saved');
  return { imported, renamed, layouts, desktopScreenshot, narrowScreenshot,
    limitations: ['Isolated real React/Edge with generated engine, not the installed host GUI', 'Real WAV metadata/import/storage; audible output and full splash playback not asserted'] };
}

export async function runUnifiedCardVerification({ selftest = false, interactions = false, port = 0, channel = 'msedge', artifactDir = path.join(FIXTURE, 'artifacts'), timeout = 20000 } = {}) {
  const fixture = await startUnifiedCardFixture({ port });
  const { chromium } = localRequire('playwright');
  const errors = [], expectedErrors = [], warnings = [], requestsFailed = [], externalRequests = [], checks = [];
  const blobLifecycle = new Map();
  const report = { mode: selftest ? 'harness-self-test' : 'unified-card-verification', startedAt: new Date().toISOString(), url: fixture.url,
    source: path.join(ROOT, 'src/client/index.js'), generatedEngine: path.join(ROOT, 'lib/550c-engine.js'),
    dependencies: { directory: FIXTURE, versions: fixture.versions }, browser: { channel, headless: true, isolatedContext: true },
    scope: 'Real registered plugins.bundle.config component, real React/ReactDOM and generated 550C settings engine; in-memory Host config and recording-only preview service; no host GUI/profile access',
    checks, errors, expectedErrors, warnings, requestsFailed, externalRequests, passed: false };
  await mkdir(artifactDir, { recursive: true });
  let browser, context, page;
  const screenshot = path.join(artifactDir, selftest ? 'harness-self-test.png' : 'unified-card.png');
  const reportPath = path.join(artifactDir, selftest ? 'harness-self-test.json' : 'unified-card-report.json');
  try {
    browser = await chromium.launch({ channel, headless: true });
    context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, reducedMotion: 'reduce', locale: 'zh-CN' });
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.protocol === 'data:' || url.origin === fixture.url) return route.continue();
      externalRequests.push(route.request().url());
      return route.abort('blockedbyclient');
    });
    // Observe real URL lifecycle; both native methods still run unchanged.
    await context.exposeBinding('__UNIFIED_RECORD_BLOB__', (_source, event) => {
      blobLifecycle.set(event.url, { ...blobLifecycle.get(event.url), ...event });
    });
    await context.addInitScript(() => {
      const pending = window.__UNIFIED_BLOB_PENDING__ = [];
      const record = (event) => pending.push(window.__UNIFIED_RECORD_BLOB__(event));
      const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
      URL.createObjectURL = function (blob) {
        const url = create.call(this, blob);
        record({ url, mime: blob.type, bytes: blob.size });
        return url;
      };
      URL.revokeObjectURL = function (url) {
        const result = revoke.call(this, url);
        record({ url: String(url), revoked: true });
        return result;
      };
    });
    // Replace only the external Clipboard API boundary before production loads.

    // These page-owned methods never delegate to the operating-system clipboard.
    await context.addInitScript(() => {
      const state = { mode: 'success', attempts: 0, writes: [], storageWrites: [] };
      window.__UNIFIED_CLIPBOARD__ = state;
      for (const method of ['setItem', 'removeItem', 'clear']) {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (...args) {
          state.storageWrites.push({ method, key: args.length ? String(args[0]) : null });
          return original.apply(this, args);
        };
      }
      Object.defineProperty(navigator, 'clipboard', { configurable: true, get() {
        if (state.mode === 'missing') return undefined;
        if (state.mode === 'no-writeText') return {};
        return { writeText(value) {
          state.attempts++;
          if (state.mode === 'throw') throw new Error('Injected synchronous clipboard failure');
          if (state.mode === 'reject') return Promise.reject(new Error('Injected clipboard rejection'));
          state.writes.push(value); return Promise.resolve();
        } };
      } });
    });
    page = await context.newPage();
    page.setDefaultTimeout(timeout);
    page.on('pageerror', (error) => errors.push({ type: 'pageerror', message: error.message, stack: error.stack }));
    page.on('console', (message) => {
      if (message.type() === 'error') {
        const row = { type: 'console', message: message.text(), location: message.location() };
        const injected503 = interactions && row.location.url === fixture.url + ROUTE + '/config' && /^Failed to load resource: the server responded with a status of 503/.test(row.message);
        (injected503 ? expectedErrors : errors).push(row);
      } else if (message.type() === 'warning') warnings.push(message.text());
    });
    page.on('requestfailed', (request) => requestsFailed.push({ url: request.url(), error: request.failure()?.errorText, resourceType: request.resourceType() }));
    await page.goto(fixture.url + (selftest ? '/?selftest=1' : '/'), { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__UNIFIED_CARD_FIXTURE__?.ready);
    assert.equal(await page.evaluate(() => React.version), fixture.versions.react, 'Actual npm React loaded');
    assert.equal(await page.evaluate(() => ReactDOM.version), fixture.versions['react-dom'], 'Actual npm ReactDOM loaded');
    checks.push('Real React and ReactDOM ' + fixture.versions.react + ' loaded in isolated Edge');
    if (selftest) {
      await page.getByRole('button', { name: 'React hooks: 0', exact: true }).click();
      await page.getByRole('button', { name: 'React hooks: 1', exact: true }).waitFor();
      checks.push('Real React useState updates the ReactDOM-mounted DOM on click');
    } else {
      await page.locator('.dbn-cfg').waitFor();
      await page.waitForFunction(() => window.__DBN_550C_EDITOR__?.active() === true);
      const evidence = await browserEvidence(page);
      assert.deepEqual(evidence.slot, { name: 'plugins.bundle.config', key: 'dsh-boot-nexus', component: 'BootNexusEntry' });
      assert.equal(evidence.cards, 1, 'Exactly one unified .dbn-cfg surface');
      assert.equal(evidence.fallback, '', 'React error boundary fallback absent');
      assert.deepEqual(evidence.registrations.map((entry) => entry.name).sort(), ['plugins.bundle.config', 'plugins.item'], 'No separate Settings registry surface');
      checks.push('No settings.* registrations: only original plugins.item and plugins.bundle.config');
      report.layout = await page.evaluate(() => {
        const root = document.querySelector('.dbn-cfg'); const rect = root.getBoundingClientRect();
        return { viewportWidth: innerWidth, documentWidth: document.documentElement.scrollWidth, cardWidth: rect.width, cardHeight: rect.height, rootScrollWidth: root.scrollWidth, rootClientWidth: root.clientWidth, horizontalOverflow: document.documentElement.scrollWidth > innerWidth };
      });
      assert.equal(report.layout.horizontalOverflow, false, 'Desktop card has no horizontal page overflow');
      for (const text of REQUIRED_CONTROLS) {
        const control = page.getByLabel(text, { exact: true });
        assert.equal(await control.count(), 1, 'Exactly one associated control for ' + text);
        assert.ok(await control.evaluate((element) => !!element.closest('.dbn-cfg')), text + ' belongs to unified surface');
      }
      checks.push('Registered plugins.bundle.config BootNexusEntry renders exactly one BootNexusCard');
      checks.push('Original video/suite controls and all required 550C controls share the same .dbn-cfg surface');
      assert.equal(await page.locator('.dbn-cfg-bar').getByRole('button', { name: '保存', exact: true }).count(), 1, 'One shared Save control');
      checks.push('Real generated 550C editor is active; unified surface has one shared Save');
      if (interactions) {
        report.musicPath = await musicPathChecks(page, fixture.url, checks);
        report.interactions = await interactionChecks(page, fixture.url, checks, artifactDir);
        report.musicTracks = await musicTrackChecks(page, fixture.url, checks);
      }
    }
    report.evidence = await browserEvidence(page);
    assert.deepEqual(report.evidence.errors, [], 'No window errors/unhandled rejections');
    assert.deepEqual(report.evidence.consoleErrors, [], 'No React/browser console errors');
    assert.deepEqual(errors, [], 'No Playwright page/console errors');
    report.blobLifecycle = Array.from(blobLifecycle.values());
    report.expectedMediaReleases = requestsFailed.filter((request) => {
      const blob = blobLifecycle.get(request.url);
      return interactions && report.musicTracks && request.error === 'net::ERR_ABORTED' && request.resourceType === 'media' &&
        request.url.startsWith('blob:' + fixture.url + '/') && blob?.revoked === true && blob.mime === 'audio/wav' && blob.bytes > 0;
    });
    if (report.musicTracks) {
      assert.equal(report.blobLifecycle.filter((blob) => blob.mime === 'audio/wav' && blob.revoked).length, 2, 'Both real WAV metadata probes release their Blob URLs');
      assert.ok(report.expectedMediaReleases.length <= 2, 'At most one expected cancellation per imported probe');
    }
    assert.deepEqual(requestsFailed.filter((request) => !report.expectedMediaReleases.includes(request)), [], 'No unexpected failed asset requests');
    assert.deepEqual(externalRequests, [], 'No unexpected external resource requests');
    checks.push('No page errors, unhandled rejections, console errors, unexpected failed or external requests; metadata probe cancellations match observed revoked audio Blob URLs');
    report.passed = true;
  } catch (error) {
    report.failure = { message: error.message, stack: error.stack };
    if (page) { try { report.evidence = await browserEvidence(page); } catch {} }
  } finally {
    if (page) { try { await page.screenshot({ path: screenshot, fullPage: true }); report.screenshot = screenshot; } catch (error) { report.screenshotError = error.message; } }
    report.fixtureWrites = fixture.state.writes;
    report.fixtureRequests = fixture.state.requests;
    report.finishedAt = new Date().toISOString();
    if (context) await context.close();
    if (browser) await browser.close();
    await fixture.close();
    report.cleanup = { contextClosed: !context || context.pages().length === 0, browserClosed: !browser || !browser.isConnected(), fixtureClosed: true };
    await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
  }
  return { ...report, reportPath };
}

async function main(args) {
  const value = (name, fallback) => { const index = args.indexOf(name); return index < 0 ? fallback : args[index + 1]; };
  if (args.includes('--help')) { console.log('Usage: node scripts/verify-unified-card.mjs [--self-test | --serve] [--interactions] [--port N] [--channel msedge] [--artifacts PATH]'); return; }
  const port = Number(value('--port', 0));
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid --port');
  if (args.includes('--serve')) {
    const fixture = await startUnifiedCardFixture({ port });
    console.log(JSON.stringify({ status: 'serving', url: fixture.url, meta: fixture.url + '/fixture/meta', selftest: fixture.url + '/?selftest=1', versions: fixture.versions, sourceVerification: 'deferred' }));
    const stop = async () => { await fixture.close(); process.exit(0); };
    process.once('SIGINT', stop); process.once('SIGTERM', stop);
    return;
  }
  const result = await runUnifiedCardVerification({ selftest: args.includes('--self-test'), interactions: args.includes('--interactions'), port, channel: value('--channel', 'msedge'), artifactDir: path.resolve(value('--artifacts', path.join(FIXTURE, 'artifacts'))) });
  console.log(JSON.stringify({ passed: result.passed, mode: result.mode, checks: result.checks, failure: result.failure?.message, reportPath: result.reportPath, screenshot: result.screenshot }, null, 2));
  if (!result.passed) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
