// Explicit owner-invoked signing only. Never called by ordinary pack/start/test.
import { spawn, execFileSync } from 'node:child_process'
import { readFile, writeFile, stat, mkdtemp, rm } from 'node:fs/promises'
import { createPrivateKey } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { localIdentity } from './signing-policy.js'
const root = fileURLToPath(new URL('../', import.meta.url))
const flags = process.argv.slice(2)
if (flags.some((flag) => !['--arm64', '--x64', '--check'].includes(flag)))
  throw Error('Use --arm64, --x64 or --check; publishing is not supported.')
let temporary,
  child,
  cancelled = false
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    cancelled = true
    child?.kill('SIGTERM')
  })
function run(command, args, env) {
  if (cancelled) throw Error('Local signing cancelled.')
  return new Promise((resolve, reject) => {
    child = spawn(command, args, { cwd: root, env, stdio: 'inherit' })
    child.once('error', reject)
    child.once('exit', (code) => {
      child = undefined
      code === 0 ? resolve() : reject(Error('Local signing step failed; no release was published.'))
    })
  })
}
try {
  const settings = join(root, 'signing.local.json')
  let config
  try {
    if ((await stat(settings)).mode & 0o077) throw Error('permissions')
    config = JSON.parse(await readFile(settings, 'utf8'))
  } catch {
    throw Error('Create the ignored desktop/signing.local.json with mode 0600 as documented; no keychain or secret has been changed.')
  }
  if (
    !/^[A-Z0-9]{10}$/.test(config.apiKeyId || '') ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(config.apiIssuer || '') ||
    !isAbsolute(config.apiKeyPath || '')
  )
    throw Error('Local notarization needs an absolute .p8 path, Key ID and Issuer ID in the ignored settings.')
  const identities = execFileSync('/usr/bin/security', ['find-identity', '-v', '-p', 'codesigning'], { encoding: 'utf8' })
  const fingerprint = localIdentity(identities, config.identitySha1)
  const key = await readFile(config.apiKeyPath)
  if (createPrivateKey(key).asymmetricKeyType !== 'ec') throw Error('Use an App Store Connect API private key.')
  if (flags.includes('--check')) {
    console.log('Local signing identity and API key format passed preflight. Nothing was signed or notarized.')
  } else {
    temporary = await mkdtemp(join(tmpdir(), 'recipe-room-notary-'))
    const keyPath = join(temporary, `AuthKey_${config.apiKeyId}.p8`)
    await writeFile(keyPath, key, { mode: 0o600 })
    const env = {
      ...process.env,
      DESKTOP_RELEASE: '1',
      RECIPE_ROOM_SIGNING_SHA1: fingerprint,
      APPLE_API_KEY: keyPath,
      APPLE_API_KEY_ID: config.apiKeyId,
      APPLE_API_ISSUER: config.apiIssuer,
    }
    for (const name of [
      'CSC_LINK',
      'CSC_KEY_PASSWORD',
      'CSC_NAME',
      'APPLE_ID',
      'APPLE_APP_SPECIFIC_PASSWORD',
      'APPLE_TEAM_ID',
      'APPLE_KEYCHAIN',
      'APPLE_KEYCHAIN_PROFILE',
      'APPLE_API_KEY_P8',
    ])
      delete env[name]
    const arch = flags.filter((flag) => flag !== '--check')
    if (!arch.length) arch.push('--arm64', '--x64')
    await run('npm', ['run', 'build:ui'], env)
    await run('npm', ['run', 'check:config'], env)
    await rm(join(root, 'dist/local-signed'), { recursive: true, force: true })
    await run(
      join(root, 'node_modules/.bin/electron-builder'),
      [
        '--mac',
        ...arch,
        '--publish',
        'never',
        '-c.directories.output=dist/local-signed',
        '-c.forceCodeSigning=true',
        '-c.mac.notarize=true',
        `-c.mac.identity=${fingerprint}`,
        '-c.mac.sign=./scripts/sign-mac.cjs',
      ],
      env,
    )
    await run('/bin/bash', ['scripts/verify-mac.sh', 'dist/local-signed', ...arch.map((value) => value.slice(2))], env)
    console.log('Signed local artifacts verified in desktop/dist/local-signed. Nothing was published.')
  }
} catch (error) {
  // Do not print key material, local paths, identity names or fingerprints.
  console.error(
    error.message.startsWith('Create the ignored') ||
      error.message.startsWith('Choose a ') ||
      error.message.startsWith('The selected') ||
      error.message.startsWith('Local ') ||
      error.message.startsWith('Use an ')
      ? error.message
      : 'Local signing preflight or build failed. Check the private settings and owner-controlled credentials.',
  )
  process.exitCode = 1
} finally {
  if (temporary) await rm(temporary, { recursive: true, force: true })
}
