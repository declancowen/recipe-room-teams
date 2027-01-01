import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withoutTokens } from '../src/fields.js'
import { mask } from '../src/mask.js'
import { credentialDirs } from '../src/basics.js'

test('both generations of credential variables remain excluded from child environments', () => {
  const env = {
    TUFF_TOKEN: 'old',
    TUFF_AGENT_TOKEN: 'old-agent',
    RECIPE_ROOM_TOKEN: 'new',
    RECIPE_ROOM_AGENT_TOKEN: 'new-agent',
    KEEP: 'yes',
  }
  assert.deepEqual(withoutTokens(env), { KEEP: 'yes' })
})

test('old credential directory remains guarded beside the canonical directory', () => {
  assert.deepEqual(credentialDirs('/synthetic'), ['/synthetic/.config/recipe-room', '/synthetic/.config/tuff'])
})

test('old and canonical prefixed credentials stay masked', () => {
  for (const prefix of ['tuff_', 'recipe_room_']) {
    const token = prefix + 'syntheticsecret123456789'
    assert.equal(mask(token).includes(token), false)
  }
})
