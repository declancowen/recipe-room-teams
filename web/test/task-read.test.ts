import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setSession } from '../src/data/api.js'
import { recall } from '../src/data/memory.js'
import { markEdited, readingTask, readTask, seen, type Read } from '../src/ui/taskDetail/model.js'

test('a task read is shared until an edit requires a newer one', async (t) => {
  const id = 'task-read-order'
  t.mock.method(Date, 'now', () => 1_000)
  const pending: ((value: Response) => void)[] = []
  t.mock.method(globalThis, 'fetch', () => new Promise<Response>((resolve) => pending.push(resolve)))
  setSession({ access_token: 'fixture', refresh_token: 'fixture', actor_id: 'fixture', workspace_id: 'fixture' })
  const answer = (title: string) =>
    new Response(
      JSON.stringify({
        task: { id, title, author_id: 'fixture', body: null },
        steps: [],
        comments: [],
        time: [],
      }),
    )

  try {
    const first = readTask(id)
    assert.equal(readTask(id), first, 'hover and panel share one request')
    await new Promise(setImmediate)
    assert.equal(pending.length, 1)

    markEdited(id)
    assert.equal(readingTask(id), undefined)
    const fresh = readTask(id)
    assert.notEqual(fresh, first, 'a read before an edit cannot satisfy its refresh')
    await new Promise(setImmediate)
    assert.equal(pending.length, 2)

    pending[0]!(answer('Before the edit'))
    await first
    assert.equal(readingTask(id), fresh, 'the older completion cannot remove the newer in-flight read')
    assert.equal(readTask(id), fresh)
    assert.equal(recall<Read>(`task:${id}`), null, 'an older answer is not remembered')

    pending[1]!(answer('After the edit'))
    await fresh
    seen({ id, title: 'A thinner list row' })
    assert.equal(recall<Read>(`task:${id}`)?.task.title, 'After the edit')
    assert.equal(readingTask(id), undefined)
  } finally {
    setSession(null)
  }
})
