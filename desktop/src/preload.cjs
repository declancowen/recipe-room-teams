const { contextBridge, ipcRenderer } = require('electron')

const argument = (name) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3)
const origin = argument('tuff-origin')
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

if (process.isMainFrame && ['http:', 'https:'].includes(location.protocol) && location.origin === origin) {
  contextBridge.exposeInMainWorld('tuffDesktop', {
    version: argument('tuff-version'),
    platform: process.platform,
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
}
