import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'

const source = readFileSync(new URL('../src/preload.cjs', import.meta.url), 'utf8')
function page({ origin = 'https://app.example.invalid', frame = true, pathname = '/studio' } = {}) {
  const invokes = [],
    sends = [],
    heard = new Map()
  let bridge
  let name
  vm.runInNewContext(source, {
    require: () => ({
      contextBridge: {
        exposeInMainWorld: (given, api) => {
          name = given
          bridge = api
        },
      },
      ipcRenderer: {
        invoke: (...args) => {
          invokes.push(args)
          return Promise.resolve({ ok: false, reason: 'fixture' })
        },
        send: (...args) => sends.push(args),
        on: (channel, listener) => heard.set(channel, listener),
        removeListener: (channel, listener) => heard.get(channel) === listener && heard.delete(channel),
      },
    }),
    location: { origin, pathname, protocol: origin.split(':')[0] + ':' },
    process: {
      argv: ['--recipe-room-origin=https://app.example.invalid', '--recipe-room-version=0.0.1'],
      isMainFrame: frame,
      platform: 'darwin',
    },
  })
  return { bridge, name, invokes, sends, heard }
}

test('preload exposes no native surface to foreign origins or subframes', () => {
  assert.equal(page({ origin: 'https://other.invalid' }).bridge, undefined)
  assert.equal(page({ frame: false }).bridge, undefined)
  assert.equal(page({ pathname: '/api/private-page' }).bridge, undefined)
  assert.equal(page({ pathname: '/api/blob/local.pdf', frame: false }).bridge, undefined)
  assert.equal(page({ pathname: '/auth/oauth/google/callback' }).bridge, undefined)
  assert.equal(page({ origin: 'file://app' }).bridge, undefined)
})

test('native auth is a fixed IPC vocabulary with no arbitrary URL or request channel', async () => {
  const p = page()
  assert.equal(p.name, 'recipeRoomDesktop')
  assert.equal(p.bridge.version, '0.0.1')
  const auth = p.bridge.auth
  assert.deepEqual(Object.keys(auth).sort(), ['cancel', 'code', 'link', 'start', 'wait', 'waitLink'])
  await auth.start('google', { 'x-device': 'mine' }, 'inv_local_context')
  assert.equal(p.invokes[0][3], 'inv_local_context')
  await auth.wait('attempt')
  await auth.code('attempt', 'recovery')
  await auth.link('google', 'access', { password: 'proof' }, {})
  auth.cancel()
  assert.deepEqual(
    p.invokes.map((x) => x[0]),
    ['recipe-room:auth-start', 'recipe-room:auth-wait', 'recipe-room:auth-code', 'recipe-room:auth-link'],
  )
  assert.deepEqual(
    p.sends.map((x) => x[0]),
    ['recipe-room:auth-cancel'],
  )
  assert.equal(auth.request, undefined)
  assert.equal(auth.openURL, undefined)
})

test('updates are three fixed questions and two things heard, with nothing passed on from the page', async () => {
  const p = page()
  const { updates } = p.bridge
  assert.deepEqual(Object.keys(updates).sort(), ['check', 'install', 'onChange', 'onShow', 'state'])
  await updates.state('x')
  await updates.check('https://evil.invalid/latest-mac.yml')
  await updates.install('/tmp/evil.zip')
  assert.deepEqual(p.invokes, [['recipe-room:update-state'], ['recipe-room:update-check'], ['recipe-room:update-install']])
  const told = []
  const stop = updates.onChange((...args) => told.push(args))
  let shown = 0
  const unshow = updates.onShow((...args) => {
    assert.equal(args.length, 0)
    shown++
  })
  // The event carries the sender, which a page must never be handed.
  p.heard.get('recipe-room:update')({ sender: 'native' }, { state: 'ready' })
  p.heard.get('recipe-room:update-show')({ sender: 'native' })
  assert.deepEqual(told, [[{ state: 'ready' }]])
  assert.equal(shown, 1)
  stop()
  unshow()
  assert.equal(p.heard.size, 0)
  updates.onChange('not a function')()
  assert.equal(p.heard.size, 0)
})
