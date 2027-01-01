// Shared loopback-only sign-in for the two real-backend desktop acceptance
// journeys. Credentials come from the public disposable seed, never .env.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function signInLocal(page) {
  assert.equal(new URL(page.url()).origin, 'http://127.0.0.1:8811', 'Desktop QA sign-in must stay on the disposable server.')
  const seed = await readFile(new URL('../../server/scripts/dev.ts', import.meta.url), 'utf8')
  const password = /const PASSWORD = '([^']+)'/.exec(seed)?.[1]
  if (!password) throw Error('Cannot find the disposable desktop fixture password.')
  await page.locator('input[type=email]').fill('dev@example.com')
  await page.locator('input[type=password]').fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.locator('[data-top-bar]').waitFor()
}
