// Runs the exact packaged main/preload/UI, without launching production or
// changing the package. Start local-server.mjs first; no global app data used.
import assert from 'node:assert/strict'
import { _electron } from '@playwright/test'
import { createRequire } from 'node:module'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { signInLocal } from './qa-sign-in.mjs'
if (!process.argv[2]) throw Error('Pass the unsigned Recipe Room.app path.')
const archive = join(resolve(process.argv[2]), 'Contents/Resources/app.asar')
const origin = 'http://127.0.0.1:8811'
assert.equal((await fetch(origin + '/health')).ok, true, 'Start the disposable local-server.mjs first.')
const temporary = await mkdtemp(join(tmpdir(), 'recipe-room-packaged-'))
let electron
try {
  const metadata = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  await writeFile(join(temporary, 'package.json'), JSON.stringify({ ...metadata, main: 'entry.mjs' }))
  await writeFile(
    join(temporary, 'entry.mjs'),
    `import {app} from 'electron';import {readFileSync} from 'node:fs';app.setAsDefaultProtocolClient=()=>true;const archive=${JSON.stringify(archive)};globalThis.qaPackage={build:JSON.parse(readFileSync(archive+'/ui/BUILD-INFO.json','utf8')),metadata:JSON.parse(readFileSync(archive+'/package.json','utf8'))};await import(${JSON.stringify(pathToFileURL(join(archive, 'src/main.js')).href)});`,
  )
  const env = { ...process.env, RECIPE_ROOM_URL: origin, RECIPE_ROOM_BUNDLED: '1', RECIPE_ROOM_USER_DATA: join(temporary, 'profile') }
  delete env.ELECTRON_RUN_AS_NODE
  electron = await _electron.launch({ executablePath: createRequire(import.meta.url)('electron'), args: [temporary], env })
  const page = await electron.firstWindow()
  await page.waitForFunction(() => window.recipeRoomDesktop?.bundled)
  assert.equal(await page.evaluate(() => window.recipeRoomDesktop.version), metadata.version)
  assert.equal(await electron.evaluate(({ app }) => app.getVersion()), metadata.version)
  assert.equal(new URL(page.url()).origin, origin)
  const packed = await electron.evaluate(({ BrowserWindow }) => {
    const { build, metadata } = globalThis.qaPackage
    const { sandbox, contextIsolation, webSecurity, nodeIntegration } = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences()
    return { build, repository: metadata.repository.url, sandbox, contextIsolation, webSecurity, nodeIntegration }
  })
  assert.match(packed.build.commit, /^[a-f0-9]{40}$/)
  assert.equal(packed.build.dirty, false)
  assert.equal(packed.repository, metadata.repository.url)
  assert.deepEqual([packed.sandbox, packed.contextIsolation, packed.webSecurity, packed.nodeIntegration], [true, true, true, false])
  await signInLocal(page)
  await page.getByText('Packaging mock with the second lockup', { exact: true }).first().waitFor()
  await page.evaluate(() => {
    localStorage.setItem('tools-width-shut', '0')
    localStorage.setItem('open-tasks-in', 'side')
  })
  await page.reload()
  await page.locator('aside [data-project]').filter({ hasText: 'Website' }).first().click()
  await page.getByTestId('tool-tasks').click()
  const minimum = await electron.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0]
    const [width, height] = win.getMinimumSize()
    win.setSize(width, height)
    return { width, height }
  })
  await page.locator('[data-tools-column]').waitFor()
  assert.equal(await page.locator('[data-tools-column]').getAttribute('data-folded'), null)
  await page.waitForFunction(() => {
    const bar = document.querySelector('[data-tool-row]')
    if (!bar?.lastElementChild) return false
    const room = bar.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(bar).paddingRight)
    return bar.lastElementChild.getBoundingClientRect().right <= room + 1 && document.documentElement.scrollWidth <= innerWidth + 1
  })
  await page.getByTestId('view-menu').click()
  await page.getByTestId('view-panel').waitFor()
  await page.keyboard.press('Escape')
  await page.getByTestId('filter-menu').click()
  await page.getByTestId('filter-panel').waitFor()
  await page.keyboard.press('Escape')
  console.log(`PASS: Tasks toolbar fits the native minimum ${minimum.width}x${minimum.height} with tools open; View and Filter work`)
  await page.locator('[data-open-task]').first().click()
  await page.waitForFunction(() => document.querySelector('[data-testid="task-body"]')?.getAttribute('contenteditable') === 'true')
  const inMargin = () =>
    page.waitForFunction(() => {
      const frame = document.querySelector('[data-task-in]')?.getBoundingClientRect()
      const body = document.querySelector('[data-testid="task-body"]')?.getBoundingClientRect()
      const plus = document.querySelector('[data-testid="block-menu"]')?.getBoundingClientRect()
      return frame && body && plus && plus.left >= frame.left && plus.right <= body.left + 1
    })
  await page.getByTestId('task-body').click()
  await inMargin()
  await page.getByTestId('block-menu').click()
  await page.getByTestId('block-list').waitFor()
  await page.keyboard.press('Escape')
  await page.getByTestId('task-in-centre').click()
  await page.getByTestId('task-body').click()
  await inMargin()
  await page.getByTestId('block-menu').click()
  await page.getByTestId('block-list').waitFor()
  await page.keyboard.press('Escape')
  console.log('PASS: editor plus stays inside side/centre peeks, clear of words, and opens its block menu')
  console.log(
    `PASS: exact packaged main/preload/UI, clean source ${packed.build.commit}, canonical repository, isolated local password sign-in and stored task; all security preferences retained`,
  )
} finally {
  await electron?.close()
  await rm(temporary, { recursive: true, force: true })
}
