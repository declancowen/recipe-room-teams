import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'

const source = readFileSync(new URL('../src/preload.cjs', import.meta.url), 'utf8')
function page({ origin = 'https://app.example.invalid', frame = true, pathname = '/studio' } = {}) {
  const invokes = [],
    sends = []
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
        on() {},
        removeListener() {},
      },
    }),
    location: { origin, pathname, protocol: origin.split(':')[0] + ':' },
    process: {
      argv: ['--recipe-room-origin=https://app.example.invalid', '--recipe-room-version=0.0.1'],
      isMainFrame: frame,
      platform: 'darwin',
    },
  })
  return { bridge, name, invokes, sends }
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
