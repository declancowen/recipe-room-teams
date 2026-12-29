import { app, BrowserWindow, ipcMain, Menu, nativeTheme, screen, session, shell } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { appURL, browserSignIn, chromeColors, externalURL, sameOrigin, visibleBounds } from './policy.js'
import { DesktopSignIn, returnFrom, SIGN_IN_PROTOCOL } from './signin.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const metadata = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
app.setName(metadata.productName)
// Keep development and packaged storage separate from the vendor's Tuff app.
app.setPath('userData', join(app.getPath('appData'), metadata.productName))
app.setPath('sessionData', app.getPath('userData'))

let win
let state = {}
let url
let origin
let signIn
const statePath = join(app.getPath('userData'), 'window.json')
const offlineURL = pathToFileURL(join(root, 'src/offline.html')).href
const isApp = (value) => sameOrigin(value, origin)
const onApp = () => win && !win.isDestroyed() && isApp(win.webContents.getURL())

function persist() {
  try {
    mkdirSync(dirname(statePath), { recursive: true })
    writeFileSync(statePath, JSON.stringify(state))
  } catch (error) {
    console.error('Could not save window preferences:', error.message)
  }
}

function openExternal(value) {
  if (externalURL(value)) void shell.openExternal(value).catch((error) => console.error('Could not open link:', error.message))
}

function sendCommand(name) {
  if (onApp()) win.webContents.send('tuff:command', name)
}

function menu() {
  const item = (label, name, accelerator) => ({ label, accelerator, click: () => sendCommand(name) })
  const mac = process.platform === 'darwin'
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(mac ? [{ role: 'appMenu' }] : []),
      {
        label: 'File',
        submenu: [
          item('New Tab', 'new-tab', 'CommandOrControl+T'),
          item('Close Tab', 'close-tab', 'CommandOrControl+W'),
          item('New Task', 'new-task'),
          ...(mac ? [] : [{ type: 'separator' }, { role: 'quit' }]),
        ],
      },
      { role: 'editMenu' },
      {
        label: 'View',
        submenu: [
          item('Back', 'back', mac ? 'Command+[' : 'Alt+Left'),
          item('Forward', 'forward', mac ? 'Command+]' : 'Alt+Right'),
          item('Toggle Sidebar', 'toggle-sidebar', mac ? 'Control+Command+S' : 'Control+Alt+S'),
          { type: 'separator' },
          { label: 'Reload', accelerator: 'CommandOrControl+R', click: () => (onApp() ? win.reload() : loadApp()) },
          { role: 'forceReload' },
          ...(!app.isPackaged ? [{ role: 'toggleDevTools' }] : []),
          { type: 'separator' },
          { role: 'resetZoom' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { type: 'separator' },
          { role: 'togglefullscreen' },
        ],
      },
      {
        label: 'Tabs',
        submenu: [
          item('Next Tab', 'next-tab', 'Control+Tab'),
          item('Previous Tab', 'previous-tab', 'Control+Shift+Tab'),
          { type: 'separator' },
          ...Array.from({ length: 8 }, (_, i) => item(`Tab ${i + 1}`, `tab-${i + 1}`, `CommandOrControl+${i + 1}`)),
          item('Last Tab', 'tab-last', 'CommandOrControl+9'),
        ],
      },
      {
        role: 'windowMenu',
        submenu: [
          { role: 'minimize' },
          { role: 'zoom' },
          { type: 'separator' },
          ...(mac ? [{ role: 'front' }] : [{ role: 'close', accelerator: 'Alt+F4' }]),
        ],
      },
    ]),
  )
}

async function showOffline() {
  if (win && !win.isDestroyed() && win.webContents.getURL() !== offlineURL) await win.loadURL(offlineURL)
}

function loadApp(target = url) {
  if (win && !win.isDestroyed()) void win.loadURL(target).catch(() => showOffline())
}

