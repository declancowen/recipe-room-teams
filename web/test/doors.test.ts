import { test } from 'node:test'
import assert from 'node:assert/strict'

/*
 * The doors a workspace's own domain keeps shut, pointed to at teams.reciperoom.io.
 * What is shut is the server's to say.
 */
const metas: Record<string, string> = {
  'recipe-room-host': 'studio',
  'recipe-room-host-name': 'Studio',
  'recipe-room-home': 'https://teams.reciperoom.io',
}
;(globalThis as { document?: unknown }).document = {
  querySelector: (q: string) => {
    const name = /name="([^"]+)"/.exec(q)?.[1] ?? ''
    return metas[name] ? { content: metas[name], getAttribute: () => metas[name] } : null
  },
}
const { staffAway, inviteAway } = await import('../src/data/doors.js')

test('putting somebody on a project points to teams.reciperoom.io only where the server says it is open there and shut here', () => {
  const path = '/studio/harbour/settings'
  const away = 'https://teams.reciperoom.io/studio/harbour/settings'
  assert.equal(staffAway({ can: [], can_off_host: ['project.member.add'] }, path), away)
  assert.equal(staffAway({ can: ['project.member.add'], can_off_host: [] }, path), null)
  assert.equal(staffAway({ can: [] }, path), null)
  // A member is pointed to adding a colleague, and to no invitation.
  assert.equal(inviteAway({ can: [], can_off_host: ['project.member.add'] }, path), null)
  assert.equal(inviteAway({ can: [], can_off_host: ['people.invite'] }, path), away)
})
