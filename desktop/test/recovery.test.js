import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
const source = readFileSync(new URL('../src/preload.cjs', import.meta.url), 'utf8')
test('text is saved before restart, quota errors refuse it, and sign-out cannot recreate the previous account recovery', () => {
  const data = new Map([['session', JSON.stringify({ actor_id: 'local-actor' })]])
  const ipc = new Map(),
    events = new Map(),
    sends = []
  let full = false
  const input = {
    tagName: 'TEXTAREA',
    type: 'textarea',
    name: 'message',
    value: 'words not sent',
    getAttribute() {
      return null
    },
    closest(selector) {
      return selector.startsWith('form') ? null : input
    },
  }
  vm.runInNewContext(source, {
    require: () => ({
      contextBridge: { exposeInMainWorld() {} },
      ipcRenderer: { on: (name, fn) => ipc.set(name, fn), send: (...args) => sends.push(args) },
    }),
    process: { argv: ['--tuff-origin=https://app.example.invalid', '--tuff-bundled=true'], isMainFrame: true, platform: 'darwin' },
    location: { origin: 'https://app.example.invalid', protocol: 'https:', pathname: '/studio' },
    document: { addEventListener: (name, fn) => events.set(name, fn), querySelectorAll: () => [input] },
    localStorage: {
      getItem: (key) => data.get(key) || null,
      setItem: (key, value) => {
        if (full) throw Error('quota')
        data.set(key, value)
      },
    },
  })
  events.get('input')({ target: input })
  assert.match(data.get('tracker:desktop-recovery'), /words not sent/)
  ipc.get('tuff:prepare-restart')({}, 'first')
  assert.deepEqual(sends.at(-1), ['tuff:restart-ready', 'first', true])
  full = true
  input.value = 'more words'
  events.get('input')({ target: input })
  ipc.get('tuff:prepare-restart')({}, 'quota')
  assert.deepEqual(sends.at(-1), ['tuff:restart-ready', 'quota', false])
  ipc.get('tuff:recover-text')({})
  assert.match(sends.at(-1)[1], /more words/, 'manual recovery includes words still only in memory')
  full = false
  input.tagName = 'INPUT'
  input.type = 'text'
  input.autocomplete = 'current-password'
  input.value = 'do-not-keep'
  events.get('input')({ target: input })
  assert.doesNotMatch(data.get('tracker:desktop-recovery') || '', /do-not-keep/)
  full = false
  data.clear()
  ipc.get('tuff:prepare-restart')({}, 'signed-out')
  assert.deepEqual(sends.at(-1), ['tuff:restart-ready', 'signed-out', true])
  assert.equal(data.has('tracker:desktop-recovery'), false)
})
