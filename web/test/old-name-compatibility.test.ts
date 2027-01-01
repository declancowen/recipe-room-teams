import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { desktopBridge } from '../src/data/desktopBridge.js'
import { desktopAuth } from '../src/data/desktopAuth.js'
import { readStored, removeStored } from '../src/data/legacyStorage.js'
import { pageMeta } from '../src/data/pageMeta.js'
import { carries, pickUp, DRAGGED_FILE } from '../src/ui/filesDrag.jsx'

const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
afterEach(() => {
  for (const [key, value] of [
    ['window', oldWindow],
    ['document', oldDocument],
  ] as const) {
    if (value) Object.defineProperty(globalThis, key, value)
    else Reflect.deleteProperty(globalThis, key)
  }
})

function storage() {
  const values = new Map<string, string>()
  return {
    get length() {
      return values.size
    },
    clear: () => {
      values.clear()
    },
    key: (index: number) => [...values.keys()][index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
    removeItem: (key: string) => {
      values.delete(key)
    },
  } satisfies Storage
}

for (const name of ['tuffDesktop', 'recipeRoomDesktop']) {
  test(`${name} retains window commands, chrome, platform and sign-in`, async () => {
    const calls: string[] = []
    const native = {
      platform: 'linux',
      closeWindow: () => calls.push('close'),
      setChrome: () => calls.push('chrome'),
      onCommand: () => () => {},
      auth: { start: async () => ({ ok: false, reason: 'fixture' }) },
    }
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { [name]: native } })
    assert.equal(desktopBridge(), native)
    assert.equal(desktopAuth(), native.auth)
    desktopBridge()?.closeWindow?.()
    desktopBridge()?.setChrome?.({ color: '#000', ink: '#fff' })
    assert.deepEqual(calls, ['close', 'chrome'])
    assert.equal(desktopBridge()?.platform, 'linux')
  })
}

test('canonical bridge takes precedence when an app exposes both names', () => {
  const current = {},
    legacy = {}
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { recipeRoomDesktop: current, tuffDesktop: legacy } })
  assert.equal(desktopBridge(), current)
})

for (const [before, after] of [
  ['tuff:stats-shut', 'recipe-room:stats-shut'],
  ['tuff:my-shut', 'recipe-room:my-shut'],
  ['tuff:reports-shut-id', 'recipe-room:reports-shut-id'],
  ['tuff:after-sign-in', 'recipe-room:after-sign-in'],
  ['tuff:removed-from', 'recipe-room:removed-from'],
  ['tuff.setup-token', 'recipe-room.setup-token'],
]) {
  test(`migrate ${before} once without losing rollback state or resurrecting cleared values`, () => {
    const store = storage()
    store.setItem(before!, 'saved')
    assert.equal(readStored(store, after!), 'saved')
    assert.equal(store.getItem(after!), 'saved')
    assert.equal(store.getItem(before!), 'saved')
    store.setItem(before!, 'older-tab')
    assert.equal(readStored(store, after!), 'saved')
    removeStored(store, after!)
    assert.equal(readStored(store, after!), null)
  })
}

test('failed migration leaves the legacy setting recoverable', () => {
  const store = storage()
  store.setItem('tuff:stats-shut', '1')
  store.setItem = () => {
    throw new Error('quota')
  }
  assert.equal(readStored(store, 'recipe-room:stats-shut'), '1')
  assert.equal(store.getItem('tuff:stats-shut'), '1')
})

test('new page can read old HTML metadata and prefers the canonical name', () => {
  const nodes = new Map<string, object>([['meta[name="tuff-providers"]', { legacy: true }]])
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { querySelector: (s: string) => nodes.get(s) ?? null } })
  assert.equal(pageMeta('recipe-room-providers'), nodes.get('meta[name="tuff-providers"]'))
  nodes.set('meta[name="recipe-room-providers"]', { current: true })
  assert.equal(pageMeta('recipe-room-providers'), nodes.get('meta[name="recipe-room-providers"]'))
})

test('drag reads old rows and sends only the canonical MIME name', () => {
  for (const type of ['application/x-tuff-file', 'application/x-recipe-room-file']) {
    assert.equal(carries({ dataTransfer: { types: [type] } } as never), true)
  }
  const sent: string[] = []
  pickUp({ dataTransfer: { setData: (type: string) => sent.push(type) } } as never, 'row-id')
  assert.deepEqual(sent, [DRAGGED_FILE])
  assert.equal(DRAGGED_FILE, 'application/x-recipe-room-file')
})

test('every language names a signature header that can be sent', () => {
  const words = new URL('../src/words/', import.meta.url)
  const files = readdirSync(words, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('channels.ts'))
  assert.equal(files.length, 16)
  for (const file of files) assert.match(readFileSync(new URL(file, words), 'utf8'), /X-Recipe-Room-Signature: sha256=/, file)
})
