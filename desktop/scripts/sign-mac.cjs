// electron-builder 26.18 resolves the requested fingerprint but its default
// app signer passes the common name onward. Preserve the selected fingerprint
// when two valid identities have that same name. DMG signing already uses hash.
module.exports = async function signMac(options) {
  const fingerprint = process.env.RECIPE_ROOM_SIGNING_SHA1
  if (!/^[A-F0-9]{40}$/.test(fingerprint || '') || typeof options.identity !== 'string' || options.identity.toUpperCase() !== fingerprint)
    throw Error('Local signing requires the exact preflight-validated SHA-1 identity.')
  const { createRequire } = require('node:module')
  const { sign } = createRequire(require.resolve('electron-builder'))('app-builder-lib/out/codeSign/macCodeSign.js')
  return sign({ ...options, identity: fingerprint })
}
