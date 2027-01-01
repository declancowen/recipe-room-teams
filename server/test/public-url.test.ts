import { test } from 'node:test'
import assert from 'node:assert/strict'
import { botAgent } from '../src/publicUrl.js'

test('the link previewer names this server, or only itself', () => {
  assert.equal(botAgent('https://teams.reciperoom.io'), 'RecipeRoomBot/1.0 (+https://teams.reciperoom.io)')
  assert.equal(botAgent('https://recipe-room.example.org'), 'RecipeRoomBot/1.0 (+https://recipe-room.example.org)')
  assert.equal(botAgent(''), 'RecipeRoomBot/1.0')
})
