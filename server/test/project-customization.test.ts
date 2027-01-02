import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/http/routes.js'
import { addPerson, asTableOwner, bearerFor, closeDb, makeOwner, makeProject, uuidv7 } from './helpers.js'
import type { ProjectViewConfig } from '@tracker/shared-schema'
import { issueApiToken } from '../src/auth/flows.js'

after(closeDb)
type Json = Record<string, any>
async function call(token: string, method: string, path: string, body?: unknown) {
  const r = await app.request(path, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  return { status: r.status, body: (await r.json()) as Json }
}
async function fixture() {
  const owner = await makeOwner(),
    project = await makeProject(owner.ctx, owner.workspaceId, 'Properties')
  const path = `/api/projects/${project}`
  const property = async (name: string, type: string, options: unknown[] = []) => {
    const r = await call(owner.token, 'POST', `${path}/properties`, { name, type, options, icon: 'tag' })
    assert.equal(r.status, 201, JSON.stringify(r.body))
    return r.body
  }
  const task = async (body: Json) => {
    const r = await call(owner.token, 'POST', `${path}/tasks`, body)
    assert.equal(r.status, 201, JSON.stringify(r.body))
    return r.body.id as string
  }
  const view = async (config: Partial<ProjectViewConfig> = {}, visibility = 'project', token = owner.token) => {
    const r = await call(token, 'POST', `${path}/views`, {
      name: `View ${uuidv7()}`,
      icon: 'list',
      visibility,
      config: {
        version: 1,
        layout: 'list',
        visible_fields: ['number'],
        group_by: 'status',
        group_order: [],
        hidden_groups: [],
        hide_empty_groups: false,
        sorts: [],
        filter_mode: 'all',
        filters: [],
        ...config,
      },
    })
    assert.equal(r.status, 201, JSON.stringify(r.body))
    return r.body
  }
  return { ...owner, project, path, property, task, view }
}

test('typed values are atomic, keys merge, explicit stale writes refuse, and used definitions preserve values', async () => {
  const f = await fixture(),
    yes = uuidv7(),
    no = uuidv7()
  const review = await f.property('Review', 'select', [
    { id: yes, name: 'Approved', color: 'green' },
    { id: no, name: 'No', color: 'red' },
  ])
  const count = await f.property('Count', 'number'),
    checked = await f.property('Verified', 'checkbox')
  const task = await f.task({ title: 'Original', properties: { [review.id]: yes.toUpperCase(), [checked.id]: false } })
  const read = () => call(f.token, 'GET', `/api/tasks/${task}`)
  assert.deepEqual((await read()).body.task.properties, { [review.id]: yes, [checked.id]: false })
  const invalid = await call(f.token, 'PATCH', `/api/tasks/${task}`, { title: 'Must not change', properties: { [count.id]: 'wrong type' } })
  assert.equal(invalid.status, 400)
  assert.equal((await read()).body.task.title, 'Original')
  const concurrent = await Promise.all([
    call(f.token, 'PATCH', `/api/tasks/${task}`, { properties: { [count.id]: 42 } }),
    call(f.token, 'PATCH', `/api/tasks/${task}`, { properties: { [checked.id]: true } }),
  ])
  assert.deepEqual(
    concurrent.map((r) => r.status),
    [200, 200],
  )
  assert.deepEqual((await read()).body.task.properties, { [review.id]: yes, [count.id]: 42, [checked.id]: true })
  const stale = await call(f.token, 'PATCH', `/api/tasks/${task}`, {
    base_updated_at: '2000-01-01T00:00:00.000Z',
    properties: { [count.id]: 7 },
  })
  assert.equal(stale.status, 409)
  assert.equal((await read()).body.task.properties[count.id], 42)
  const clear = await call(f.token, 'PATCH', `/api/tasks/${task}`, { properties: { [count.id]: null } })
  assert.equal(clear.status, 200)
  assert.equal((await read()).body.task.properties[count.id], undefined)
  const changedType = await call(f.token, 'PATCH', `${f.path}/properties/${review.id}`, {
    type: 'text',
    base_updated_at: review.updated_at,
  })
  assert.equal(changedType.status, 409)
  assert.equal(changedType.body.error.code, 'property_has_values')
  const removed = await call(f.token, 'PATCH', `${f.path}/properties/${review.id}`, {
    options: [{ id: no, name: 'No', color: 'red' }],
    base_updated_at: review.updated_at,
  })
  assert.equal(removed.status, 409)
  assert.equal(removed.body.error.code, 'option_in_use')
  const renamed = await call(f.token, 'PATCH', `${f.path}/properties/${review.id}`, {
    name: 'Quality review',
    base_updated_at: review.updated_at,
  })
  assert.equal(renamed.status, 200)
  assert.notEqual(renamed.body.updated_at, review.updated_at)
  assert.equal(
    (await call(f.token, 'PATCH', `${f.path}/properties/${review.id}`, { name: 'Lost rename', base_updated_at: review.updated_at })).status,
    409,
  )
  const copied = await call(f.token, 'POST', `/api/tasks/${task}/copy`, { project_id: f.project })
  assert.equal(copied.status, 201, JSON.stringify(copied.body))
  assert.deepEqual((await call(f.token, 'GET', `/api/tasks/${copied.body.id}`)).body.task.properties, {
    [review.id]: yes,
    [checked.id]: true,
  })
})

test('project and personal definitions respect actor/workspace boundaries and optimistic sharing', async () => {
  const f = await fixture(),
    member = await addPerson(f.ctx, f.workspaceId, 'member', [f.project])
  const token = await bearerFor(member.actorId, f.workspaceId)
  const rights = await call(token, 'GET', `${f.path}/properties`)
  assert.equal(rights.body.can_manage, false)
  assert.equal((await call(token, 'POST', `${f.path}/properties`, { name: 'Denied', type: 'text', icon: 'tag' })).status, 403)
  const own = await f.view({}, 'personal', token),
    shared = await f.view()
  const ours = await call(f.token, 'GET', `${f.path}/views`)
  assert.equal(
    ours.body.views.some((v: Json) => v.id === own.id),
    false,
    'owner cannot read somebody else’s personal view',
  )
  const theirs = await call(token, 'GET', `${f.path}/views`)
  assert.equal(theirs.body.can_create, true)
  assert.equal(theirs.body.can_share, false)
  assert.equal(theirs.body.views.find((v: Json) => v.id === own.id).can_edit, true)
  assert.equal(theirs.body.views.find((v: Json) => v.id === shared.id).can_edit, false)
  assert.equal(
    (await call(token, 'PATCH', `${f.path}/views/${own.id}`, { visibility: 'project', base_updated_at: own.updated_at })).status,
    403,
  )
  assert.equal((await call(f.token, 'GET', `${f.path}/tasks?saved_view=${own.id}`)).status, 404)
  assert.equal(
    (await call(token, 'PATCH', `${f.path}/views/${shared.id}`, { name: 'Denied', base_updated_at: shared.updated_at })).status,
    403,
  )
  const refused = await call(f.token, 'PATCH', `${f.path}/views/${shared.id}`, {
    visibility: 'personal',
    base_updated_at: shared.updated_at,
  })
  assert.equal(refused.status, 409)
  assert.equal(refused.body.error.code, 'shared_view_requires_copy')
  const other = await makeOwner()
  assert.equal((await call(other.token, 'GET', `${f.path}/properties`)).status, 404)
  assert.equal((await call(other.token, 'GET', `${f.path}/views`)).status, 404)
  assert.equal((await call(other.token, 'GET', `${f.path}/tasks?saved_view=${shared.id}`)).status, 404)
})

test('a saved view filters and sorts before paging, with nulls last in both directions and compatible per-column cursors', async () => {
  const f = await fixture(),
    bug = uuidv7(),
    update = uuidv7()
  const type = await f.property('Type', 'select', [
    { id: bug, name: 'Bug', color: 'red' },
    { id: update, name: 'Update', color: 'green' },
  ])
  const score = await f.property('Score', 'number')
  const first = uuidv7(),
    second = uuidv7(),
    tasks: string[] = []
  await asTableOwner()`insert into task_list(id, workspace_id, project_id, author_id, name, sort_key)
    values (${first}, ${f.workspaceId}, ${f.project}, ${f.ctx.actorId}, 'First', 'a0'), (${second}, ${f.workspaceId}, ${f.project}, ${f.ctx.actorId}, 'Second', 'a1')`
  for (let i = 0; i < 9; i++)
    tasks.push(
      await f.task({
        title: `Task ${i}`,
        list_id: i < 5 ? first : second,
        properties: { [type.id]: i === 2 ? update : bug, ...(i === 4 ? {} : { [score.id]: i }) },
      }),
    )
  const view = await f.view({
    filters: [{ field: `property:${type.id}`, operator: 'is', value: bug }],
    sorts: [{ field: `property:${score.id}`, direction: 'desc' }],
  })
  const found: string[] = []
  let cursor: string | null = null
  do {
    const r = await call(f.token, 'GET', `${f.path}/tasks?saved_view=${view.id}&limit=2${cursor ? `&cursor=${cursor}` : ''}`)
    assert.equal(r.status, 200, JSON.stringify(r.body))
    found.push(...r.body.tasks.map((t: Json) => t.id))
    cursor = r.body.next_cursor
  } while (cursor)
  assert.deepEqual(found, [tasks[8], tasks[7], tasks[6], tasks[5], tasks[3], tasks[1], tasks[0], tasks[4]])
  const ascending = await f.view({ ...view.config, sorts: [{ field: `property:${score.id}`, direction: 'asc' }] })
  const up = await call(f.token, 'GET', `${f.path}/tasks?saved_view=${ascending.id}&limit=20`)
  assert.deepEqual(
    up.body.tasks.map((t: Json) => t.id),
    [tasks[0], tasks[1], tasks[3], tasks[5], tasks[6], tasks[7], tasks[8], tasks[4]],
  )
  const board = await call(f.token, 'GET', `${f.path}/tasks?saved_view=${view.id}&by=list&limit=2`)
  assert.equal(board.status, 200, JSON.stringify(board.body))
  assert.equal(board.body.tasks.length, 4)
  const column = board.body.lists.find((l: Json) => l.id === first)
  assert.equal(column.total, 4)
  assert.ok(column.next_cursor)
  const next = await call(f.token, 'GET', `${f.path}/tasks?saved_view=${view.id}&list=${first}&limit=2&cursor=${column.next_cursor}`)
  assert.equal(next.status, 200, JSON.stringify(next.body))
  assert.deepEqual(
    next.body.tasks.map((t: Json) => t.id),
    [tasks[0], tasks[4]],
  )
  assert.equal(
    (await call(f.token, 'GET', `${f.path}/tasks?saved_view=${view.id}&list=${second}&cursor=${column.next_cursor}`)).status,
    400,
  )
  const newer = await call(f.token, 'PATCH', `${f.path}/views/${view.id}`, { name: 'Changed', base_updated_at: view.updated_at })
  assert.equal(newer.status, 200)
  assert.equal((await call(f.token, 'GET', `${f.path}/tasks?saved_view=${view.id}&list=${first}&cursor=${column.next_cursor}`)).status, 400)
})

test('list views retain a parent with a matching part; board/date reads match the parent, and local dates honor the reader’s zone', async () => {
  const f = await fixture(),
    member = await addPerson(f.ctx, f.workspaceId, 'member', [f.project])
  const token = await bearerFor(member.actorId, f.workspaceId)
  const parent = await f.task({ title: 'Parent', due_on: '2027-01-02' })
  const child = await f.task({ title: 'Child', parent_id: parent, assignee_ids: [member.actorId] })
  const mine = await f.view({ filters: [{ field: 'assignee', operator: 'is', value: 'me' }] })
  assert.deepEqual((await call(f.token, 'GET', `${f.path}/tasks?saved_view=${mine.id}`)).body.tasks, [])
  const kept = await call(token, 'GET', `${f.path}/tasks?saved_view=${mine.id}`)
  assert.equal(kept.status, 200, JSON.stringify(kept.body))
  assert.deepEqual(
    kept.body.tasks.map((t: Json) => t.id),
    [parent, child],
  )
  const range = await call(token, 'GET', `${f.path}/tasks?saved_view=${mine.id}&from=2027-01-01&to=2027-01-31`)
  assert.deepEqual(range.body.tasks, [])
  await asTableOwner()`update task set created_at = '2027-01-01T23:30:00Z' where id = ${parent}`
  const day = await f.view({ layout: 'calendar', filters: [{ field: 'created', operator: 'is', value: '2027-01-02' }] })
  const local = await call(f.token, 'GET', `${f.path}/tasks?saved_view=${day.id}&tz=Africa/Johannesburg`)
  assert.equal(local.status, 200, JSON.stringify(local.body))
  assert.ok(local.body.tasks.some((t: Json) => t.id === parent))
  const utc = await call(f.token, 'GET', `${f.path}/tasks?saved_view=${day.id}&tz=UTC`)
  assert.ok(!utc.body.tasks.some((t: Json) => t.id === parent))
})

test('archived properties do not broaden old views and cross-project values remain retained but hidden', async () => {
  const f = await fixture(),
    option = uuidv7(),
    p = await f.property('Kind', 'select', [{ id: option, name: 'Bug', color: 'red' }])
  const task = await f.task({ title: 'Retained', properties: { [p.id]: option } })
  const view = await f.view({ filters: [{ field: `property:${p.id}`, operator: 'is_not', value: option }] })
  const elsewhere = await makeProject(f.ctx, f.workspaceId, 'Elsewhere')
  await asTableOwner()`update task set project_id = ${elsewhere}, list_id = null where id = ${task}`
  assert.deepEqual((await call(f.token, 'GET', `/api/tasks/${task}`)).body.task.properties, {})
  const invalidType = await call(f.token, 'PATCH', `${f.path}/properties/${p.id}`, { type: 'text', base_updated_at: p.updated_at })
  assert.equal(invalidType.status, 409, JSON.stringify(invalidType.body))
  await asTableOwner()`update task set project_id = ${f.project} where id = ${task}`
  assert.equal((await call(f.token, 'GET', `/api/tasks/${task}`)).body.task.properties[p.id], option)
  assert.equal((await call(f.token, 'DELETE', `${f.path}/properties/${p.id}`, { base_updated_at: p.updated_at })).status, 200)
  assert.deepEqual((await call(f.token, 'GET', `${f.path}/tasks?saved_view=${view.id}`)).body.tasks, [])
  const rename = await call(f.token, 'PATCH', `${f.path}/views/${view.id}`, {
    name: 'Retained reference',
    base_updated_at: view.updated_at,
  })
  assert.equal(rename.status, 200)
  assert.deepEqual((await call(f.token, 'GET', `/api/tasks/${task}`)).body.task.properties, {})
  assert.equal(
    (await asTableOwner()`select value from task_property_value where task_id = ${task} and property_id = ${p.id}`)[0]?.value,
    option,
  )
})

test('typed multi-choice, false, dates and literal text filters agree with edits and reject foreign references', async () => {
  const f = await fixture(),
    a = uuidv7(),
    b = uuidv7()
  const tags = await f.property('Platforms', 'multi_select', [
    { id: a, name: 'iOS', color: 'gray' },
    { id: b, name: 'Web', color: 'blue' },
  ])
  const done = await f.property('Checked', 'checkbox'),
    date = await f.property('Completed on', 'date')
  const wanted = await f.task({
    title: "100% O'Reilly",
    properties: { [tags.id]: [a, b], [done.id]: false, [date.id]: { start: '2027-01-01T23:30:00.000Z' } },
  })
  await f.task({ title: 'Other', properties: { [tags.id]: [b], [done.id]: true } })
  const unset = await f.task({ title: 'Unset' })
  const view = await f.view({
    filters: [
      { field: `property:${tags.id}`, operator: 'any_of', value: [a] },
      { field: `property:${done.id}`, operator: 'is', value: false },
      { field: `property:${date.id}`, operator: 'is', value: '2027-01-02' },
      { field: 'title', operator: 'contains', value: "100% O'Reilly" },
    ],
  })
  const rows = await call(f.token, 'GET', `${f.path}/tasks?saved_view=${view.id}&tz=Africa/Johannesburg`)
  assert.equal(rows.status, 200, JSON.stringify(rows.body))
  assert.deepEqual(
    rows.body.tasks.map((t: Json) => t.id),
    [wanted],
  )
  const falseView = await f.view({ filters: [{ field: `property:${done.id}`, operator: 'is', value: false }] })
  assert.deepEqual(
    new Set((await call(f.token, 'GET', `${f.path}/tasks?saved_view=${falseView.id}`)).body.tasks.map((t: Json) => t.id)),
    new Set([wanted, unset]),
  )
  const elsewhere = await makeProject(f.ctx, f.workspaceId, 'Foreign')
  const foreign = await call(f.token, 'POST', `/api/projects/${elsewhere}/properties`, { name: 'Foreign', type: 'text', icon: 'tag' })
  const bad = await call(f.token, 'POST', `${f.path}/views`, {
    name: 'Invalid',
    icon: 'list',
    visibility: 'project',
    config: {
      ...view.config,
      visible_fields: [`property:${foreign.body.id}`],
    },
  })
  assert.equal(bad.status, 400)
  assert.equal((await call(f.token, 'PATCH', `/api/tasks/${wanted}`, { properties: { [tags.id]: [a, a.toUpperCase()] } })).status, 400)
})

test('date property sorting preserves time within one day across keyset pages', async () => {
  const f = await fixture(),
    date = await f.property('Source time', 'date')
  const early = await f.task({ title: 'Earlier', properties: { [date.id]: { start: '2027-01-02T09:00:00.000Z' } } })
  const late = await f.task({ title: 'Later', properties: { [date.id]: { start: '2027-01-02T10:00:00.000Z' } } })
  const view = await f.view({ sorts: [{ field: `property:${date.id}`, direction: 'asc' }] })
  const first = await call(f.token, 'GET', `${f.path}/tasks?saved_view=${view.id}&limit=1`)
  assert.equal(first.status, 200, JSON.stringify(first.body))
  assert.deepEqual(
    first.body.tasks.map((t: Json) => t.id),
    [early],
  )
  const next = await call(f.token, 'GET', `${f.path}/tasks?saved_view=${view.id}&limit=1&cursor=${first.body.next_cursor}`)
  assert.equal(next.status, 200, JSON.stringify(next.body))
  assert.deepEqual(
    next.body.tasks.map((t: Json) => t.id),
    [late],
  )
  assert.equal(next.body.next_cursor, null)
})

test('account cleanup retains departed editors who authored project properties or shared views', async () => {
  const f = await fixture(),
    propertyAuthor = uuidv7(),
    viewAuthor = uuidv7()
  const rollback = new Error('Discard the cleanup rehearsal transaction')
  await asTableOwner()
    .begin(async (tx) => {
      await tx`insert into actor(id, name) values (${propertyAuthor}, 'Previous property editor'), (${viewAuthor}, 'Previous view editor')`
      await tx`insert into project_property(id, workspace_id, project_id, created_by, name, type, icon)
      values (${uuidv7()}, ${f.workspaceId}, ${f.project}, ${propertyAuthor}, 'Retained property', 'text', 'text')`
      const config = {
        version: 1,
        layout: 'list',
        visible_fields: ['number'],
        group_by: 'status',
        sorts: [],
        filter_mode: 'all',
        filters: [],
      }
      await tx`insert into project_view(id, workspace_id, project_id, created_by, name, icon, visibility, config)
      values (${uuidv7()}, ${f.workspaceId}, ${f.project}, ${viewAuthor}, 'Retained view', 'list', 'project', ${tx.json(config)})`
      await tx`select purge_orphan_actors()`
      const kept = await tx<{ id: string }[]>`select id from actor where id = any(${[propertyAuthor, viewAuthor]}::uuid[])`
      assert.deepEqual(new Set(kept.map((a) => a.id)), new Set([propertyAuthor, viewAuthor]))
      // The global cleanup's other effects stay inside this rolled-back fixture.
      throw rollback
    })
    .catch((error: unknown) => {
      if (error !== rollback) throw error
    })
})

test('MCP exposes the same property/view contract and read-only credentials cannot write it', async () => {
  const f = await fixture(),
    token = await issueApiToken(f.ctx.actorId, f.workspaceId, 'Customization', [f.project])
  const readOnly = await issueApiToken(f.ctx.actorId, f.workspaceId, 'Reader', [f.project], 1, null, true)
  let nextId = 0
  const tool = async (bearer: string, name: string, args: Json) => {
    const r = await call(bearer, 'POST', '/mcp', { jsonrpc: '2.0', id: ++nextId, method: 'tools/call', params: { name, arguments: args } })
    return r.body.result as { content: { text: string }[]; isError?: boolean }
  }
  const made = await tool(token, 'create_project_property', { project_id: f.project, name: 'Estimate', type: 'number', icon: 'hash' })
  assert.equal(made.isError, undefined, JSON.stringify(made))
  const text = made.content[0]!.text
  const property = JSON.parse(text.split('\n')[1]!) as { id: string }
  const task = await f.task({ title: 'Through tools' })
  const changed = await tool(token, 'update_task', { task_id: task, properties: { [property.id]: 3 } })
  assert.equal(changed.isError, undefined, JSON.stringify(changed))
  assert.equal((await call(f.token, 'GET', `/api/tasks/${task}`)).body.task.properties[property.id], 3)
  assert.equal((await call(readOnly, 'POST', `${f.path}/properties`, { name: 'No', type: 'number', icon: 'hash' })).status, 403)
  const listed = await tool(readOnly, 'list_project_properties', { project_id: f.project })
  assert.ok(listed.content[0]!.text.includes('Estimate'))
  const refused = await tool(readOnly, 'create_project_property', { project_id: f.project, name: 'No', type: 'number', icon: 'hash' })
  assert.ok(!refused || refused.isError)
})
