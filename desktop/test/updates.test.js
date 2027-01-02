import assert from 'node:assert/strict'
import test from 'node:test'
import { EventEmitter } from 'node:events'
import { Updates, validUpdate, signedMac } from '../src/updates.js'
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
  assert.equal(f.updates.state, 'downloading')
  f.updater.emit('update-downloaded', info)
  await new Promise((r) => setImmediate(r))
  assert.equal(f.updates.state, 'ready')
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