function makeWindow() {
  const chrome = chromeColors(state.chrome) || {
    color: nativeTheme.shouldUseDarkColors ? '#181818' : '#fafafa',
    ink: nativeTheme.shouldUseDarkColors ? '#eeeeee' : '#222222',
  }
  const primary = screen.getPrimaryDisplay()
  const areas = [primary, ...screen.getAllDisplays().filter((display) => display.id !== primary.id)].map((display) => display.workArea)
  const bounds = visibleBounds(state.bounds, areas)
  win = new BrowserWindow({
    ...bounds,
    minWidth: Math.min(1024, bounds.width),
    minHeight: Math.min(640, bounds.height),
    title: metadata.productName,
    show: false,
    backgroundColor: chrome.color,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: chrome.color, symbolColor: chrome.ink, height: 44 },
    // The native buttons are 14px high; centre them in the same 44px strip as the web controls.
    ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 12, y: 15 } } : {}),
    webPreferences: {
      preload: join(root, 'src/preload.cjs'),
      additionalArguments: [`--tuff-origin=${origin}`, `--tuff-version=${app.getVersion()}`],
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: false,
    },
  })
  const contents = win.webContents
  contents.on('did-start-navigation', (_event, _url, inPlace, mainFrame) => {
    if (mainFrame && !inPlace) signIn?.cancel()
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())
  const navigation = (event, target) => {
    if (contents.getURL() === offlineURL && target === 'tuff-desktop:retry') {
      event.preventDefault()
      loadApp()
    } else if (!isApp(target) || browserSignIn(target, origin)) {
      event.preventDefault()
      openExternal(target)
    }
  }
  contents.on('will-navigate', navigation)
  contents.on('will-redirect', navigation)
  contents.on('will-frame-navigate', (event) => {
    if (!event.isMainFrame && !isApp(event.url)) event.preventDefault()
  })
  contents.setWindowOpenHandler(({ url: target }) => {
    if (onApp() && isApp(target) && !browserSignIn(target, origin)) loadApp(target)
    else if (onApp()) openExternal(target)
    return { action: 'deny' }
  })
  contents.on('did-fail-load', (_event, code, _description, failedURL, mainFrame) => {
    if (mainFrame && code !== -3 && isApp(failedURL)) void showOffline()
  })
  contents.on('render-process-gone', () => void showOffline())
  win.once('ready-to-show', () => win.show())
  if (state.maximized) win.maximize()
  const remember = () => {
    state.bounds = win.getNormalBounds()
    state.maximized = win.isMaximized()
  }
  win.on('resize', remember)
  win.on('move', remember)
  win.on('close', () => {
    remember()
    persist()
  })
  win.on('closed', () => {
    signIn?.cancel()
    win = undefined
  })
  loadApp()
}

const validSender = (event) =>
  onApp() && event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame && isApp(event.senderFrame.url)
ipcMain.handle('tuff:auth-start', (event, provider, headers, invite) =>
  validSender(event) ? signIn.start(provider, headers, invite) : { ok: false, reason: 'forbidden' },
)
ipcMain.handle('tuff:auth-wait', (event, id) => (validSender(event) ? signIn.wait(id) : { ok: false, reason: 'forbidden' }))
ipcMain.handle('tuff:auth-link', (event, provider, access, proof, headers) =>
  validSender(event) ? signIn.link(provider, access, proof, headers) : { ok: false, reason: 'forbidden' },
)
ipcMain.handle('tuff:auth-code', (event, id, code) => (validSender(event) ? signIn.code(id, code) : { ok: false, reason: 'forbidden' }))
ipcMain.on('tuff:auth-cancel', (event) => {
  if (validSender(event)) signIn.cancel()
})
ipcMain.on('tuff:close', (event) => {
  if (validSender(event)) win.close()
})
ipcMain.on('tuff:chrome', (event, value) => {
  if (!validSender(event)) return
  const chrome = chromeColors(value)
  if (!chrome) return
  win.setBackgroundColor(chrome.color)
  if (process.platform === 'win32') win.setTitleBarOverlay({ color: chrome.color, symbolColor: chrome.ink, height: 44 })
  state.chrome = chrome
  persist()
})

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  const receive = (value) => {
    if (returnFrom(value) && signIn)
      void signIn.receive(value).then((accepted) => {
        if (!accepted || !win || win.isDestroyed()) return
        if (win.isMinimized()) win.restore()
        win.show()
        win.focus()
      })
  }
  app.on('open-url', (event, value) => {
    event.preventDefault()
    receive(value)
  })
  app.on('second-instance', (_event, argv) => {
    if (!app.isReady()) return
    for (const value of argv) receive(value)
    if (!win) makeWindow()
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })
  app.whenReady().then(() => {
    try {
      const config = JSON.parse(readFileSync(join(root, 'config.json'), 'utf8'))
      url = appURL({ packaged: app.isPackaged, configured: config.url, development: process.env.TUFF_URL })
      origin = new URL(url).origin
      signIn = new DesktopSignIn({ origin, open: (target) => shell.openExternal(target) })
      if (process.defaultApp) {
        if (process.argv[1])
          app.setAsDefaultProtocolClient(SIGN_IN_PROTOCOL, process.execPath, [fileURLToPath(new URL('../', import.meta.url))])
      } else app.setAsDefaultProtocolClient(SIGN_IN_PROTOCOL)
      try {
        state = JSON.parse(readFileSync(statePath, 'utf8'))
        if (!state || typeof state !== 'object' || Array.isArray(state)) state = {}
      } catch {
        state = {}
      }
      const permissions = new Set(['notifications', 'clipboard-sanitized-write', 'fullscreen'])
      session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
        callback(Boolean(onApp() && contents === win.webContents && permissions.has(permission) && isApp(details.requestingUrl)))
      })
      session.defaultSession.setPermissionCheckHandler((contents, permission, requestingOrigin) => {
        return (
          permissions.has(permission) &&
          isApp(requestingOrigin) &&
          (contents ? onApp() && contents === win.webContents : permission === 'notifications')
        )
      })
      menu()
      makeWindow()
      app.on('activate', () => {
        if (!win) makeWindow()
      })
    } catch (error) {
      console.error(error.message)
      app.quit()
    }
  })
}
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
