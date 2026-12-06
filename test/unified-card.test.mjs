import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import { DEFAULTS } from '../src/host/config.js'
import { CONFIG_SCHEMA } from '../src/shared/config-schema.js'
import { resolveAudioMix } from '../src/shared/audio-mix.js'
import { createFakeDom } from './helpers/fake-dom.mjs'

const source = await readFile(new URL('../src/client/index.js', import.meta.url), 'utf8')
const copy = value => JSON.parse(JSON.stringify(value))
async function flush() { for (let i = 0; i < 50; i++) await Promise.resolve() }
function cardFixture({ failPost = false, deferPost = null, musicPath = 'C:\\Fixture\\startup-music', tracks = [], config = copy(DEFAULTS), schema = { fields: { 'boot.holdMs': { type: 'number', min: 0, max: 120000, section: 'playback' } } }, postStatus = 500, recovery = {}, library = null, capabilities = library ? { mediaImport: true } : {}, assetError = '', jsonFailure = false, postBodyFailure = false, failTransport = false } = {}) {
  const env = createFakeDom(), entries = [], effects = [], requests = [], writes = []
  env.doc.head = env.doc.createElement('head')
  env.doc.documentElement.appendChild(env.doc.head)
  env.win.location.href = 'http://fixture/'
  env.win.dispatchEvent = event => { for (const listener of env.win._listeners.get(event.type) || []) listener(event); return true }
  let prefs = { mode: 'full', scheme: 'amber', login: 'off', voice: 'male', autoplay: 'on', speed: 'normal', user: 'Original', photo: '', qrText: '', qrPayload: '', card: { en: '', post: '', level: '', issuer: '', valid: '', scope: '', bio: '' }, bgm: { enabled: false, volume: 0.6, fade: 1500, current: '' }, tracks: copy(tracks) }
  let revision = 0
  const editorSettings = { defaults: () => ({ ...copy(prefs), user: 'Default user', bgm: { enabled: false, volume: 0.6, fade: 1500, current: '' } }), validate: value => copy(value), read: () => copy(prefs), write(value, options = {}) { if (options.expectedRevision !== undefined && options.expectedRevision !== revision) throw new Error('revision conflict'); const before = copy(prefs); writes.push(copy(value)); prefs = copy(value); const result = copy(prefs); Object.defineProperty(result, 'receipt', { value: { revision: ++revision, before }, enumerable: false }); return result }, stopMusic() { return true }, makeQr: async text => ({ text, payload: '21:fixture' }) }
  const states = [], refs = [], effectDeps = [], mountedCleanups = [], pendingEffects = []
  let cursor = 0
  const React = {
    createElement(type, props, ...children) { return { type, props: { ...(props || {}), children: children.flat(Infinity) } } },
    cloneElement(el, props) { return { ...el, props: { ...el.props, ...props } } },
    useState(initial) { const i = cursor++; if (!(i in states)) states[i] = typeof initial === 'function' ? initial() : initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value }] },
    useRef(initial) { const i = cursor++; return refs[i] ||= { current: initial } },
    useEffect(fn, deps) { const i = cursor++; if (!effectDeps[i] || deps.some((d, j) => d !== effectDeps[i][j])) { effectDeps[i] = deps; pendingEffects.push(() => { mountedCleanups[i]?.(); mountedCleanups[i] = fn() }) } },
  }
  const body = { version: '0.8.0', digest: 'baseline-digest', defaults: copy(DEFAULTS), schema: copy(schema), capabilities: copy(capabilities), recovery, config: copy(config), media: { clips: [], savers: [] }, suiteConfig: {}, suiteTemplates: [], paths: { music: musicPath }, warnings: [], engine550c: { base: '/dsh-boot-nexus/550c/token' } }
  const fetch = async (url, opts = {}) => {
    requests.push({ url, opts })
    if (url === '/dsh-boot-nexus/assets' || url === '/dsh-boot-nexus/assets/rescan') return { ok: !assetError, status: assetError ? 503 : 200, json: async () => assetError ? { error: assetError } : copy(library || { clips: [], savers: [], limits: {}, warnings: [] }) }
    if (url.startsWith('/dsh-boot-nexus/assets/import?')) return { ok: !assetError, status: assetError ? 422 : 201, json: async () => assetError ? { error: assetError } : { ok: true, duplicate: false, asset: { id: 'new-asset' }, library: copy(library) } }
    const post = opts.method === 'POST'
    if (post && deferPost) await deferPost
    if (post && url === '/dsh-boot-nexus/config' && failTransport) throw new Error('connection lost after send')
    return { ok: !(post && failPost), status: post && failPost ? postStatus : 200, json: async () => { if (post && jsonFailure) throw new Error('response JSON failed'); const result = post && failPost ? { error: 'disk write failed' } : post ? { ...body, config: JSON.parse(opts.body).config } : copy(body); if (post && postBodyFailure) Object.defineProperty(result, 'config', { get() { throw new Error('UI body getter failed') } }); return result } }
  }
  env.win.fetch = fetch
  let factory
  env.win.__ModuleLoader__ = { load(entry) { factory = entry.factory } }
  env.win.__BOOT_NEXUS__ = { clientReady() {}, preview(options) { requests.push({ preview: options }); return Promise.resolve({ started: true }) }, dispose() {} }
  env.win.__DBN_PREVIEW__ = async options => { requests.push({ ephemeralPreview: copy(options) }); return { started: true } }
  env.win.__DBN_550C_FACTORY__ = () => ({ settings: editorSettings, installSettings() {}, dispose() {} })
  const append = env.doc.head.appendChild.bind(env.doc.head)
  env.doc.head.appendChild = el => { append(el); if (el.tagName === 'SCRIPT') Promise.resolve().then(() => el.onload?.()); return el }
  const ctx = { slots: { inject(name, fn) { return fn() }, register(options, component) { entries.push({ options, component }); return () => {} } }, get() { return this.slots }, effect(fn) { const clean = fn(); effects.push(clean); return clean }, inject(names, fn) { return fn(ctx) } }
  const CustomEvent = class { constructor(type, options = {}) { this.type = type; this.detail = options.detail } }
  vm.runInNewContext(source, { window: env.win, document: env.doc, fetch, AbortController, CustomEvent, FileReader: class {}, console })
  factory(() => React).apply(ctx)
  const entry = entries.find(e => e.options.name === 'plugins.bundle.config')
  const Component = entry.component({ runtime: React, view: 'page' }).type
  function render() { cursor = 0; const tree = Component(); while (pendingEffects.length) pendingEffects.shift()(); return tree }
  function dispose() { for (const clean of mountedCleanups) clean?.(); for (const clean of effects.reverse()) clean?.() }
  return { ...env, requests, writes, render, dispose, prefs: () => copy(prefs), settings: editorSettings }
}
function nodes(tree) { if (!tree || typeof tree !== 'object') return []; return [tree, ...(tree.props?.children || []).flatMap(nodes)] }
function text(tree) { if (tree?.type === 'style') return ''; if (typeof tree === 'string' || typeof tree === 'number') return String(tree); return (tree?.props?.children || []).map(text).join('') }
function control(tree, label) { const all = nodes(tree); const l = all.find(n => n.type === 'label' && text(n) === label); assert.ok(l, 'missing control: ' + label); return all.find(n => n.props.id === l.props.htmlFor) }
function button(tree, label) { const result = nodes(tree).find(n => n.type === 'button' && text(n) === label); assert.ok(result, 'missing button: ' + label); return result }
async function loaded(env) { env.render(); await flush(); return env.render() }



