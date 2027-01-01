import { readFileSync, existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { releaseRepository } from '../src/updates.js'
import { appURL } from '../src/policy.js'
import { assertMacSigning } from './signing-policy.js'

export default function checkPackage(context) {
  if (context?.electronPlatformName === 'darwin') {
    const options = context.packager.platformSpecificBuildOptions
    assertMacSigning(options)
    if (options.identity !== null) {
      const key = statSync(process.env.APPLE_API_KEY)
      if (!key.isFile() || key.mode & 0o077) throw Error('The temporary notarization key must be a private 0600 file.')
    }
  }
  if (!releaseRepository) throw Error('The desktop release repository is missing.')
  const metadata = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  if (metadata.productName !== 'Recipe Room' || metadata.build.appId !== 'co.cowen.reciperoom')
    throw Error('Keep the Recipe Room name and stable app identity when releasing an update.')
  const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'))
  const u = new URL(appURL({ packaged: true, configured: config.url }))
  if (u.pathname !== '/' || u.search || u.hash) throw Error('The server URL must be an HTTPS origin without a path, query or fragment.')
  const build = JSON.parse(readFileSync(new URL('../ui/BUILD-INFO.json', import.meta.url), 'utf8'))
  if (!/^[a-f0-9]{40}$/.test(build.commit) || !Number.isSafeInteger(build.apiVersion))
    throw Error('Build the interface with npm run build:ui before packaging.')
  if (!existsSync(new URL('../ui/index.html', import.meta.url)) || existsSync(new URL('../ui/sw.js', import.meta.url)))
    throw Error('The bundled interface is missing or contains a service worker.')
  if (process.env.DESKTOP_RELEASE === '1') {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: fileURLToPath(new URL('../../', import.meta.url)),
      encoding: 'utf8',
    }).trim()
    if (build.dirty || build.commit !== head) throw Error('The bundled interface must match this clean release commit.')
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    checkPackage()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
