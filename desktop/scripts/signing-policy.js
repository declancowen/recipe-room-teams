import { readFileSync } from 'node:fs'
export const expectedTeam = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).releaseTeamId
if (!/^[A-Z0-9]{10}$/.test(expectedTeam)) throw Error('Set the public release team in desktop/package.json.')

export function assertMacSigning(options, env = process.env) {
  if (options.identity === null) {
    if (env.DESKTOP_RELEASE === '1') throw Error('A desktop release cannot use an unsigned identity.')
    return
  }
  if (
    env.DESKTOP_RELEASE !== '1' ||
    !env.APPLE_API_KEY ||
    !env.APPLE_API_KEY_ID ||
    !env.APPLE_API_ISSUER ||
    env.APPLE_ID ||
    env.APPLE_APP_SPECIFIC_PASSWORD
  )
    throw Error('Signed macOS builds require the API-key release guard; use dist:mac:local or protected desktop CI.')
  if (env.GITHUB_ACTIONS === 'true') {
    if (!env.CSC_LINK || !env.CSC_KEY_PASSWORD || options.identity !== undefined || options.sign !== undefined)
      throw Error('Desktop CI requires its protected certificate and the default temporary-keychain signer.')
    return
  }
  const fingerprint = env.RECIPE_ROOM_SIGNING_SHA1
  if (
    !/^[A-F0-9]{40}$/.test(fingerprint || '') ||
    typeof options.identity !== 'string' ||
    options.identity.toUpperCase() !== fingerprint ||
    options.sign !== './scripts/sign-mac.cjs' ||
    env.CSC_LINK
  )
    throw Error('Local signed builds require the fingerprint-preserving dist:mac:local command; name selection is not allowed.')
}

export function localIdentity(output, fingerprint) {
  if (typeof fingerprint !== 'string' || !/^[a-f0-9]{40}$/i.test(fingerprint))
    throw Error('Choose a 40-character SHA-1 fingerprint in signing.local.json; identity names and automatic selection are not allowed.')
  const wanted = fingerprint.toUpperCase()
  const rows = [...output.matchAll(/^\s*\d+\)\s+([A-F0-9]{40})\s+"Developer ID Application:[^"\r\n]+\(([A-Z0-9]{10})\)"\s*$/gim)].filter(
    (match) => match[1].toUpperCase() === wanted,
  )
  if (rows.length !== 1)
    throw Error('The selected fingerprint must identify exactly one valid Developer ID Application identity; it is missing or ambiguous.')
  if (rows[0][2] !== expectedTeam) throw Error('The selected signing identity belongs to the wrong developer team.')
  return wanted
}