test('async save waits for the true writer result before host POST and coalesces rapid saves', async () => {
  const env = cardFixture(); let resolveWrite; const original = env.settings.write; let calls = 0
  try {
    let tree = await loaded(env); control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Awaited user' } }); tree = env.render()
    env.settings.write = value => { calls++; return new Promise(resolve => { resolveWrite = () => resolve(original(value)) }) }
    const submit = button(tree, '保存').props.onClick; const pending = submit(); await flush(); await submit(); await flush()
    assert.equal(calls, 1); assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
    assert.doesNotMatch(text(env.render()), /已保存/); resolveWrite(); await pending
    assert.equal(env.prefs().user, 'Awaited user'); assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 1)
    assert.match(text(env.render()), /已保存/)
  } finally { env.dispose() }
})

for (const failure of ['write rejected', 'write timeout']) test('async save retains the draft and skips host on ' + failure, async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env); control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Keep draft' } }); tree = env.render()
    env.settings.write = async () => { throw new Error(failure) }
    await button(tree, '保存').props.onClick(); await flush()
    assert.equal(env.prefs().user, 'Original'); assert.equal(control(env.render(), 'UEG 用户名').props.value, 'Keep draft')
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
    assert.match(text(env.render()), new RegExp(failure)); assert.doesNotMatch(text(env.render()), /已保存/)
  } finally { env.dispose() }
})

test('async host failure waits for rollback and reports its rejected Promise before releasing save', async () => {
  const env = cardFixture({ failPost: true }); let rejectRollback; const original = env.settings.write; let calls = 0
  try {
    let tree = await loaded(env); control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Keep failed draft' } }); tree = env.render()
    env.settings.write = value => ++calls === 1 ? Promise.resolve(original(value)) : new Promise((resolve, reject) => { rejectRollback = reject })
    let done = false; const pending = button(tree, '保存').props.onClick().then(value => { done = true; return value }); await flush()
    assert.equal(calls, 2); assert.equal(done, false, 'a pending rollback remains part of the save operation')
    rejectRollback(new Error('rollback promise failed')); await pending; await flush()
    assert.match(text(env.render()), /disk write failed/); assert.match(text(env.render()), /rollback promise failed/)
    assert.equal(control(env.render(), 'UEG 用户名').props.value, 'Keep failed draft'); assert.doesNotMatch(text(env.render()), /已保存/)
  } finally { env.dispose() }
})



for (const mode of ['jsonFailure', 'postBodyFailure']) test('async host success never compensates after ' + mode, async () => {
  const env = cardFixture({ [mode]: true })
  try { let tree = await loaded(env); control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Committed before UI failed' } }); await button(env.render(), '保存').props.onClick()
    assert.equal(env.writes.length, 1); assert.equal(env.prefs().user, 'Committed before UI failed'); assert.match(text(env.render()), /主机已接受配置/)
  } finally { env.dispose() }
})

test('async host transport uncertainty preserves the known native commit and reports an unknown host result', async () => {
  const env = cardFixture({ failTransport: true })
  try { let tree = await loaded(env); control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Native accepted' } }); await button(env.render(), '保存').props.onClick()
    assert.equal(env.writes.length, 1); assert.equal(env.prefs().user, 'Native accepted'); assert.match(text(env.render()), /主机保存结果未知/)
  } finally { env.dispose() }
})

for (const mode of ['snapshot-missing', 'write-unknown', 'committed-snapshot-unreadable']) test('async native ' + mode + ' preserves the draft and exposes partial state without a blind rollback', async () => {
  const env = cardFixture(), original = env.settings.write
  try { let tree = await loaded(env); control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Result needs checking' } })
    env.settings.write = async value => { original(value); if (mode === 'write-unknown') throw Object.assign(new Error('readback unknown'), { unknown: true }); if (mode === 'committed-snapshot-unreadable') throw Object.assign(new Error('snapshot read failed'), { unknown: true, committed: true }) }
    await button(env.render(), '保存').props.onClick(); assert.equal(env.writes.length, 1); assert.equal(env.prefs().user, 'Result needs checking'); assert.equal(control(env.render(), 'UEG 用户名').props.value, 'Result needs checking'); assert.match(text(env.render()), /核对/)
    if (mode === 'committed-snapshot-unreadable') { assert.match(text(env.render()), /本机配置已提交/); assert.match(text(env.render()), /主机尚未提交/) }
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
  } finally { env.dispose() }
})

