const { contextBridge, ipcRenderer } = require('electron')

const argument = (name) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3)
const origin = argument('tuff-origin')
const bundled = argument('tuff-bundled') === 'true'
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
  contextBridge.exposeInMainWorld('tuffDesktop', {
    version: argument('tuff-version'),
    platform: process.platform,
    bundled,
    notify: (value) => ipcRenderer.send('tuff:notify', value),
    badge: (count) => ipcRenderer.send('tuff:badge', count),
    preferences: () => ipcRenderer.invoke('tuff:preferences'),
    notifications: (on) => ipcRenderer.invoke('tuff:notifications', on),
    badgeEnabled: (on) => ipcRenderer.invoke('tuff:badge-enabled', on),
    onOpen(callback) {
      if (typeof callback !== 'function') return () => {}
      const listener = (_event, path) => {
        if (typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')) callback(path)
      }
      ipcRenderer.on('tuff:open-path', listener)
      return () => ipcRenderer.removeListener('tuff:open-path', listener)
    },
    onPreferences(callback) {
      if (typeof callback !== 'function') return () => {}
      const listener = () => callback()
      ipcRenderer.on('tuff:preferences', listener)
      return () => ipcRenderer.removeListener('tuff:preferences', listener)
    },
    auth: {
      start: (provider, headers, invite) => ipcRenderer.invoke('tuff:auth-start', provider, headers, invite),
      link: (provider, access, proof, headers) => ipcRenderer.invoke('tuff:auth-link', provider, access, proof, headers),
      wait: (attempt) => ipcRenderer.invoke('tuff:auth-wait', attempt),
      waitLink: (attempt) => ipcRenderer.invoke('tuff:auth-wait', attempt),
      code: (attempt, code) => ipcRenderer.invoke('tuff:auth-code', attempt, code),
      cancel: () => ipcRenderer.send('tuff:auth-cancel'),
    },
    onCommand(callback) {
      if (typeof callback !== 'function') return () => {}
      const listener = (_event, name) => {
        if (commands.has(name)) callback(name)
      }
      ipcRenderer.on('tuff:command', listener)
      return () => ipcRenderer.removeListener('tuff:command', listener)
    },
    closeWindow: () => ipcRenderer.send('tuff:close'),
    setChrome: (colors) => ipcRenderer.send('tuff:chrome', colors),
  })

  // A recovery copy of words typed here, including editors without a durable
  // draft. Never passwords, file inputs or authentication fields. Account
  // sign-out removes tracker:* using the application's existing wipe rule.
  if (bundled && typeof document !== 'undefined') {
    const key = 'tracker:desktop-recovery'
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
            /password|one-time-code/i.test(element.autocomplete || element.name || ''))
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
    ipcRenderer.on('tuff:prepare-restart', (_event, id) => ipcRenderer.send('tuff:restart-ready', id, keep() && saved))
    ipcRenderer.on('tuff:recover-text', () => {
      const words = actor() === owner ? captured : load()
      const text = [...words].map(([where, value]) => where + '\n' + value).join('\n\n')
      ipcRenderer.send('tuff:recovery-copy', text)
    })
  }
}
