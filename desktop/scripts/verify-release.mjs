import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { validUpdate } from '../src/updates.js'
const require = createRequire(import.meta.url)
const yaml = createRequire(require.resolve('electron-updater'))('js-yaml')
const directory = process.argv[2] || 'dist'
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
const metadataPath = join(directory, 'latest-mac.yml')
const info = yaml.load(readFileSync(metadataPath, 'utf8'))
const requested = process.argv.filter((arg) => arg.startsWith('--arch=')).map((arg) => arg.slice(7))
if (requested.some((arch) => !['arm64', 'x64'].includes(arch))) throw Error('Expected arm64 or x64 update artifacts.')
const architectures = requested.length ? [...new Set(requested)] : ['arm64', 'x64']
if (info.version !== version || !Array.isArray(info.files)) throw Error('Update metadata does not match the app version.')
for (const file of info.files) {
  if (typeof file.url !== 'string' || basename(file.url) !== file.url || !/^Recipe-Room-[\w.-]+\.(zip|dmg)$/.test(file.url))
    throw Error('Unexpected update asset path.')
  const bytes = readFileSync(join(directory, file.url))
  const hash = createHash('sha512').update(bytes).digest('base64')
  if (process.argv.includes('--refresh')) {
    file.sha512 = hash
    file.size = bytes.length
  } else if (file.sha512 !== hash || file.size !== bytes.length) throw Error('Update checksum or size does not match an artifact.')
}
if (!validUpdate(info, version, '0.0.0')) throw Error('Invalid update metadata.')
for (const arch of architectures)
  for (const ext of ['zip', 'dmg']) {
    const name = `Recipe-Room-${version}-${arch}.${ext}`
    if (!info.files.some((f) => f.url === name)) throw Error(`Update metadata is missing ${arch} ${ext}.`)
  }
if (process.argv.includes('--refresh')) {
  const primary = info.files.find((f) => f.url === info.path)
  if (!primary) throw Error('The update path is absent from files.')
  info.sha512 = primary.sha512
  writeFileSync(metadataPath, yaml.dump(info))
}
const names = readdirSync(directory)
  .filter((n) => /\.(dmg|zip)$/.test(n) || n === 'latest-mac.yml' || n.endsWith('.zip.blockmap'))
  .sort()
writeFileSync(
  join(directory, 'SHA256SUMS'),
  names
    .map(
      (n) =>
        `${createHash('sha256')
          .update(readFileSync(join(directory, n)))
          .digest('hex')}  ${n}`,
    )
    .join('\n') + '\n',
)
console.log(`Verified ${architectures.join(' and ')}, installer sizes and update checksums.`)