test('music UI reports retained raw, unknown quota, legacy restriction and explicit cleanup retry', async () => {
  const env = cardFixture(), usage = { rawBytes: 3774480, rawLimit: 3774464, remainingRawBytes: 0, overLimit: true, unknownRaw: false, corrupt: false, cleanupPending: 1, physicalUtf8Bytes: 5033000, physicalUtf16Bytes: 10066000, quotaBytes: null }
  env.settings.musicStorage = () => copy(usage)
  let cleanup = 0; env.settings.write = async value => { assert.deepEqual(copy(value), {}); cleanup++; usage.cleanupPending = 0; return env.settings.read() }
  try { let tree = await loaded(env), summary = nodes(tree).find(n => n.props['data-music-storage'])
    assert.ok(summary); assert.match(text(summary), /3774480/); assert.match(text(summary), /3774464/); assert.match(text(summary), /超限/); assert.match(text(summary), /UTF-8/); assert.match(text(summary), /UTF-16/); assert.match(text(summary), /配额未知/); assert.match(text(summary), /旧版/)
    await button(tree, '重试曲库清理').props.onClick(); assert.equal(cleanup, 1); assert.equal(nodes(env.render()).some(n => n.type === 'button' && text(n) === '重试曲库清理'), false)
    usage.unknownRaw = true; tree = env.render(); summary = nodes(tree).find(n => n.props['data-music-storage']); assert.match(text(summary), /容量未知/); assert.match(text(summary), /部分快照/)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
  } finally { env.dispose() }
})

test('one Nexus card renders video, suite, 550C, UEG, and asset controls in its original field style', async () => {
  const env = cardFixture()
  try {
    const tree = await loaded(env)
    for (const label of ['启动方式', 'suite 第一幕', '身份名称', '550C 片头档位', '550C 配色', 'UEG 登录界面', 'UEG 用户名', '二维码内容', '导入身份照片', '导入 550C 音乐']) assert.ok(control(tree, label))
    assert.match(control(tree, '550C 配色').props.className, /dbn-cfg-select/)
    assert.match(control(tree, 'UEG 用户名').props.className, /dbn-cfg-input/)
    assert.doesNotMatch(text(tree), /设置 → 550C/)
  } finally { env.dispose() }
})

test('550C preferences stay staged until the shared top save succeeds', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Unified User' } })
    assert.equal(env.prefs().user, 'Original')
    assert.equal(env.writes.length, 0)
    tree = env.render()
    await button(tree, '保存').props.onClick()
    await flush()
    assert.equal(env.prefs().user, 'Unified User')
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 1)
    assert.match(text(env.render()), /已保存/)
  } finally { env.dispose() }
})

test('failed host save restores previous 550C preferences and displays the failure', async () => {
  const env = cardFixture({ failPost: true })
  try {
    let tree = await loaded(env)
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Unsaved User' } })
    tree = env.render()
    await button(tree, '保存').props.onClick()
    await flush()
    assert.equal(env.prefs().user, 'Original')
    assert.match(text(env.render()), /disk write failed/)
    assert.doesNotMatch(text(env.render()), /已保存。下次启动/)
  } finally { env.dispose() }
})

test('generating a QR payload updates only the draft until save', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    control(tree, '二维码内容').props.onChange({ target: { value: 'https://example.test/卡片' } })
    tree = env.render()
    await button(tree, '生成二维码').props.onClick()
    await flush()
    assert.equal(env.prefs().qrPayload, '')
    tree = env.render()
    await button(tree, '保存').props.onClick()
    await flush()
    assert.equal(env.prefs().qrPayload, '21:fixture')
  } finally { env.dispose() }
})

test('selecting UEG closes the 550C splash and selecting splash closes UEG in the same draft', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    control(tree, 'UEG 登录界面').props.onChange({ target: { value: 'ueg' } })
    tree = env.render()
    assert.equal(control(tree, '550C 片头档位').props.value, 'off')
    control(tree, '550C 片头档位').props.onChange({ target: { value: 'full' } })
    tree = env.render()
    assert.equal(control(tree, 'UEG 登录界面').props.value, 'off')
    assert.equal(env.writes.length, 0)
  } finally { env.dispose() }
})

test('first music import reflects original enabled/current defaults without losing staged identity', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Still staged' } })
    env.settings.importMusic = async () => {
      const next = env.settings.read()
      next.tracks = [{ id: 'song', name: 'Song', duration: 2, bytes: 24 }]
      next.bgm.enabled = true; next.bgm.current = 'song'
      env.settings.write(next)
      return next.tracks[0]
    }
    tree = env.render()
    await control(tree, '导入 550C 音乐').props.onChange({ target: { files: [{ type: 'audio/wav' }], value: 'song.wav' } })
    tree = env.render()
    assert.equal(control(tree, 'UEG 用户名').props.value, 'Still staged')
    assert.equal(control(tree, '启用 550C 音乐').props.checked, true)
    assert.equal(control(tree, '550C 当前曲目').props.value, 'song')
  } finally { env.dispose() }
})

