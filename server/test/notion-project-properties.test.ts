import { test } from 'node:test'
import assert from 'node:assert/strict'
import { v7 as uuidv7 } from 'uuid'
import { buildPlan, reconcile, PRODUCT } from '../scripts/notion-project-properties.mjs'

function sourceFixture() {
  const workspace = 'b55a0207-552a-8123-a3af-0003631b37f3',
    source = '4b4a0207-552a-826c-b8fd-874a2828391c'
  const fields = {
    Review: ['Approved'],
    Type: ['Bug', 'Improve', 'Update'],
    Feature: ['Search'],
    Device: ['Mobile'],
    Platform: ['iOS'],
    Build: ['165'],
    Release: ['1.0.12'],
  }
  const schema = Object.fromEntries(
    Object.entries(fields).map(([name, names]) => [
      name,
      {
        name,
        type: ['Device', 'Platform', 'Build', 'Release'].includes(name) ? 'multi_select' : 'select',
        options: names.map((name) => ({ name, color: 'blue' })),
      },
    ]),
  )
  schema.Status = { name: 'Status', type: 'select', options: [{ name: 'Complete', color: 'green' }] }
  const row = (id: string) => ({
    id,
    url: `https://app.notion.com/p/${id.replaceAll('-', '')}`,
    Created: '2026-12-01 23:30:00Z',
    Review: 'Approved',
    Type: 'Bug',
    Feature: 'Search',
    Device: '["Mobile"]',
    Platform: '["iOS"]',
    Build: '["165"]',
    Release: '["1.0.12"]',
    'date:Completed on:start': '2026-12-02',
    'date:Completed on:end': null,
    Status: 'Complete',
    Priority: 'High',
  })
  const rows = [row(uuidv7()), row(uuidv7())],
    mapping = Object.fromEntries(rows.map((r, i) => [r.url, { id: uuidv7(), number: i + 1 }]))
  const view = (name: string, property: string) => ({
    name,
    type: 'table',
    displayProperties: ['Issue', 'Status', 'Type', 'Created', 'Completed on'],
    groupBy: {
      property,
      groupOrder: property === 'Status' ? ['Complete', null] : ['Approved', null],
      hiddenGroups: [null],
      hideEmptyGroups: false,
    },
  })
  return {
    source: { workspace, source, rows, fetchedAt: '2027-01-02T10:00:00Z' },
    configuration: {
      workspace,
      schema: { schema },
      views: [
        view('Fixes', 'Status'),
        view('Bugs', 'Status'),
        view('Review', 'Review'),
        view('Features', 'Status'),
        { name: 'Dashboard', type: 'dashboard' },
      ],
    },
    mapping,
    previous: { lists: { Complete: uuidv7() } },
  }
}

test('the captured source becomes distinct typed buckets, original dates and supported shared views', () => {
  const f = sourceFixture(),
    plan = buildPlan(f)
  assert.equal(plan.expected_tasks, 2)
  assert.equal(plan.properties.length, 9)
  assert.equal(plan.tasks[0]!.task_id, f.mapping[f.source.rows[0]!.url]!.id)
  assert.deepEqual(plan.tasks[0]!.properties['Created (Notion)'], { start: '2026-12-01T23:30:00.000Z' })
  assert.deepEqual(plan.tasks[0]!.properties['Completed on'], { start: '2026-12-02', end: null })
  assert.ok(Array.isArray(plan.tasks[0]!.properties.Platform))
  assert.ok(Array.isArray(plan.tasks[0]!.properties.Device))
  assert.equal(plan.tasks[0]!.properties.Platform.length, 1)
  assert.equal(plan.tasks[0]!.properties.Device.length, 1)
  assert.notEqual(plan.tasks[0]!.properties.Platform[0], plan.tasks[0]!.properties.Device[0])
  assert.deepEqual(
    plan.views.map((v: { name: string }) => v.name),
    ['Fixes', 'Bugs', 'Review', 'Features', 'Assigned'],
  )
  assert.deepEqual(plan.views.at(-1)!.config.filters, [{ field: 'assignee', operator: 'is', value: 'me' }])
  assert.deepEqual(buildPlan(f), plan, 'option identity is deterministic on resume')
  f.source.rows[0]!.Platform = '["Unknown"]'
  assert.throws(() => buildPlan(f), /Unknown source option/)
})

test('the source and existing-task identity map must be a complete bijection in the active workspace', () => {
  const f = sourceFixture()
  f.source.rows[1]!.url = f.source.rows[0]!.url
  assert.throws(() => buildPlan(f), /unmapped or duplicated/)
  const archived = sourceFixture()
  archived.source.workspace = 'Recipe Room (ARCHIVED)'
  assert.throws(() => buildPlan(archived), /active Recipe Room/)
})

test('dry-run makes no writes; apply only merges source property keys, verifies every task and resumes without duplicate data', async () => {
  const f = sourceFixture(),
    plan = buildPlan(f),
    writes: { path: string; method: string; body: any }[] = []
  const userProperty = uuidv7()
  const tasks = plan.tasks.map((t: { task_id: string; expected_number: number }) => ({
    id: t.task_id,
    number: t.expected_number,
    title: 'Preserve this',
    body: { type: 'doc', content: [] },
    properties: { [userProperty]: 'Preserve my value' },
  }))
  const properties: any[] = [],
    views: any[] = [],
    lists = [{ id: f.previous.lists.Complete, name: 'Complete' }]
  const api = async (path: string, method = 'GET', body?: any) => {
    if (method === 'GET') {
      if (path === `/api/projects/${PRODUCT}`) return { id: PRODUCT }
      if (path.endsWith('/properties')) return { properties, can_manage: true }
      if (path.endsWith('/views')) return { views, can_share: true }
      if (path.endsWith('/lists')) return { lists }
      if (path.includes('/tasks?')) return { tasks, next_cursor: null }
    }
    writes.push({ path, method, body })
    if (path.endsWith('/properties') && method === 'POST') {
      const made = { ...body, id: uuidv7(), updated_at: '2027-01-02T10:00:00.000Z' }
      properties.push(made)
      return made
    }
    if (path.startsWith('/api/tasks/') && method === 'PATCH') {
      assert.deepEqual(Object.keys(body), ['properties'])
      const task = tasks.find((t: { id: string }) => path.endsWith(t.id))!
      Object.assign(task.properties, body.properties)
      return { id: task.id }
    }
    if (path.endsWith('/views') && method === 'POST') {
      const made = { ...body, id: uuidv7(), updated_at: '2027-01-02T10:00:00.000Z' }
      views.push(made)
      return made
    }
    throw new Error(`Unexpected ${method} ${path}`)
  }
  const dry = await reconcile(plan, api)
  assert.equal(dry.tasks_update, 2)
  assert.equal(dry.definitions_create, 9)
  assert.equal(writes.length, 0)
  const applied = await reconcile(plan, api, { apply: true, pace: 0 })
  assert.equal(applied.verified_tasks, 2)
  assert.equal(views.length, 5)
  assert.ok(views.every((v) => v.visibility === 'project'))
  assert.ok(views[0].config.visible_fields.some((field: string) => field.startsWith('property:')))
  for (const task of tasks) {
    assert.equal(task.title, 'Preserve this')
    assert.equal(task.properties[userProperty], 'Preserve my value')
    assert.deepEqual(task.body, { type: 'doc', content: [] })
  }
  writes.length = 0
  const again = await reconcile(plan, api, { apply: true, pace: 0 })
  assert.equal(again.tasks_update, 0)
  assert.equal(again.definitions_create, 0)
  assert.equal(again.views_create, 0)
  assert.equal(writes.length, 0)
})
