import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeTheme,
  screen,
  session,
  shell,
  Notification,
  dialog,
  clipboard,
  autoUpdater,
} from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, isAbsolute } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  appURL,
  browserSignIn,
  chromeColors,
  externalURL,
  sameOrigin,
  visibleBounds,
  recipeLink,
  sameScreen,
  fileLink,
  publicPage,
} from './policy.js'
import { randomUUID } from 'node:crypto'
import updaterPackage from 'electron-updater'
import { installBundle, bundledDocument } from './bundle.js'
import { compatibility } from './compatibility.js'
import { Updates, signedMac, updateRequests } from './updates.js'
import { DesktopSignIn, returnFrom, SIGN_IN_PROTOCOL } from './signin.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const metadata = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
app.setName(metadata.productName)
// Keep development and packaged storage separate from other desktop apps.
const developmentData = !app.isPackaged && process.env.RECIPE_ROOM_USER_DATA
if (developmentData && !isAbsolute(developmentData)) throw Error('RECIPE_ROOM_USER_DATA must be an absolute path.')
app.setPath('userData', developmentData || join(app.getPath('appData'), metadata.productName))
app.setPath('sessionData', app.getPath('userData'))

let win
let state = {}
let url
let origin
let signIn
const bundled = app.isPackaged || process.env.RECIPE_ROOM_BUNDLED === '1'
let updates
// Whether the page in the window has asked for updates, and so shows them.
let updatePage = false
let initialized = false
let quitting = false
let preparing = false
let pendingPath
let restartReply
const notices = new Map()
let lastUnread = 0
const statePath = join(app.getPath('userData'), 'window.json')
const offlineURL = pathToFileURL(join(root, 'src/offline.html')).href
const isApp = (value) => (bundled ? bundledDocument(value, origin) : sameOrigin(value, origin))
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
  if (onApp()) win.webContents.send('recipe-room:command', name)
}