// Catches internal IDs leaking into labels and ordinals replacing data identity.
test('music rows use readable ordinals while edits and selection retain track IDs', async () => {
  const env = cardFixture({ tracks: [
    { id: 'tmx9xtr184bdli4', name: '同名曲目.mp3', duration: 18, bytes: 42 },
    { id: 'opaque-second-id', name: '同名曲目.mp3', duration: 23, bytes: 64 },
  ] })
  try {
    let tree = await loaded(env)
    assert.doesNotMatch(text(tree), /tmx9xtr184bdli4|opaque-second-id/)
    assert.equal(control(tree, '曲目 1').props.value, '同名曲目.mp3')
    assert.equal(control(tree, '曲目 2').props.value, '同名曲目.mp3')
    const groups = nodes(tree).filter(n => n.props.role === 'group' && /^曲目 \d+$/.test(n.props['aria-label'] || ''))
    assert.equal(groups.length, 2, 'Each song is one compact labelled group')
    for (const [index, group] of groups.entries()) {
      assert.equal(group.props['aria-label'], '曲目 ' + (index + 1))
      assert.equal(nodes(group).filter(n => n.type === 'input').length, 1)
      assert.equal(nodes(group).filter(n => n.type === 'button').length, 2)
      const input = nodes(group).find(n => n.type === 'input')
      assert.ok(nodes(group).some(n => n.props.id === input.props['aria-describedby'] && /秒/.test(text(n))))
      assert.equal(button(group, '保存曲名').props['aria-label'], '保存曲目 ' + (index + 1) + ' 的曲名')
      assert.equal(button(group, '移除曲目').props['aria-label'], '移除曲目 ' + (index + 1))
    }
    assert.doesNotMatch(text(tree), /曲目操作/)
    assert.equal(new Set(nodes(tree).filter(n => n.type === 'label').map(n => n.props.htmlFor)).size,
      nodes(tree).filter(n => n.type === 'label').length, 'Associated field IDs remain unique')
    control(tree, '曲目 2').props.onChange({ target: { value: '第二首 · 远航' } })
    tree = env.render()
    assert.equal(control(tree, '曲目 1').props.value, '同名曲目.mp3')
    assert.equal(control(tree, '曲目 2').props.value, '第二首 · 远航')
    const select = control(tree, '550C 当前曲目')
    const options = nodes(select).filter(n => n.type === 'option')
    assert.deepEqual(options.slice(1).map(n => n.props.value), ['tmx9xtr184bdli4', 'opaque-second-id'])
    assert.equal(text(options[2]), '第二首 · 远航')
    select.props.onChange({ target: { value: 'opaque-second-id' } })
    assert.equal(control(env.render(), '550C 当前曲目').props.value, 'opaque-second-id')
    assert.equal(env.writes.length, 0, 'Typing names and selecting music remain staged')
  } finally { env.dispose() }
})

test('music directory copies the exact host path without saving preferences', async () => {
  const env = cardFixture({ musicPath: 'D:\\Music 库\\startup-music' })
  try {
    let copied = ''
    env.win.navigator = { clipboard: { writeText: async value => { copied = value } } }
    const tree = await loaded(env)
    const input = control(tree, '550C 音乐目录')
    assert.equal(input.props.value, 'D:\\Music 库\\startup-music')
    assert.equal(input.props.readOnly, true)
    await button(tree, '复制音乐路径').props.onClick()
    assert.equal(copied, input.props.value)
    assert.match(text(env.render()), /已复制/)
    assert.equal(env.writes.length, 0)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
  } finally { env.dispose() }
})

test('denied clipboard selects the path for manual copy without claiming success', async () => {
  const env = cardFixture()
  try {
    env.win.navigator = { clipboard: { writeText: async () => { throw new Error('clipboard denied') } } }
    let selected = false
    const tree = await loaded(env)
    control(tree, '550C 音乐目录').props.ref.current = { focus() {}, select() { selected = true } }
    await button(tree, '复制音乐路径').props.onClick()
    assert.equal(selected, true)
    assert.match(text(env.render()), /Ctrl\+C/)
    assert.doesNotMatch(text(env.render()), /路径已复制/)
  } finally { env.dispose() }
})

// Catches stale saved banners and stale save responses overwriting newer drafts.
test('editing a saved ordinary field immediately restores unsaved status', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    await button(tree, '保存').props.onClick()
    tree = env.render()
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '3210' } })
    tree = env.render()
    assert.match(text(tree), /未保存/)
    assert.doesNotMatch(text(tree), /已保存。下次启动/)
  } finally { env.dispose() }
})

test('saving sends a CAS digest and rebases later host and identity edits', async () => {
  let resolvePost
  const env = cardFixture({ deferPost: new Promise(resolve => { resolvePost = resolve }) })
  try {
    let tree = await loaded(env)
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '3000' } })
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Saved identity' } })
    tree = env.render()
    const saving = button(tree, '保存').props.onClick()
    await flush()
    tree = env.render()
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '6543' } })
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Later identity' } })
    const request = env.requests.find(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST')
    assert.equal(JSON.parse(request.opts.body).expectedDigest, 'baseline-digest')
    resolvePost()
    await saving
    tree = env.render()
    assert.equal(control(tree, '停留时间 (ms)').props.value, 6543)
    assert.equal(control(tree, 'UEG 用户名').props.value, 'Later identity')
    assert.equal(env.prefs().user, 'Saved identity')
    assert.match(text(tree), /未保存/)
  } finally { resolvePost(); env.dispose() }
})

test('preview consumes unsaved host and browser drafts without any config write or navigation', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '6789' } })
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Only preview' } })
    tree = env.render()
    await button(tree, '预览').props.onClick()
    const call = env.requests.find(r => r.ephemeralPreview)?.ephemeralPreview
    assert.ok(call, 'the temporary runtime entry is used')
    assert.equal(call.config.boot.holdMs, 6789)
    assert.equal(call.engineSettings.user, 'Only preview')
    assert.equal(call.ephemeral, true)
    assert.equal(env.writes.length, 0)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
    assert.equal(env.win.location.href, 'http://fixture/')
    assert.match(text(env.render()), /未保存/)
  } finally { env.dispose() }
})

// Catches hidden panels losing drafts, resetting native fields, and keyboard auto-activation.
test('eight manually activated sections keep host and identity drafts and stable field IDs', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    const tabs = nodes(tree).filter(n => n.props.role === 'tab')
    assert.equal(tabs.length, 8)
    assert.equal(nodes(tree).filter(n => n.props.role === 'tabpanel' && !n.props.hidden).length, 1)
    button(tree, '播放与编排').props.onClick()
    tree = env.render()
    const id = control(tree, '停留时间 (ms)').props.id
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '4567' } })
    button(env.render(), '身份与品牌').props.onClick()
    tree = env.render()
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Across tabs' } })
    button(env.render(), '播放与编排').props.onClick()
    tree = env.render()
    assert.equal(control(tree, '停留时间 (ms)').props.value, 4567)
    assert.equal(control(tree, '停留时间 (ms)').props.id, id)
    const before = nodes(tree).find(n => n.props.role === 'tab' && n.props['aria-selected'] === true)
    before.props.onKeyDown({ key: 'ArrowRight', preventDefault() {} })
    tree = env.render()
    assert.equal(nodes(tree).find(n => n.props.role === 'tab' && n.props['aria-selected'] === true).props.id, before.props.id)
    assert.equal(control(tree, 'UEG 用户名').props.value, 'Across tabs')
    assert.equal(env.writes.length, 0)
  } finally { env.dispose() }
})

