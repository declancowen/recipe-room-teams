import assert from 'node:assert/strict'
import test from 'node:test'
import { EventEmitter } from 'node:events'
import { Updates, validUpdate, signedMac, updateRequests } from '../src/updates.js'
const hash = Buffer.alloc(64, 1).toString('base64')
const info = { version: '0.0.2', files: [{ url: 'Recipe-Room-0.0.2-arm64.zip', sha512: hash }] }
const release = { tag_name: 'desktop-v0.0.2', assets: [{ name: 'latest-mac.yml' }] }
test('release discovery ignores server tags, drafts, prereleases, same versions and downgrades', async () => {
  const ignored = [
    { ...release, tag_name: 'v9.0.0' },
    { ...release, tag_name: 'v0.1.2' },
    { ...release, draft: true },
    { ...release, prerelease: true },
    { ...release, tag_name: 'desktop-v0.0.1' },
    { ...release, tag_name: 'desktop-v0.0.0' },
    { ...release, tag_name: 'desktop-v0.0.2-beta.1' },
  ]
  const selected = fixture({ request: async () => new Response(JSON.stringify([...ignored, release])) })
  await selected.updates.check()
  assert.match(selected.updater.feed.url, /desktop-v0\.0\.2/)
  const absent = fixture({ request: async () => new Response(JSON.stringify(ignored)) })
  await absent.updates.check()
  assert.equal(absent.updates.state, 'current')
  assert.equal(absent.updater.feed, undefined)
  assert.ok(validUpdate(info, '0.0.2', '0.0.1'))
  for (const bad of [
    { ...info, files: [null] },
    { ...info, version: '0.0.0' },
    { ...info, files: [{ url: 'https://evil.invalid/a.zip', sha512: hash }] },
    { ...info, files: [{ url: '../a.zip', sha512: hash }] },
    { ...info, files: [{ url: 'a.zip', sha512: 'wrong' }] },
  ])
    assert.equal(validUpdate(bad, '0.0.2', '0.0.1'), false)
})
test('signed-app gate refuses invalid signatures, ad hoc signing and a different app identity', async () => {
  assert.equal(
    await signedMac('/fixture', async () => {
      throw Error('bad signature')
    }),
    false,
  )
  assert.equal(await signedMac('/fixture', async () => ({ stderr: 'Signature=adhoc' })), false)
  assert.equal(
    await signedMac('/fixture', async () => ({
      stderr: 'Authority=Developer ID Application: Example\nTeamIdentifier=ABCDEFGHIJ\nIdentifier=other.app',
    })),
    false,
  )
  assert.equal(
    await signedMac('/fixture', async () => ({
      stderr: 'Authority=Developer ID Application: Example\nTeamIdentifier=ABCDEFGHIJ\nIdentifier=co.cowen.reciperoom',
    })),
    false,
  )
  assert.equal(
    await signedMac('/fixture', async () => ({
      stderr: 'Authority=Developer ID Application: Example\nTeamIdentifier=Y4RT2Q3K9R\nIdentifier=co.cowen.reciperoom',
    })),
    true,
  )
})
function fixture({ enabled = true, request = async () => new Response(JSON.stringify([release])) } = {}) {
  const updater = new EventEmitter()
  const nativeUpdater = new EventEmitter()
  let prepared = 0
  nativeUpdater.checkForUpdates = () => {
    prepared++
    nativeUpdater.emit('update-downloaded')
  }
  updater.setFeedURL = (value) => {
    updater.feed = value
  }
  updater.checkForUpdates = async () => {
    updater.emit('update-available', info)
  }
  updater.downloadUpdate = async () => {}
  updater.quitAndInstall = () => {
    updater.installed = true
  }
  const states = []
  let restarted = false
  const updates = new Updates({
    updater,
    nativeUpdater,
    version: '0.0.1',
    enabled,
    request,
    changed: (s) => states.push(s),
    restart: async (action) => {
      restarted = true
      action()
      return true
    },
  })
  return { updater, nativeUpdater, updates, states, restarted: () => restarted, prepared: () => prepared }
}
test('checks and downloads quietly, waits for explicit restart, never installs on quit', async () => {
  const f = fixture()
  await f.updates.check()
  assert.equal(f.updater.autoInstallOnAppQuit, false)
  assert.equal(f.updater.allowDowngrade, false)
  assert.equal(f.updater.feed.url, 'https://github.com/declancowen/recipe-room-teams/releases/download/desktop-v0.0.2/')
  assert.equal(f.updates.state, 'available')
  f.updater.emit('update-downloaded', info)
  await new Promise((r) => setImmediate(r))
  assert.equal(f.updates.state, 'ready')
  assert.equal(await f.updates.check(), 'ready', 'another check keeps the update that is waiting')
  assert.equal(f.restarted(), false)
  assert.equal(f.prepared(), 0, 'Later must not arm Squirrel to install on a normal quit')
  await f.updates.install()
  assert.equal(f.prepared(), 1)
  assert.equal(f.restarted(), true)
  assert.equal(f.updater.installed, true)
})
test('native signature validation happens after consent and before the final text save or quit', async () => {
  const f = fixture()
  await f.updates.check()
  f.updater.emit('update-downloaded', info)
  f.nativeUpdater.checkForUpdates = () => {}
  const installing = f.updates.install()
  assert.equal(f.updates.state, 'verifying')
  assert.equal(f.restarted(), false)
  assert.equal(await f.updates.install(), false, 'duplicate restart requests cannot overlap')
  f.nativeUpdater.emit('error', Error('wrong signing identity'))
  assert.equal(await installing, false)
  assert.equal(f.updates.state, 'failed')
  assert.equal(f.restarted(), false)
  assert.equal(f.updater.installed, undefined)
  const g = fixture()
  await g.updates.check()
  g.updater.emit('update-downloaded', info)
  g.updates.restart = async (action) => {
    g.updater.emit('error', Error('late validation failure while text was saving'))
    action()
    return true
  }
  assert.equal(await g.updates.install(), false)
  assert.equal(g.updater.installed, undefined)
})
test('checksum/signature errors, invalid metadata, feed errors and unsigned app fail closed', async () => {
  const f = fixture()
  await f.updates.check()
  f.updater.emit('error', Error('checksum mismatch or native signature refusal'))
  assert.equal(f.updates.state, 'failed')
  assert.equal(await f.updates.install(), false)
  f.updater.emit('update-downloaded', info)
  assert.equal(f.updates.state, 'failed')
  const g = fixture()
  g.updater.checkForUpdates = async () => g.updater.emit('update-available', { ...info, version: '0.0.0' })
  await g.updates.check()
  assert.equal(g.updates.state, 'failed')
  const h = fixture({ request: async () => new Response('not-json') })
  await h.updates.check()
  assert.equal(h.updates.state, 'failed')
  const u = fixture({
    enabled: false,
    request: () => {
      throw Error('must not request')
    },
  })
  assert.equal(await u.updates.check(), 'unsigned')
})
test('progress reaches the page in whole steps, clamped, only forward, and only while a download runs', async () => {
  const f = fixture()
  const sent = []
  f.updates.changed = () => sent.push(f.updates.status)
  f.updater.emit('download-progress', { percent: 50 })
  assert.deepEqual(sent, [], 'nothing is downloading yet')
  await f.updates.check()
  assert.deepEqual(sent.at(-1), { state: 'available', version: '0.0.2', percent: null, failedAt: null })
  sent.length = 0
  for (const percent of [-5, NaN, Infinity, 'x', undefined, 0.2, 12.1, 12.4, 12.9, 13, 400])
    f.updater.emit('download-progress', { percent, transferred: 9, url: 'https://private.invalid/a.zip' })
  f.updater.emit('download-progress')
  assert.deepEqual(
    sent.map((s) => s.percent),
    [0, 12, 13, 100],
  )
  // A partial download that starts again as a whole one, and a flapping count.
  const g = fixture()
  const steps = []
  await g.updates.check()
  g.updates.changed = () => steps.push(g.updates.status.percent)
  for (const percent of [60, 0, 1, 59, 60, 61, 60, 61, 60, 62]) g.updater.emit('download-progress', { percent })
  assert.deepEqual(steps, [60, 61, 62])
  // The next download counts from its own beginning.
  g.updater.emit('error', Error('lost'))
  await g.updates.check()
  steps.length = 0
  g.updater.emit('download-progress', { percent: 5 })
  assert.deepEqual(steps, [5])
  for (const s of sent) assert.deepEqual(Object.keys(s).sort(), ['failedAt', 'percent', 'state', 'version'])
  f.updater.emit('update-downloaded', info)
  f.updater.emit('download-progress', { percent: 3 })
  assert.deepEqual(f.updates.status, { state: 'ready', version: '0.0.2', percent: null, failedAt: null })
})
test('a failure says where it was and never what the error said', async () => {
  const check = fixture({ request: async () => new Response('', { status: 500 }) })
  await check.updates.check()
  assert.deepEqual(check.updates.status, { state: 'failed', version: null, percent: null, failedAt: 'check' })
  const download = fixture()
  await download.updates.check()
  download.updater.emit('download-progress', { percent: 40 })
  download.updater.emit('error', Error('/Users/someone/Library/Caches/update.zip'))
  download.updater.emit('error', Error('again'))
  assert.deepEqual(download.updates.status, { state: 'failed', version: null, percent: null, failedAt: 'download' })
  const install = fixture()
  await install.updates.check()
  install.updater.emit('update-downloaded', info)
  install.nativeUpdater.checkForUpdates = () => install.nativeUpdater.emit('error', Error('wrong signer'))
  assert.equal(await install.updates.install(), false)
  assert.equal(install.updates.status.failedAt, 'install')
  await install.updates.check()
  assert.equal(install.updates.state, 'available', 'and it can be tried again')
})
test('text that cannot be kept stops the restart and leaves the update ready', async () => {
  const f = fixture()
  await f.updates.check()
  f.updater.emit('update-downloaded', info)
  const during = []
  f.updates.restart = async () => {
    during.push(f.updates.state)
    return false
  }
  assert.equal(await f.updates.install(), false)
  assert.deepEqual(during, ['restarting'])
  assert.equal(f.updates.state, 'ready')
  assert.equal(f.updater.installed, undefined)
})
test('a page asks three things, and only from the app itself', async () => {
  const f = fixture()
  let seen = 0
  const asks = updateRequests(
    f.updates,
    (event) => event.ours === true,
    () => seen++,
  )
  assert.deepEqual(Object.keys(asks), ['recipe-room:update-state', 'recipe-room:update-check', 'recipe-room:update-install'])
  const other = { ours: false }
  assert.equal(asks['recipe-room:update-state'](other), null)
  assert.equal(asks['recipe-room:update-check'](other), false)
  assert.equal(seen, 0)
  assert.equal(f.updates.state, 'idle', 'a foreign sender starts nothing')
  await f.updates.check()
  f.updater.emit('update-downloaded', info)
  assert.equal(await asks['recipe-room:update-install'](other), false)
  assert.equal(f.prepared(), 0)
  assert.equal(f.updates.state, 'ready')
  const ours = { ours: true }
  assert.equal(asks['recipe-room:update-state'](ours).state, 'ready')
  assert.equal(seen, 1)
  // What a page sends along is not read: the version is the one verified here.
  assert.equal(await asks['recipe-room:update-install'](ours, { version: '9.9.9', path: '/tmp/evil.zip' }), true)
  assert.equal(f.updater.feed.url, 'https://github.com/declancowen/recipe-room-teams/releases/download/desktop-v0.0.2/')
  assert.equal(f.updater.installed, true)
})
