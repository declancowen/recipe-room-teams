#!/usr/bin/env node
// Prepare this checkout's plugins for one server. No network, credentials,
// package registry or external repository is used. Stable tool IDs stay tuff.
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { bundle } from './build.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const MARKER = '.recipe-room-prepared.json'
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const write = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')

export function prepare({ server, out }) {
  if (!server || !out) throw new Error('Use --server <your HTTPS origin> --out <local marketplace directory>.')
  const origin = new URL(server)
  if (origin.username || origin.password || origin.search || origin.hash || origin.pathname !== '/') throw new Error('Give a server origin without credentials, path, query or fragment.')
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
  if (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && local)) throw new Error('Use HTTPS, or HTTP on localhost for a local trial.')
  if (origin.hostname.endsWith('.invalid')) throw new Error('Set the real server origin, not the template placeholder.')
  const target = resolve(out)
  if (target === HERE || HERE.startsWith(target + '/') || target.startsWith(HERE + '/')) throw new Error('Choose an output directory separate from the source.')
  // Existing output is replaceable only when this tool owns it; never follow a link.
  const present = lstatSync(target, { throwIfNoEntry: false })
  if (present) {
    if (present.isSymbolicLink() || !present.isDirectory()) throw new Error('Output must be a plain directory.')
    if (readdirSync(target).length && (!existsSync(join(target, MARKER)) || json(join(target, MARKER)).source !== 'declancowen/tuff')) {
      throw new Error('Output contains unrelated files. Choose an empty directory.')
    }
  }
  mkdirSync(dirname(target), { recursive: true })
  const temp = mkdtempSync(join(dirname(target), '.recipe-room-prepare-'))
  let backup
  try {
    for (const entry of ['.claude-plugin', '.agents', 'claude', 'codex', 'directory', 'README.md']) cpSync(join(HERE, entry), join(temp, entry), { recursive: true })
    const license = readFileSync(join(HERE, '../LICENSE'))
    // Bake the chosen server into both the hook default and its environment.
    // The existing token/server-file guard still decides whether to send a token.
    const raw = bundle()
    const declaration = "const DEFAULT_SERVER = 'https://usetuff.com'"
    if (!raw.includes(declaration)) throw new Error('Hook default changed; update the preparation step before installing.')
    const hook = raw.replace(declaration, `const DEFAULT_SERVER = ${JSON.stringify(origin.origin)}`).replace(
      '#!/usr/bin/env node\n', `#!/usr/bin/env node\nprocess.env.TUFF_SERVER = ${JSON.stringify(origin.origin)}\n`,
    )
    for (const folder of ['claude', 'codex', 'directory']) {
      const root = join(temp, folder)
      const mcp = json(join(root, '.mcp.json'))
      mcp.mcpServers.tuff.url = `${origin.origin}/mcp`
      write(join(root, '.mcp.json'), mcp)
      const manifest = join(root, folder === 'codex' ? '.codex-plugin' : '.claude-plugin', 'plugin.json')
      const metadata = json(manifest)
      if (metadata.network) metadata.network.hosts = [origin.hostname]
      write(manifest, metadata)
      writeFileSync(join(root, 'LICENSE'), license)
      if (folder !== 'directory') writeFileSync(join(root, 'hook.mjs'), hook)
    }
    write(join(temp, MARKER), { source: 'declancowen/tuff', server: origin.origin })
    if (existsSync(target)) {
      backup = mkdtempSync(join(dirname(target), '.recipe-room-previous-'))
      rmSync(backup, { recursive: true })
      renameSync(target, backup)
    }
    renameSync(temp, target)
    if (backup) rmSync(backup, { recursive: true, force: true })
    return target
  } catch (error) {
    if (backup && !existsSync(target)) renameSync(backup, target)
    throw error
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { server: { type: 'string' }, out: { type: 'string' } } })
    console.log(prepare(values))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