test('undo and module reset edit only their draft and preserve unknown and legacy data', async () => {
  const config = copy(DEFAULTS)
  config.boot.holdMs = 7777
  config.boot.futureOption = 'keep'
  config.legacy = { suite: { identity: 'Legacy identity' }, unknownLegacy: 42 }
  const env = cardFixture({ config })
  try {
    let tree = await loaded(env)
    button(tree, '播放与编排').props.onClick()
    tree = env.render()
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '9876' } })
    await button(env.render(), '撤销').props.onClick()
    tree = env.render()
    assert.equal(control(tree, '停留时间 (ms)').props.value, 7777)
    await button(tree, '重置本区').props.onClick()
    tree = env.render()
    assert.equal(control(tree, '停留时间 (ms)').props.value, DEFAULTS.boot.holdMs)
    await button(tree, '保存').props.onClick()
    const saved = JSON.parse(env.requests.find(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').opts.body).config
    assert.equal(saved.boot.futureOption, 'keep')
    assert.equal(saved.legacy.unknownLegacy, 42)
    assert.equal(saved.legacy.suite.identity, 'Legacy identity')
  } finally { env.dispose() }
})

test('validation blocks saves and previews and exposes a focusable field issue', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '-1' } })
    tree = env.render()
    await button(tree, '保存').props.onClick()
    await button(env.render(), '预览').props.onClick()
    tree = env.render()
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
    assert.equal(env.requests.filter(r => r.ephemeralPreview).length, 0)
    const issue = nodes(tree).find(n => n.type === 'button' && n.props['data-issue-path'] === 'boot.holdMs')
    assert.ok(issue)
    issue.props.onClick()
    tree = env.render()
    assert.equal(nodes(tree).find(n => n.props.role === 'tabpanel' && !n.props.hidden).props.id.endsWith('playback'), true)
    assert.equal(control(tree, '停留时间 (ms)').props['aria-invalid'], true)
  } finally { env.dispose() }
})

test('CAS conflict restores browser settings and retains editable host and identity drafts', async () => {
  const env = cardFixture({ failPost: true, postStatus: 409 })
  try {
    let tree = await loaded(env)
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Conflict draft' } })
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '7890' } })
    await button(env.render(), '保存').props.onClick()
    tree = env.render()
    assert.equal(env.prefs().user, 'Original')
    assert.equal(control(tree, 'UEG 用户名').props.value, 'Conflict draft')
    assert.equal(control(tree, '停留时间 (ms)').props.value, 7890)
    assert.match(text(tree), /其他窗口更新/)
  } finally { env.dispose() }
})

test('configuration export includes only the host draft and import stays staged with unknown data intact', async () => {
  const config = copy(DEFAULTS)
  config.boot.futureOption = 'keep'
  config.extensions = { futureEngine: { token: 'opaque' } }
  const env = cardFixture({ config })
  try {
    let tree = await loaded(env)
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Private identity' } })
    control(env.render(), '停留时间 (ms)').props.onChange({ target: { value: '4321' } })
    await button(env.render(), '导出配置').props.onClick()
    tree = env.render()
    const exported = JSON.parse(control(tree, '导出配置内容').props.value)
    assert.equal(exported.format, 'nexus-studio-config/v1')
    assert.equal(exported.config.boot.holdMs, 4321)
    assert.equal(exported.config.boot.futureOption, 'keep')
    assert.doesNotMatch(JSON.stringify(exported), /Private identity|qrPayload|tracks/)
    const file = { size: 64, text: async () => JSON.stringify({ format: 'nexus-studio-config/v1', config: { boot: { holdMs: 8765 } } }) }
    await control(tree, '导入配置文件').props.onChange({ target: { files: [file], value: 'test.json' } })
    tree = env.render()
    assert.equal(control(tree, '停留时间 (ms)').props.value, 8765)
    assert.equal(control(tree, 'UEG 用户名').props.value, 'Private identity')
    await button(tree, '导出配置').props.onClick()
    const imported = JSON.parse(control(env.render(), '导出配置内容').props.value)
    assert.deepEqual(imported.config.extensions.futureEngine, { token: 'opaque' })
    assert.equal(imported.config.boot.futureOption, 'keep')
    assert.equal(env.writes.length, 0)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
  } finally { env.dispose() }
})

test('invalid imported field leaves the existing draft unchanged', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '7654' } })
    const file = { size: 64, text: async () => '{"boot":{"holdMs":-1}}' }
    await control(env.render(), '导入配置文件').props.onChange({ target: { files: [file], value: 'bad.json' } })
    tree = env.render()
    assert.equal(control(tree, '停留时间 (ms)').props.value, 7654)
    assert.match(text(tree), /导入.*校验/)
    assert.equal(env.writes.length, 0)
  } finally { env.dispose() }
})

test('global reset keeps media exclusions legacy unknown extensions and music library', async () => {
  const config = copy(DEFAULTS)
  config.boot.holdMs = 9876
  config.boot.futureOption = 'keep'
  config.media.disabledClips = ['clip-9']
  config.legacy = { suite: { identity: 'legacy' } }
  config.extensions = { suite: { identity: 'override', futureSuite: 42 }, futureEngine: true }
  const env = cardFixture({ config, tracks: [{ id: 'song', name: 'Kept song', duration: 8, bytes: 100 }] })
  try {
    const tree = await loaded(env)
    await button(tree, '重置全部草稿').props.onClick()
    await button(env.render(), '导出配置').props.onClick()
    const result = JSON.parse(control(env.render(), '导出配置内容').props.value).config
    assert.equal(result.boot.holdMs, DEFAULTS.boot.holdMs)
    assert.equal(result.boot.futureOption, 'keep')
    assert.deepEqual(result.media.disabledClips, ['clip-9'])
    assert.deepEqual(result.legacy, config.legacy)
    assert.equal(result.extensions.suite.futureSuite, 42)
    assert.equal(result.extensions.futureEngine, true)
    assert.equal(control(env.render(), '曲目 1').props.value, 'Kept song')
    assert.equal(env.writes.length, 0)
  } finally { env.dispose() }
})

