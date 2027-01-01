import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chipsFor } from '../src/ui/tasks/rowRenderer.jsx'

/* How many labels a task's row names in its 150 pixels. */

const row = (...names: string[]) => chipsFor(names.map((name) => ({ name })))

test('a row names two labels where both can be read, and one where the second could not', () => {
  assert.equal(row('Bug'), 1)
  assert.equal(row('Bug', 'Improvement'), 2)
  assert.equal(row('Bug', 'Improvement', 'Design'), 2)
  /* The second was drawn as an empty pill. */
  assert.equal(row('Admin & Operations', 'Bug'), 1)
  assert.equal(row('デザインシステム', 'Bug'), 1)
})
