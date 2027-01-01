// Two invocations (old/new) give the reviewer exactly two isolated windows.
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
const mode = process.argv[2]
if (!['old', 'new'].includes(mode)) throw Error('Use: node desktop/scripts/compare.mjs old|new')
const root = fileURLToPath(new URL('../../', import.meta.url))
const temporary = mkdtempSync(join(tmpdir(), 'recipe-room-compare-' + mode + '-'))
mkdirSync(join(temporary, 'data'))
let source = join(root, 'desktop/src/main.js')
if (mode === 'old') {
  const archive = spawnSync('git', ['archive', '9d5c9686', 'desktop'], { cwd: root, maxBuffer: 4 * 1024 * 1024 })
  if (archive.status !== 0) throw Error('The review base 9d5c9686 is unavailable.')
  const unpack = spawnSync('tar', ['-x', '-C', temporary], { input: archive.stdout })
  if (unpack.status !== 0) throw Error('Cannot unpack the old desktop app.')
  symlinkSync(join(root, 'desktop/node_modules'), join(temporary, 'desktop/node_modules'))
  source = join(temporary, 'desktop/src/main.js')
}
writeFileSync(join(temporary, 'package.json'), JSON.stringify({ type: 'module', main: 'entry.mjs' }))
writeFileSync(
  join(temporary, 'entry.mjs'),
  `import {app} from 'electron';app.setPath('appData',${JSON.stringify(join(temporary, 'data'))});app.setAsDefaultProtocolClient=()=>true;await import(${JSON.stringify(pathToFileURL(source).href)});`,
)
const env = {
  ...process.env,
  TUFF_URL: 'http://127.0.0.1:8811',
  RECIPE_ROOM_BUNDLED: mode === 'new' ? '1' : '0',
  RECIPE_ROOM_USER_DATA: join(temporary, 'new-profile'),
}
delete env.ELECTRON_RUN_AS_NODE
const child = spawn(createRequire(import.meta.url)('electron'), [temporary], { env, stdio: 'inherit' })
console.log(
  `${mode === 'old' ? 'Old web wrapper' : 'New bundled app'}: local server 8811, isolated disposable profile. Electron PID ${child.pid}. Quit this app or stop this command when finished.`,
)
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill('SIGTERM'))
child.once('exit', (code) => {
  rmSync(temporary, { recursive: true, force: true })
  process.exitCode = code || 0
})