test('music deletion requires an in-card confirmation and keeps staged identity on save', async () => {
  const env = cardFixture({ tracks: [{ id: 'song', name: 'Song', duration: 4, bytes: 20 }] })
  try {
    let removed = 0
    env.settings.removeMusic = async () => { removed++; const next = env.settings.read(); next.tracks = []; env.settings.write(next); return true }
    let tree = await loaded(env)
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Keep identity' } })
    await button(env.render(), '移除曲目').props.onClick()
    tree = env.render()
    assert.equal(removed, 0)
    assert.ok(nodes(tree).find(n => n.props.role === 'alertdialog'))
    await button(tree, '确认移除').props.onClick()
    tree = env.render()
    assert.equal(removed, 1)
    assert.equal(nodes(tree).some(n => n.props['aria-label'] === '曲目 1'), false)
    await button(tree, '保存').props.onClick()
    assert.equal(env.prefs().tracks.length, 0)
    assert.equal(env.prefs().user, 'Keep identity')
  } finally { env.dispose() }
})

test('recovery-blocked configuration exposes its reason and never writes either store', async () => {
  const env = cardFixture({ recovery: { blocked: true, readError: 'backup unavailable' } })
  try {
    let tree = await loaded(env)
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Kept local draft' } })
    await button(env.render(), '保存').props.onClick()
    tree = env.render()
    assert.equal(env.writes.length, 0)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
    assert.equal(button(tree, '保存').props['aria-disabled'], 'true')
    assert.match(text(tree), /backup unavailable/)
  } finally { env.dispose() }
})

test('reread keeps the replaced local draft available through undo', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    control(tree, '停留时间 (ms)').props.onChange({ target: { value: '8765' } })
    await button(env.render(), '重新读取').props.onClick()
    await flush()
    tree = env.render()
    assert.equal(control(tree, '停留时间 (ms)').props.value, DEFAULTS.boot.holdMs)
    await button(tree, '撤销').props.onClick()
    assert.equal(control(env.render(), '停留时间 (ms)').props.value, 8765)
  } finally { env.dispose() }
})

test('identity preview and overview reflect the unsaved draft without duplicating editors', async () => {
  const env = cardFixture()
  try {
    let tree = await loaded(env)
    control(tree, 'UEG 用户名').props.onChange({ target: { value: 'Draft astronaut' } })
    control(env.render(), '启动方式').props.onChange({ target: { value: '550c' } })
    tree = env.render()
    const preview = nodes(tree).find(n => n.props['aria-label'] === '身份卡草稿预览')
    const overview = nodes(tree).find(n => n.props['data-overview'] === true)
    assert.ok(preview); assert.ok(overview)
    assert.match(text(preview), /Draft astronaut/)
    assert.match(text(overview), /550C/)
    assert.equal(nodes(tree).filter(n => n.type === 'label' && text(n) === 'UEG 用户名').length, 1)
    assert.equal(env.writes.length, 0)
  } finally { env.dispose() }
})

test('old host payload never advertises a guessed music directory', async () => {
  const env = cardFixture({ musicPath: '' })
  try {
    const tree = await loaded(env)
    assert.equal(control(tree, '550C 音乐目录').props.value, '')
    assert.equal(button(tree, '复制音乐路径').props.disabled, true)
  } finally { env.dispose() }
})

const assetLibrary = () => ({ ok: true, clips: [
  { id: 'clip-one', name: 'Alpha.mp4', pool: 'clips', kind: 'video', mime: 'video/mp4', size: 1024, modifiedAt: 100, status: 'available', url: '/dsh-boot-nexus/media/token/clip-one' },
  { id: 'clip-two', name: 'Beta.png', pool: 'clips', kind: 'image', mime: 'image/png', size: 2048, modifiedAt: 200, status: 'available', url: '/dsh-boot-nexus/media/token/clip-two', duplicateOf: 'clip-one' },
  { id: 'clip-missing', name: 'Gone.mov', pool: 'clips', kind: 'video', mime: 'video/quicktime', size: 99, modifiedAt: 30, status: 'missing', url: '' },
], savers: [{ id: 'saver-one', name: 'Gamma.webp', pool: 'savers', kind: 'image', mime: 'image/webp', size: 4096, modifiedAt: 300, status: 'available', url: '/dsh-boot-nexus/media/token/saver-one' }], limits: { fileBytes: 10240, poolFiles: 500, totalBytes: 4294967296 }, totals: { files: 4, bytes: 7267 }, warnings: ['fixture warning'], generation: 7 })
function assetRows(tree) { return nodes(tree).filter(n => n.props['data-asset-id']) }

test('asset center fetches on demand and filters, sorts and lists actual metadata', async () => {
  const env = cardFixture({ library: assetLibrary() })
  try {
    let tree = await loaded(env)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/assets').length, 0)
    button(tree, '素材库').props.onClick(); env.render(); await flush(); tree = env.render()
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/assets').length, 1)
    assert.equal(assetRows(tree).length, 4)
    assert.match(text(tree), /fixture warning/); assert.match(text(tree), /缺失/); assert.match(text(tree), /重复/)
    control(tree, '素材搜索').props.onChange({ target: { value: 'Beta' } }); tree = env.render()
    assert.deepEqual(assetRows(tree).map(n => n.props['data-asset-id']), ['clip-two'])
    control(tree, '素材搜索').props.onChange({ target: { value: '' } })
    control(env.render(), '素材类型').props.onChange({ target: { value: 'image' } })
    control(env.render(), '素材排序').props.onChange({ target: { value: 'size-desc' } })
    control(env.render(), '素材视图').props.onChange({ target: { value: 'list' } }); tree = env.render()
    assert.deepEqual(assetRows(tree).map(n => n.props['data-asset-id']), ['saver-one', 'clip-two'])
    assert.equal(nodes(tree).find(n => n.props['data-asset-view']).props['data-asset-view'], 'list')
    assert.equal(env.writes.length, 0)
  } finally { env.dispose() }
})