let menuState
function menu() {
  menuState = updates?.state
  const item = (label, name, accelerator) => ({ label, accelerator, click: () => sendCommand(name) })
  const mac = process.platform === 'darwin'
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(mac
        ? [
            {
              label: metadata.productName,
              submenu: [
                { role: 'about' },
                { label: 'Check for Updates…', click: () => void checkUpdates() },
                { label: 'Restart to Update…', enabled: updates?.state === 'ready', click: () => void restartToUpdate() },
                { type: 'separator' },
                { role: 'services' },
                { role: 'hide' },
                { role: 'hideOthers' },
                { role: 'unhide' },
                { type: 'separator' },
                { role: 'quit' },
              ],
            },
          ]
        : []),
      {
        label: 'File',
        submenu: [
          item('New Tab', 'new-tab', 'CommandOrControl+T'),
          item('Close Tab', 'close-tab', 'CommandOrControl+W'),
          item('New Task', 'new-task'),
          {
            label: 'Copy Recovered Text',
            click: () => {
              if (onApp()) win.webContents.send('recipe-room:recover-text')
            },
          },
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
          { label: 'Reload', accelerator: 'CommandOrControl+R', click: () => void safeAction(() => (onApp() ? win.reload() : loadApp())) },
          {
            label: 'Reload Without Cache',
            accelerator: 'CommandOrControl+Shift+R',
            click: () => void safeAction(() => win.webContents.reloadIgnoringCache()),
          },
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
        label: 'Desktop',
        submenu: [
          {
            label: 'Notifications',
            type: 'checkbox',
            checked: state.notifications === true,
            click: (item) => {
              state.notifications = item.checked
              persist()
              if (onApp()) win.webContents.send('recipe-room:preferences')
              menu()
            },
          },
          {
            label: 'Unread Count on Dock',
            type: 'checkbox',
            checked: state.badge !== false,
            click: (item) => {
              state.badge = item.checked
              app.dock?.setBadge(item.checked && lastUnread > 0 ? String(lastUnread) : '')
              persist()
              if (onApp()) win.webContents.send('recipe-room:preferences')
            },
          },
          {
            label: 'Open at Login',
            type: 'checkbox',
            checked: app.isPackaged && app.getLoginItemSettings().openAtLogin,
            enabled: app.isPackaged,
            click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
          },
          ...(!mac ? [{ label: 'Check for Updates…', click: () => void checkUpdates() }] : []),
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
    show: true,
    backgroundColor: chrome.color,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: chrome.color, symbolColor: chrome.ink, height: 44 },
    // The native buttons are 14px high; centre them in the same 44px strip as the web controls,
    // and start them where the sidebar's icons start.
    ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 16, y: 15 } } : {}),
    webPreferences: {
      preload: join(root, 'src/preload.cjs'),
      additionalArguments: [
        `--recipe-room-origin=${origin}`,
        `--recipe-room-version=${app.getVersion()}`,
        `--recipe-room-bundled=${bundled}`,
      ],
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: false,
    },
  })
  const contents = win.webContents
  contents.on('did-navigate-in-page', (_event, target, mainFrame) => {
    if (mainFrame && isApp(target)) {
      state.path = new URL(target).pathname + new URL(target).search + new URL(target).hash
      persist()
    }
  })
  contents.on('did-start-navigation', (_event, _url, inPlace, mainFrame) => {
    if (!mainFrame || inPlace) return
    signIn?.cancel()
    updatePage = false
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())
  const navigation = (event, target) => {
    if (contents.getURL() === offlineURL && target === 'recipe-room-desktop:retry') {
      event.preventDefault()
      loadApp()
    } else if (bundled && onApp() && fileLink(target, origin)) {
      event.preventDefault()
      contents.downloadURL(target)
    } else if (!isApp(target) || browserSignIn(target, origin)) {
      event.preventDefault()
      openExternal(target)
    }
  }
  contents.on('will-navigate', navigation)
  contents.on('will-redirect', navigation)
  contents.on('will-frame-navigate', (event) => {
    if (!event.isMainFrame && !isApp(event.url) && !(bundled && fileLink(event.url, origin))) event.preventDefault()
  })
  contents.setWindowOpenHandler(({ url: target }) => {
    if (bundled && onApp() && fileLink(target, origin)) contents.downloadURL(target)
    else if (onApp() && isApp(target) && !browserSignIn(target, origin) && !publicPage(target, origin)) loadApp(target)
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
  win.on('close', (event) => {
    remember()
    persist()
    if (!quitting && process.platform === 'darwin') {
      signIn?.cancel()
      event.preventDefault()
      win.hide()
    } else if (!quitting && onApp()) {
      event.preventDefault()
      void safeAction(() => {
        quitting = true
        win.close()
      })
    }
  })
  win.on('closed', () => {
    signIn?.cancel()
    win = undefined
  })
  const target = pendingPath || state.path
  pendingPath = undefined
  loadApp(target && isApp(new URL(target, origin).href) ? new URL(target, origin).href : url)
}

const validSender = (event) =>
  onApp() && event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame && isApp(event.senderFrame.url)
ipcMain.handle('recipe-room:auth-start', (event, provider, headers, invite) =>
  validSender(event) ? signIn.start(provider, headers, invite) : { ok: false, reason: 'forbidden' },
)
ipcMain.handle('recipe-room:auth-wait', (event, id) => (validSender(event) ? signIn.wait(id) : { ok: false, reason: 'forbidden' }))
ipcMain.handle('recipe-room:auth-link', (event, provider, access, proof, headers) =>
  validSender(event) ? signIn.link(provider, access, proof, headers) : { ok: false, reason: 'forbidden' },
)
ipcMain.handle('recipe-room:auth-code', (event, id, code) =>
  validSender(event) ? signIn.code(id, code) : { ok: false, reason: 'forbidden' },
)
ipcMain.on('recipe-room:auth-cancel', (event) => {
  if (validSender(event)) signIn.cancel()
})
ipcMain.on('recipe-room:close', (event) => {
  if (validSender(event)) win.close()
})
ipcMain.on('recipe-room:chrome', (event, value) => {
  if (!validSender(event)) return
  const chrome = chromeColors(value)
  if (!chrome) return
  nativeTheme.themeSource = chrome.themeSource
  win.setBackgroundColor(chrome.color)
  if (process.platform === 'win32') win.setTitleBarOverlay({ color: chrome.color, symbolColor: chrome.ink, height: 44 })
  state.chrome = chrome
  persist()
})

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  const receive = (value) => {
    const path = origin && recipeLink(value, origin)
    if (path) {
      if (onApp()) win.webContents.send('recipe-room:open-path', path)
      else {
        pendingPath = path
        if (initialized) {
          if (!win) makeWindow()
          else loadApp(new URL(path, origin).href)
        }
      }
      if (win) {
        if (win.isMinimized()) win.restore()
        win.show()
        win.focus()
      }
      return
    }
    if (!origin && typeof value === 'string' && value.startsWith('recipe-room:')) pendingPath = value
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
    for (const value of argv) receive(value)
    if (!initialized) return
    if (!win) makeWindow()
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })
  app.whenReady().then(async () => {
    try {
      const config = JSON.parse(readFileSync(join(root, 'config.json'), 'utf8'))
      url = appURL({ packaged: app.isPackaged, configured: config.url, development: process.env.RECIPE_ROOM_URL })
      origin = new URL(url).origin
      if (bundled) await installBundle(session.defaultSession, { directory: join(root, 'ui'), origin })
      signIn = new DesktopSignIn({ origin, open: (target) => shell.openExternal(target) })
      if (process.defaultApp) {
        if (process.argv[1])
          app.setAsDefaultProtocolClient(SIGN_IN_PROTOCOL, process.execPath, [fileURLToPath(new URL('../', import.meta.url))])
      } else app.setAsDefaultProtocolClient(SIGN_IN_PROTOCOL)
      if (process.defaultApp && process.argv[1]) app.setAsDefaultProtocolClient('recipe-room', process.execPath, [root])
      else app.setAsDefaultProtocolClient('recipe-room')
      try {
        state = JSON.parse(readFileSync(statePath, 'utf8'))
        if (!state || typeof state !== 'object' || Array.isArray(state)) state = {}
      } catch {
        state = {}
      }
      // Apply the saved choice before creating the first native window. Older
      // state/web pages without a choice keep following the system.
      nativeTheme.themeSource = chromeColors(state.chrome)?.themeSource ?? 'system'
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
      if (pendingPath?.startsWith('recipe-room:')) pendingPath = recipeLink(pendingPath, origin)
      for (const arg of process.argv) {
        const path = recipeLink(arg, origin)
        if (path) pendingPath = path
      }
      updates = new Updates({
        updater: updaterPackage.autoUpdater,
        nativeUpdater: autoUpdater,
        version: app.getVersion(),
        enabled: false,
        changed: (state) => {
          if (state === 'failed') quitting = false
          // A download says how far it is many times over in one state.
          if (state !== menuState) menu()
          if (onApp()) win.webContents.send('recipe-room:update', updates.status)
        },
        restart: (install) =>
          safeAction(() => {
            // Squirrel has already validated the update. It closes windows
            // before app.before-quit, so permit that close only after this save.
            quitting = true
            try {
              install()
            } catch (error) {
              quitting = false
              throw error
            }
          }, updatePage),
      })
      const requests = updateRequests(updates, validSender, () => {
        updatePage = true
      })
      for (const [channel, answer] of Object.entries(requests)) ipcMain.handle(channel, answer)
      menu()
      initialized = true
      makeWindow()
      if (bundled) {
        void checkCompatibility()
        setInterval(() => void checkCompatibility(), 5 * 60_000).unref()
      }
      // Signature inspection can be slow. Show the bundled interface first;
      // checking remains disabled until the installed app is verified.
      if (app.isPackaged && process.platform === 'darwin' && (await signedMac(dirname(dirname(dirname(process.execPath)))))) {
        updates.enabled = true
        updates.set('idle')
        setTimeout(() => void updates.check(), 30_000).unref()
        setInterval(() => void updates.check(), 6 * 60 * 60_000).unref()
      }
      app.on('activate', () => {
        if (!win) makeWindow()
        else {
          if (win.isMinimized()) win.restore()
          win.show()
          win.focus()
        }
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

// The page shows it in the app's own window. The system's message is left for
// a page that cannot: the offline one, or one that failed to draw, where an
// update may be the way out.
function showUpdates() {
  if (!updatePage || !onApp()) return false
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
  win.webContents.send('recipe-room:update-show')
  return true
}
async function restartToUpdate() {
  // Its window asks Later or Restart. Without it, the menu's own words are the
  // consent.
  if (showUpdates() || (await updates.install()) || updates.state !== 'failed') return
  await dialog.showMessageBox(win, { type: 'info', message: 'The update could not be installed. Nothing was changed. Try again later.' })
}
async function checkUpdates() {
  const checking = updates?.check()
  if (showUpdates()) return
  const status = await checking
  const messages = {
    unsigned: 'Automatic updates need a signed, installed macOS app. Install the first signed release by hand.',
    checking: 'Checking for an update…',
    available: 'An update is downloading in the background.',
    downloading: 'An update is downloading in the background.',
    verifying: 'The downloaded update is being verified.',
    restarting: 'Recipe Room is restarting to update.',
    ready: 'An update is ready. Choose Restart to Update when you are ready.',
    current: 'Recipe Room is up to date.',
    failed: 'The update could not be checked or verified. Try again later.',
  }
  await dialog.showMessageBox(win, { type: 'info', message: messages[status] || messages.failed })
}

// `pageSays`: the page explains a refusal itself, unless it never answered.
async function safeAction(action, pageSays = false) {
  if (preparing) return false
  preparing = true
  try {
    if (bundled && onApp()) {
      const id = randomUUID()
      const ready = await new Promise((resolve) => {
        const timer = setTimeout(() => {
          restartReply = undefined
          resolve(null)
        }, 10_000)
        restartReply = {
          id,
          done: (ok) => {
            clearTimeout(timer)
            restartReply = undefined
            resolve(ok)
          },
        }
        win.webContents.send('recipe-room:prepare-restart', id)
      })
      if (!ready) {
        if (!pageSays || ready === null)
          await dialog.showMessageBox(win, {
            type: 'warning',
            message: 'Recipe Room could not keep your unsaved text.',
            detail: 'The app will stay open. Save your work before trying again.',
          })
        return false
      }
    }
    await session.defaultSession.flushStorageData()
    action()
    return true
  } finally {
    preparing = false
  }
}
ipcMain.on('recipe-room:restart-ready', (event, id, ok) => {
  if (validSender(event) && restartReply?.id === id) restartReply.done(ok === true)
})
ipcMain.handle('recipe-room:preferences', (event) =>
  validSender(event) ? { notifications: state.notifications === true, badge: state.badge !== false } : null,
)
ipcMain.handle('recipe-room:notifications', (event, on) => {
  if (!validSender(event) || typeof on !== 'boolean') return false
  state.notifications = on
  persist()
  menu()
  return true
})
ipcMain.handle('recipe-room:badge-enabled', (event, on) => {
  if (!validSender(event) || typeof on !== 'boolean') return false
  state.badge = on
  app.dock?.setBadge(on && lastUnread > 0 ? String(lastUnread) : '')
  persist()
  menu()
  if (onApp()) win.webContents.send('recipe-room:preferences')
  return true
})
ipcMain.on('recipe-room:badge', (event, count) => {
  if (validSender(event) && Number.isSafeInteger(count) && count >= 0 && count <= 99999) {
    lastUnread = count
    app.dock?.setBadge(state.badge !== false && count > 0 ? String(count) : '')
  }
})
ipcMain.on('recipe-room:notify', (event, value) => {
  if (!validSender(event) || !state.notifications || !Notification.isSupported() || !value || typeof value !== 'object') return
  const { title, body, url: target, tag } = value
  if (
    typeof title !== 'string' ||
    title.length > 200 ||
    typeof body !== 'string' ||
    body.length > 1000 ||
    typeof target !== 'string' ||
    target.length > 2000
  )
    return
  let u
  try {
    u = new URL(target, origin)
  } catch {
    return
  }
  if (!isApp(u.href)) return
  if (win.isFocused() && win.isVisible() && sameScreen(u.href, win.webContents.getURL(), origin)) return
  const key = typeof tag === 'string' && tag.length <= 200 ? tag : u.pathname
  notices.get(key)?.close()
  const note = new Notification({ title, body, silent: false })
  notices.set(key, note)
  note.on('click', () => {
    if (!win) makeWindow()
    win.webContents.send('recipe-room:open-path', u.pathname + u.search + u.hash)
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })
  note.on('close', () => {
    if (notices.get(key) === note) notices.delete(key)
  })
  note.show()
})
app.on('before-quit', (event) => {
  if (quitting || !onApp()) return
  event.preventDefault()
  void safeAction(() => {
    quitting = true
    app.quit()
  })
})

ipcMain.on('recipe-room:recovery-copy', (event, text) => {
  if (validSender(event) && typeof text === 'string' && text.length <= 10_000_000) {
    if (text) clipboard.writeText(text)
    void dialog.showMessageBox(win, {
      message: text ? 'Recovered text copied to the clipboard.' : 'There is no recovered text for this account.',
    })
  }
})

let lastCompatibility = ''
async function checkCompatibility() {
  try {
    const build = JSON.parse(readFileSync(join(root, 'ui/BUILD-INFO.json'), 'utf8'))
    const response = await session.defaultSession.fetch(new URL('/health', origin).href, {
      bypassCustomProtocolHandlers: true,
      signal: AbortSignal.timeout(10_000),
      redirect: 'error',
    })
    if (!response.ok) return
    const status = compatibility(await response.json(), build.apiVersion)
    if (['unknown', 'compatible'].includes(status)) {
      lastCompatibility = ''
      return
    }
    if (lastCompatibility === status) return
    lastCompatibility = status
    const answer = await dialog.showMessageBox(win, {
      type: 'warning',
      message:
        status === 'app-old'
          ? 'Recipe Room needs an update to work with this server.'
          : 'This server needs an update to work with Recipe Room.',
      detail: 'Your saved data and unsent text stay on this device. You can check for an app update, or ask the server owner to update it.',
      buttons: ['Later', 'Check for Updates'],
      defaultId: 0,
      cancelId: 0,
    })
    if (answer.response === 1) await checkUpdates()
  } catch {
    /* An unreachable server is offline, not incompatible. */
  }
}
