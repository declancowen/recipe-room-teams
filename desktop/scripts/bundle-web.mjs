import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const root = fileURLToPath(new URL('../../', import.meta.url))
if (!process.argv.includes('--copy-only')) {
  execFileSync('pnpm', ['--filter', '@tracker/shared-schema', 'build'], { cwd: root, stdio: 'inherit' })
  execFileSync('pnpm', ['--filter', '@tracker/web', 'build'], { cwd: root, stdio: 'inherit' })
}
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
const changed = execFileSync('git', ['status', '--porcelain', '--untracked-files=normal', '--', 'web', 'shared-schema', 'desktop'], {
  cwd: root,
  encoding: 'utf8',
}).trim()
if (process.env.DESKTOP_RELEASE === '1' && changed) throw Error('Release source must be clean before building the interface.')
const apiVersion = Number(/export const API_VERSION = (\d+)/.exec(readFileSync(join(root, 'shared-schema/src/primitives.ts'), 'utf8'))?.[1])
if (!Number.isSafeInteger(apiVersion)) throw Error('Cannot read the bundled API contract version.')
const out = join(root, 'desktop/ui')
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
cpSync(join(root, 'web/dist'), out, { recursive: true })
// A service worker must never download another interface over this bundle.
rmSync(join(out, 'sw.js'), { force: true })
writeFileSync(
  join(out, 'BUILD-INFO.json'),
  JSON.stringify({ commit, dirty: Boolean(changed), apiVersion, builtAt: new Date().toISOString() }, null, 2) + '\n',
)
console.log(`Bundled Recipe Room interface from ${commit}${changed ? ' (working changes)' : ''}`)