test('asset selection and batch enable remain staged with stable host IDs', async () => {
  const config = copy(DEFAULTS); config.media.disabledClips = ['old-hidden']
  const env = cardFixture({ library: assetLibrary(), config })
  try {
    let tree = await loaded(env); button(tree, '素材库').props.onClick(); env.render(); await flush(); tree = env.render()
    nodes(tree).find(n => n.props['aria-label'] === '选择素材 Alpha.mp4').props.onChange({ target: { checked: true } })
    nodes(env.render()).find(n => n.props['aria-label'] === '选择素材 Gamma.webp').props.onChange({ target: { checked: true } })
    await button(env.render(), '批量停用').props.onClick()
    assert.equal(env.writes.length, 0)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
    await button(env.render(), '保存').props.onClick()
    const result = JSON.parse(env.requests.find(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').opts.body).config
    assert.deepEqual(result.media.disabledClips.sort(), ['clip-one', 'old-hidden'])
    assert.deepEqual(result.media.disabledSavers, ['saver-one'])
  } finally { env.dispose() }
})

test('asset import uses raw File and actual target limits without committing preferences', async () => {
  const library = assetLibrary(), env = cardFixture({ library })
  try {
    let tree = await loaded(env); button(tree, '素材库').props.onClick(); env.render(); await flush(); tree = env.render()
    control(tree, '导入目标').props.onChange({ target: { value: 'savers' } })
    const file = { name: 'New image.png', size: 9000, type: 'image/png' }
    await control(env.render(), '导入片头或屏保').props.onChange({ target: { files: [file], value: 'fixture' } })
    const request = env.requests.find(r => r.url?.startsWith('/dsh-boot-nexus/assets/import?'))
    assert.ok(request); assert.match(request.url, /pool=savers&name=New%20image.png/)
    assert.equal(request.opts.body, file); assert.equal(request.opts.headers['content-type'], 'application/octet-stream')
    assert.equal(env.writes.length, 0)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
    assert.match(text(env.render()), /已导入/)
    await control(env.render(), '导入片头或屏保').props.onChange({ target: { files: [{ name: 'Huge.mp4', size: 10241 }], value: 'fixture' } })
    assert.equal(env.requests.filter(r => r.url?.startsWith('/dsh-boot-nexus/assets/import?')).length, 1)
    assert.match(text(env.render()), /单文件上限/)
  } finally { env.dispose() }
})

test('asset rescan keeps disabled draft and unavailable capabilities disable import explicitly', async () => {
  const library = assetLibrary(), env = cardFixture({ library, capabilities: {} })
  try {
    let tree = await loaded(env); button(tree, '素材库').props.onClick(); env.render(); await flush(); tree = env.render()
    assert.equal(control(tree, '导入片头或屏保').props.disabled, true)
    assert.match(text(tree), /宿主未开放素材导入/)
    await button(tree, '重新扫描目录').props.onClick()
    assert.ok(env.requests.find(r => r.url === '/dsh-boot-nexus/assets/rescan' && r.opts?.method === 'POST'))
    assert.match(text(env.render()), /扫描完成/)
  } finally { env.dispose() }
})

test('audio mixer renders declared schema fields once in the audio zone and stages ratios without native changes', async () => {
  const env = cardFixture({ schema: CONFIG_SCHEMA })
  try {
    let tree = await loaded(env)
    for (const [label, path] of [['总音量倍率', 'audio.masterVolume'], ['全局静音', 'audio.muted'], ['视频音量倍率', 'audio.videoVolume'], ['Suite 音量倍率', 'audio.suiteVolume'], ['音乐音量倍率', 'audio.musicVolume'], ['语音音量倍率', 'audio.voiceVolume'], ['音效音量倍率', 'audio.effectsVolume']]) {
      const field = nodes(tree).find(n => n.props['data-field-path'] === path && n.props['data-zone'])
      assert.equal(field?.props['data-zone'], 'audio', path)
      assert.equal(nodes(tree).filter(n => n.type === 'label' && text(n) === label).length, 1)
    }
    control(tree, '总音量倍率').props.onChange({ target: { value: '0.5' } })
    control(env.render(), '音乐音量倍率').props.onChange({ target: { value: '0.4' } })
    control(env.render(), '语音音量倍率').props.onChange({ target: { value: '0.25' } })
    assert.equal(env.writes.length, 0)
    assert.equal(env.prefs().bgm.volume, 0.6)
    await button(env.render(), '预览').props.onClick()
    const request = env.requests.find(r => r.ephemeralPreview).ephemeralPreview
    assert.equal(request.config.audio.masterVolume, 0.5)
    assert.equal(request.config.audio.musicVolume, 0.4)
    assert.equal(env.writes.length, 0)
    assert.match(text(env.render()), /原版.*音量.*倍率/)
  } finally { env.dispose() }
})

test('all declared scalar host preferences have exactly one editor in their schema section', async () => {
  const env = cardFixture({ schema: CONFIG_SCHEMA })
  try {
    const tree = await loaded(env), all = nodes(tree)
    for (const [path, descriptor] of Object.entries(CONFIG_SCHEMA.fields)) {
      if (['array', 'object'].includes(descriptor.type) || descriptor.activation === 'migration') continue
      const rows = all.filter(n => n.type === 'div' && n.props['data-field-path'] === path)
      assert.equal(rows.length, 1, 'one editor for ' + path)
      assert.equal(rows[0].props['data-zone'], descriptor.section, 'correct section for ' + path)
      const input = nodes(rows[0]).find(n => ['input', 'select', 'textarea'].includes(n.type))
      assert.ok(input, 'editable control for ' + path)
      if (descriptor.type === 'number' && input.props.type === 'number') {
        assert.equal(input.props.min, descriptor.min, 'schema minimum for ' + path)
        assert.equal(input.props.max, descriptor.max, 'schema maximum for ' + path)
      }
    }
    control(tree, '指针动效').props.onChange({ target: { value: 'lens' } })
    control(env.render(), '启用壁纸').props.onChange({ target: { checked: true } })
    control(env.render(), '壁纸图片').props.onChange({ target: { value: '/local/image.png' } })
    control(env.render(), '壁纸颜色').props.onChange({ target: { value: '#abc123' } })
    control(env.render(), '壁纸不透明度').props.onChange({ target: { value: '0.5' } })
    await button(env.render(), '预览').props.onClick()
    const request = env.requests.find(r => r.ephemeralPreview).ephemeralPreview
    assert.equal(request.config.saver.pointerEffect, 'lens')
    assert.deepEqual(copy(request.config.wallpaper), { enabled: true, image: '/local/image.png', color: '#abc123', opacity: 0.5 })
    assert.equal(env.writes.length, 0)
  } finally { env.dispose() }
})



test('global settings search includes schema-declared audio controls and jumps to their single editor', async () => {
  const env = cardFixture({ schema: CONFIG_SCHEMA })
  try {
    let tree = await loaded(env)
    control(tree, '搜索设置').props.onChange({ target: { value: 'audio.masterVolume' } })
    tree = env.render()
    const region = nodes(tree).find(n => n.props['aria-label'] === '设置搜索结果')
    const results = nodes(region).filter(n => n.type === 'button')
    assert.equal(results.length, 1, 'declared mixer control participates in global search')
    assert.match(text(results[0]), /总音量倍率/)
    results[0].props.onClick()
    tree = env.render()
    assert.equal(nodes(tree).find(n => n.props.role === 'tabpanel' && !n.props.hidden).props.id.endsWith('audio'), true)
    assert.equal(control(tree, '搜索设置').props.value, '')
    assert.equal(env.writes.length, 0)
  } finally { env.dispose() }
})

test('native QR validation identifies the editable identity field before saving or previewing', async () => {
  const env = cardFixture()
  env.settings.validate = value => { if (value.qrText.length > 400) throw new RangeError('二维码内容最多 400 字符'); return copy(value) }
  try {
    let tree = await loaded(env)
    control(tree, '二维码内容').props.onChange({ target: { value: 'x'.repeat(401) } })
    await button(env.render(), '保存').props.onClick()
    await button(env.render(), '预览').props.onClick()
    tree = env.render()
    const issue = nodes(tree).find(n => n.type === 'button' && n.props['data-issue-path'] === 'engine.qrText')
    assert.ok(issue, 'QR text error addresses its actual editable field')
    issue.props.onClick(); tree = env.render()
    assert.equal(nodes(tree).find(n => n.props.role === 'tabpanel' && !n.props.hidden).props.id.endsWith('identity'), true)
    assert.equal(control(tree, '二维码内容').props['aria-invalid'], true)
    assert.equal(control(tree, '二维码内容').props.maxLength, 400)
    assert.equal(env.writes.length, 0)
    assert.equal(env.requests.filter(r => r.ephemeralPreview || r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
  } finally { env.dispose() }
})

test('avoid-repeat is a searchable media draft option and resets without losing exclusions', async () => {
  const config = copy(DEFAULTS); config.media.disabledClips = ['kept-clip']; config.media.disabledSavers = ['kept-saver']
  const env = cardFixture({ schema: CONFIG_SCHEMA, config })
  try {
    let tree = await loaded(env)
    const checkbox = control(tree, '避免连续重复（随机选择）')
    assert.equal(checkbox.props.checked, false)
    checkbox.props.onChange({ target: { checked: true } })
    await button(env.render(), '预览').props.onClick()
    assert.equal(env.requests.find(r => r.ephemeralPreview).ephemeralPreview.config.media.avoidRepeat, true)
    control(env.render(), '搜索设置').props.onChange({ target: { value: 'media.avoidRepeat' } })
    tree = env.render()
    const region = nodes(tree).find(n => n.props['aria-label'] === '设置搜索结果'), results = nodes(region).filter(n => n.type === 'button')
    assert.equal(results.length, 1)
    results[0].props.onClick(); tree = env.render()
    const panel = nodes(tree).find(n => n.props.role === 'tabpanel' && !n.props.hidden)
    assert.equal(panel.props.id.endsWith('assets'), true)
    button(panel, '重置本区').props.onClick(); tree = env.render()
    assert.equal(control(tree, '避免连续重复（随机选择）').props.checked, false)
    await button(tree, '导出配置').props.onClick()
    const reset = JSON.parse(control(env.render(), '导出配置内容').props.value).config.media
    assert.deepEqual(reset.disabledClips, ['kept-clip']); assert.deepEqual(reset.disabledSavers, ['kept-saver'])
    assert.equal(env.writes.length, 0)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
  } finally { env.dispose() }
})

test('music audition passes the unsaved master-multiplied mix and preserves all preferences', async () => {
  const env = cardFixture({ schema: CONFIG_SCHEMA, tracks: [{ id: 'song', name: 'Song', duration: 4, bytes: 20 }] }), audition = []
  env.settings.previewMusic = async (id, mix) => { audition.push({ id, mix }); return true }
  try {
    let tree = await loaded(env)
    control(tree, '总音量倍率').props.onChange({ target: { value: '0.5' } })
    control(env.render(), '音乐音量倍率').props.onChange({ target: { value: '0.4' } })
    await button(env.render(), '试听当前曲目').props.onClick()
    assert.deepEqual(copy(audition[0].mix), resolveAudioMix({ masterVolume: 0.5, musicVolume: 0.4 }))
    control(env.render(), '全局静音').props.onChange({ target: { checked: true } })
    await button(env.render(), '试听当前曲目').props.onClick()
    assert.deepEqual(copy(audition[1].mix), resolveAudioMix({ muted: true }))
    assert.equal(env.writes.length, 0)
    assert.equal(env.prefs().bgm.volume, 0.6)
    assert.equal(env.requests.filter(r => r.url === '/dsh-boot-nexus/config' && r.opts?.method === 'POST').length, 0)
  } finally { env.dispose() }
})



