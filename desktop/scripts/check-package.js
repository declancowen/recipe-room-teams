import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { appURL } from '../src/policy.js'

export default function checkPackage() {
  const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'))
  appURL({ packaged: true, configured: config.url })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    checkPackage()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
