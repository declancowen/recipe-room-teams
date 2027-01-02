const { contextBridge, ipcRenderer } = require('electron')

const argument = (name) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3)
const origin = argument('recipe-room-origin')
const bundled = argument('recipe-room-bundled') === 'true'
const networkPage =
  /^\/(api|auth|ws|hooks|health|digest|mcp|assets|\.well-known)(\/|$)/.test(location.pathname || '') ||
  ((location.pathname || '').startsWith('/oauth/') && location.pathname !== '/oauth/authorize')
const commands = new Set([
  'new-tab',
  'close-tab',
  'next-tab',
  'previous-tab',
  ...Array.from({ length: 8 }, (_, i) => `tab-${i + 1}`),
  'tab-last',
  'back',
  'forward',
  'toggle-sidebar',
  'new-task',
])

if (process.isMainFrame && ['http:', 'https:'].includes(location.protocol) && location.origin === origin && !networkPage) {
  contextBridge.exposeInMainWorld('recipeRoomDesktop', {
    version: argument('recipe-room-version'),
    platform: process.platform,
    bundled,
    notify: (value) => ipcRenderer.send('recipe-room:notify', value),
    badge: (count) => ipcRenderer.send('recipe-room:badge', count),
    preferences: () => ipcRenderer.invoke('recipe-room:preferences'),
    notifications: (on) => ipcRenderer.invoke('recipe-room:notifications', on),
    badgeEnabled: (on) => ipcRenderer.invoke('recipe-room:badge-enabled', on),
    onOpen(callback) {
      if (typeof callback !== 'function') return () => {}
      const listener = (_event, path) => {
        if (typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')) callback(path)
      }
      ipcRenderer.on('recipe-room:open-path', listener)
      return () => ipcRenderer.removeListener('recipe-room:open-path', listener)
    },
    onPreferences(callback) {
      if (typeof callback !== 'function') return () => {}
      const listener = () => callback()
      ipcRenderer.on('recipe-room:preferences', listener)
      return () => ipcRenderer.removeListener('recipe-room:preferences', listener)
    },
    auth: {
      start: (provider, headers, invite) => ipcRenderer.invoke('recipe-room:auth-start', provider, headers, invite),
      link: (provider, access, proof, headers) => ipcRenderer.invoke('recipe-room:auth-link', provider, access, proof, headers),
      wait: (attempt) => ipcRenderer.invoke('recipe-room:auth-wait', attempt),
      waitLink: (attempt) => ipcRenderer.invoke('recipe-room:auth-wait', attempt),
      code: (attempt, code) => ipcRenderer.invoke('recipe-room:auth-code', attempt, code),
      cancel: () => ipcRenderer.send('recipe-room:auth-cancel'),
    },
    onCommand(callback) {
      if (typeof callback !== 'function') return () => {}
      const listener = (_event, name) => {
        if (commands.has(name)) callback(name)
      }
      ipcRenderer.on('recipe-room:command', listener)
      return () => ipcRenderer.removeListener('recipe-room:command', listener)
    },
    // Where an update is, and two things to ask of it. Nothing is taken from
    // the page: no version, address or file.
    updates: {
      state: () => ipcRenderer.invoke('recipe-room:update-state'),
      check: () => ipcRenderer.invoke('recipe-room:update-check'),
      install: () => ipcRenderer.invoke('recipe-room:update-install'),
      onChange(callback) {
        if (typeof callback !== 'function') return () => {}
        const listener = (_event, status) => callback(status)
        ipcRenderer.on('recipe-room:update', listener)
        return () => ipcRenderer.removeListener('recipe-room:update', listener)
      },
      onShow(callback) {
        if (typeof callback !== 'function') return () => {}
        const listener = () => callback()
        ipcRenderer.on('recipe-room:update-show', listener)
        return () => ipcRenderer.removeListener('recipe-room:update-show', listener)
      },
    },
    closeWindow: () => ipcRenderer.send('recipe-room:close'),
    setChrome: (colors) => ipcRenderer.send('recipe-room:chrome', colors),
  })

  // A recovery copy of words typed here, including editors without a durable
  // draft. Never passwords, file inputs or authentication fields. Account
  // sign-out removes recipe-room:desktop-* through the app's wipe rule.
  if (bundled && typeof document !== 'undefined') {
    const key = 'recipe-room:desktop-recovery'
    let captured = new Map()
    const actor = () => {
      try {
        return JSON.parse(localStorage.getItem('session') || 'null')?.actor_id || null
      } catch {
        return null
      }
    }
    const load = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(key) || 'null')
        if (saved?.actor === actor() && Array.isArray(saved.words)) return new Map(saved.words)
      } catch {}
      return new Map()
    }
    let owner = actor()
    captured = load()
    const fields = new WeakMap()
    const visit = Date.now().toString(36)
    let nextField = 0
    let saved = true
    const keep = () => {
      try {
        const now = actor()
        if (now !== owner) {
          owner = now
          captured = load()
        }
        if (!owner) {
          saved = true
          return true
        }
        localStorage.setItem(key, JSON.stringify({ actor: owner, words: [...captured] }))
        saved = true
        return true
      } catch {
        saved = false
        return false
      }
    }
    document.addEventListener(
      'input',
      (event) => {
        const now = actor()
        if (now !== owner) {
          owner = now
          captured = load()
        }
        if (!owner) return
        const element = event.target?.closest?.('textarea,input,[contenteditable="true"]')
        if (
          !element ||
          element.closest('form[action*="auth"]') ||
          /^\/(signin|signup|forgot|reset|verify|invite)(\/|$)/.test(location.pathname)
        )
          return
        if (
          element.tagName === 'INPUT' &&
          (!['text', 'search', 'url', ''].includes(element.type) ||
            [element.autocomplete, element.name].some((value) => /password|one-time-code/i.test(value || '')))
        )
          return
        const text = element.isContentEditable ? element.innerText : element.value
        if (typeof text !== 'string' || !text.trim()) return
        if (!fields.has(element)) fields.set(element, `${visit}-${++nextField}`)
        const index = fields.get(element)
        captured.set(
          location.pathname +
            ' · ' +
            (element.getAttribute('aria-label') || element.getAttribute('placeholder') || element.name || 'Text') +
            ' · ' +
            index,
          text,
        )
        keep()
      },
      true,
    )
    ipcRenderer.on('recipe-room:prepare-restart', (_event, id) => ipcRenderer.send('recipe-room:restart-ready', id, keep() && saved))
    ipcRenderer.on('recipe-room:recover-text', () => {
      const words = actor() === owner ? captured : load()
      const text = [...words].map(([where, value]) => where + '\n' + value).join('\n\n')
      ipcRenderer.send('recipe-room:recovery-copy', text)
    })
  }
}
