// Regenerate on macOS from the repository's own mark, using only Node and OS tools.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'darwin') throw new Error('Regenerate the icons on macOS (sips and iconutil are built in).')
const root = fileURLToPath(new URL('../', import.meta.url))
const source = fileURLToPath(new URL('../../web/public/icon-1024.png', import.meta.url))
const assets = join(root, 'assets')
const iconset = join(root, '.scratch/icon.iconset')
mkdirSync(assets, { recursive: true })
mkdirSync(iconset, { recursive: true })
const run = (command, args) => {
  const result = spawnSync(command, args, { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(result.stderr || result.error?.message || `${command} failed`)
}
for (const size of [16, 32, 128, 256, 512]) {
  for (const scale of [1, 2]) {
    const target = join(iconset, `icon_${size}x${size}${scale === 2 ? '@2x' : ''}.png`)
    if (size * scale === 1024) copyFileSync(source, target)
    else run('sips', ['-z', String(size * scale), String(size * scale), source, '--out', target])
  }
}
run('iconutil', ['-c', 'icns', iconset, '-o', join(assets, 'icon.icns')])
// A PNG-compressed 256px ICO, supported by modern Windows and electron-builder.
const png = readFileSync(join(iconset, 'icon_256x256.png'))
const header = Buffer.alloc(22)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(1, 4)
header.writeUInt16LE(1, 10)
header.writeUInt16LE(32, 12)
header.writeUInt32LE(png.length, 14)
header.writeUInt32LE(22, 18)
writeFileSync(join(assets, 'icon.ico'), Buffer.concat([header, png]))
