// Bulk reconciliation of the captured source rows. No Notion page-by-page reads.
// The default invocation produces a private plan; --apply uses the ordinary API.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { v5 as uuidv5 } from 'uuid'

const WORKSPACE = 'b55a0207-552a-8123-a3af-0003631b37f3'
const SOURCE = '4b4a0207-552a-826c-b8fd-874a2828391c'
export const PRODUCT = '01a2c36f-6f1a-76fe-920a-5c1c3ab2bfe8'
const NAMES = ['Review', 'Type', 'Feature', 'Device', 'Platform', 'Build', 'Release']
const ICONS = { Review: 'clipboard-check', Type: 'shapes', Feature: 'component', Device: 'monitor-smartphone', Platform: 'app-window', Build: 'hammer', Release: 'package', 'Created (Notion)': 'clock', 'Completed on': 'calendar-check' }
const canonicalPage = (url) => {
  const text = String(url).replace(/-/g, '')
  return text.match(/[0-9a-f]{32}(?=$|[?#/])/i)?.[0].toLowerCase()
}
const moment = (value) => {
  if (!value) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(String(value).replace(' ', 'T'))
  if (!Number.isFinite(date.getTime())) throw new Error('The source contains an invalid date.')
  return date.toISOString()
}
const choices = (value) => value == null || value === '' ? [] : Array.isArray(value) ? value : JSON.parse(value)

export function buildPlan({ source, configuration, mapping, previous, projectId = PRODUCT }) {
  if (!JSON.stringify(source.workspace).includes(WORKSPACE) || !JSON.stringify(configuration.workspace).includes(WORKSPACE))
    throw new Error('The captured source is not the active Recipe Room workspace.')
  if (!JSON.stringify(source.source).includes(SOURCE)) throw new Error('Unexpected source data collection.')
  const schema = configuration.schema.schema
  const definitions = NAMES.map((name) => ({ key: name, name, type: schema[name].type, icon: ICONS[name],
    options: schema[name].options.map((o) => ({ id: uuidv5(`property:${name}:option:${o.name}`, projectId), name: o.name, color: o.color })) }))
  definitions.push(...['Created (Notion)', 'Completed on'].map((name) => ({ key: name, name, type: 'date', icon: ICONS[name], options: [] })))
  const byName = new Map(definitions.map((p) => [p.name, p]))
  const option = (name, value) => {
    if (value == null || value === '') return null
    const found = byName.get(name).options.find((o) => o.name === value)
    if (!found) throw new Error(`Unknown source option for ${name}: ${value}`)
    return found.id
  }
  const mapped = new Map(Object.entries(mapping).map(([url, task]) => [canonicalPage(url), task]))
  if (mapped.has(undefined) || mapped.size !== Object.keys(mapping).length || source.rows.length !== mapped.size)
    throw new Error('The complete source rows and existing task mapping are not a bijection.')
  const seen = new Set(), ids = new Set()
  const tasks = source.rows.map((row) => {
    const key = canonicalPage(row.url), task = mapped.get(key)
    if (!key || !task || seen.has(key) || ids.has(task.id)) throw new Error('An existing task is unmapped or duplicated.')
    seen.add(key); ids.add(task.id)
    const properties = Object.fromEntries(NAMES.map((name) => [name,
      byName.get(name).type === 'multi_select' ? choices(row[name]).map((v) => option(name, v)) : option(name, row[name])]))
    properties['Created (Notion)'] = moment(row.Created) ? { start: moment(row.Created) } : null
    properties['Completed on'] = moment(row['date:Completed on:start']) ? {
      start: moment(row['date:Completed on:start']), end: moment(row['date:Completed on:end']),
    } : null
    return { task_id: task.id, expected_number: task.number, source_id: key, source_url: row.url, properties,
      source_status: row.Status, source_priority: row.Priority?.toLowerCase() ?? null }
  })
  const field = (name) => ({ Issue: 'title', Status: 'status', Priority: 'priority', Assignee: 'assignee',
    Created: 'source:Created (Notion)', 'Completed on': 'source:Completed on' })[name] ?? `source:${name}`
  const views = configuration.views.filter((v) => ['Fixes', 'Bugs', 'Review', 'Features'].includes(v.name)).map((v) => ({
    name: v.name, icon: ({ Fixes: 'heart-pulse', Bugs: 'bug', Review: 'clipboard-check', Features: 'rocket' })[v.name], visibility: 'project',
    config: { version: 1, layout: 'list', visible_fields: v.displayProperties.map(field), group_by: field(v.groupBy.property),
      group_order: (v.groupBy.groupOrder ?? []).map((name) => name === null ? 'none' : v.groupBy.property === 'Status' ? `status:${name}` : option(v.groupBy.property, name)),
      hidden_groups: (v.groupBy.hiddenGroups ?? []).map((name) => name === null ? 'none' : v.groupBy.property === 'Status' ? `status:${name}` : option(v.groupBy.property, name)),
      hide_empty_groups: v.groupBy.hideEmptyGroups, filter_mode: 'all',
      sorts: (v.sorts ?? []).map((s) => ({ field: field(s.property), direction: s.direction === 'ascending' ? 'asc' : 'desc' })),
      filters: (v.simpleFilters ?? []).map(({ filter: f }) => {
        if (f.property === 'Status') return { field: 'status', operator: 'is_not_empty' }
        const values = Array.isArray(f.value) ? f.value : [f.value]
        return { field: field(f.property), operator: values.length === 1 ? 'is' : 'any_of', value: values.length === 1 ? option(f.property, values[0].value) : values.map((v) => option(f.property, v.value)) }
      }),
    },
  }))
  views.push({ name: 'Assigned', icon: 'circle-user-round', visibility: 'project', config: { version: 1, layout: 'list',
    visible_fields: ['number', 'priority', 'assignee', 'due', 'source:Feature', 'source:Type'], group_by: 'status',
    group_order: [], hidden_groups: [], hide_empty_groups: true, sorts: [], filter_mode: 'all', filters: [{ field: 'assignee', operator: 'is', value: 'me' }] } })
  return { version: 1, project_id: projectId, source: { workspace_id: WORKSPACE, collection_id: SOURCE, fetched_at: source.fetchedAt },
    expected_tasks: tasks.length, properties: definitions, statuses: schema.Status.options.map((o) => ({ name: o.name, existing_id: previous.lists[o.name] ?? null })), tasks, views }
}

const stable = (value) => JSON.stringify(value, (_, v) => v && !Array.isArray(v) && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v)
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
/** A small, permission-checked API client; logs never contain credentials or task content. */
export function apiClient(origin, bearer) {
  const base = new URL(origin)
  if (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('HTTPS is required.')
  return async (path, method = 'GET', body) => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const response = await fetch(new URL(path, base), { method, redirect: 'error', signal: AbortSignal.timeout(30000),
        headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
      if (response.status === 429 && attempt < 3) { await sleep(Math.min(60000, Math.max(1000, Number(response.headers.get('retry-after') ?? 30) * 1000))); continue }
      const answer = await response.json()
      if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${answer.error?.code ?? 'refused'}`)
      return answer
    }
    throw new Error('API retry limit exceeded.')
  }
}

export async function reconcile(plan, api, { apply = false, checkpoint = async () => {}, pace = 500 } = {}) {
  const project = `/api/projects/${plan.project_id}`
  const scope = await api(project)
  if (scope.id !== plan.project_id) throw new Error('The destination project did not match the reviewed plan.')
  const before = new Map(), cursors = new Set()
  let cursor = null
  do {
    const result = await api(`${project}/tasks?limit=500${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`)
    for (const task of result.tasks) before.set(task.id, task)
    cursor = result.next_cursor
    if (cursor && cursors.has(cursor)) throw new Error('The destination task cursor repeated.')
    cursors.add(cursor)
  } while (cursor)
  if (plan.tasks.length !== plan.expected_tasks || new Set(plan.tasks.map((t) => t.task_id)).size !== plan.expected_tasks)
    throw new Error('The reviewed plan does not account for every distinct task.')
  for (const task of plan.tasks) {
    const current = before.get(task.task_id)
    if (!current || current.number !== task.expected_number) throw new Error('An existing task identity no longer matches the source mapping.')
  }
  const definitions = await api(`${project}/properties`), saved = await api(`${project}/views`), lists = await api(`${project}/lists`)
  if (!definitions.can_manage || !saved.can_share) throw new Error('The connected person cannot manage this project.')
  const propertyIds = new Map(), optionIds = new Map(), statusIds = new Map()
  const summary = { tasks: plan.expected_tasks, definitions_create: 0, definitions_update: 0, values_update: 0, tasks_update: 0, views_create: 0, views_update: 0, statuses_create: 0, applied: apply }
  for (const desired of plan.properties) {
    let existing = definitions.properties.find((p) => p.name.toLocaleLowerCase('en-US') === desired.name.toLocaleLowerCase('en-US'))
    if (existing && existing.type !== desired.type) throw new Error(`An existing ${desired.name} property has a different type.`)
    const options = desired.options.map((o) => {
      const matched = existing?.options.find((v) => v.name === o.name)
      const id = matched?.id ?? o.id
      optionIds.set(o.id, id)
      return { ...o, id }
    })
    // Preserve non-source options, including ones users may already have used.
    options.push(...(existing?.options.filter((o) => !options.some((v) => v.id === o.id)) ?? []))
    if (!existing) {
      summary.definitions_create++
      existing = apply ? await api(`${project}/properties`, 'POST', { name: desired.name, type: desired.type, icon: desired.icon, options }) : { id: `planned:${desired.key}` }
    } else if (stable(options) !== stable(existing.options)) {
      summary.definitions_update++
      if (apply) existing = await api(`${project}/properties/${existing.id}`, 'PATCH', { options, base_updated_at: existing.updated_at })
    }
    propertyIds.set(desired.key, existing.id)
    if (apply) await sleep(pace)
  }
  for (const status of plan.statuses) {
    let existing = lists.lists.find((l) => l.id === status.existing_id) ?? lists.lists.find((l) => l.name === status.name)
    if (!existing) {
      summary.statuses_create++
      existing = apply ? await api(`${project}/lists`, 'POST', { name: status.name, icon: 'open', ...(status.name === 'On Hold' ? { color: 'orange' } : {}) }) : { id: `planned:status:${status.name}` }
      if (apply) await sleep(pace)
    }
    statusIds.set(status.name, existing.id)
  }
  const value = (v) => Array.isArray(v) ? v.map((id) => optionIds.get(id) ?? id) : optionIds.get(v) ?? v
  let completed = 0
  for (const task of plan.tasks) {
    const current = before.get(task.task_id).properties ?? {}
    const changes = Object.fromEntries(Object.entries(task.properties).flatMap(([name, source]) => {
      const id = propertyIds.get(name), next = value(source)
      return stable(current[id] ?? null) === stable(next) ? [] : [[id, next]]
    }))
    if (Object.keys(changes).length) {
      summary.tasks_update++; summary.values_update += Object.keys(changes).length
      if (apply) { await api(`/api/tasks/${task.task_id}`, 'PATCH', { properties: changes }); await sleep(pace) }
    }
    await checkpoint({ ...summary, completed: ++completed, last_task_id: task.task_id })
  }
  const field = (name) => name.startsWith('source:') ? `property:${propertyIds.get(name.slice(7))}` : name
  for (const desired of plan.views) {
    const config = { ...desired.config, visible_fields: desired.config.visible_fields.map(field), group_by: field(desired.config.group_by),
      group_order: desired.config.group_order.map((id) => id.startsWith('status:') ? statusIds.get(id.slice(7)) : optionIds.get(id) ?? id),
      hidden_groups: desired.config.hidden_groups.map((id) => id.startsWith('status:') ? statusIds.get(id.slice(7)) : optionIds.get(id) ?? id),
      sorts: desired.config.sorts.map((s) => ({ ...s, field: field(s.field) })),
      filters: desired.config.filters.map((f) => ({ ...f, field: field(f.field), ...(f.value === undefined ? {} : { value: value(f.value) }) })),
    }
    const existing = saved.views.find((v) => v.visibility === 'project' && v.name === desired.name)
    if (!existing) {
      summary.views_create++
      if (apply) await api(`${project}/views`, 'POST', { ...desired, config })
    } else if (stable(existing.config) !== stable(config) || existing.icon !== desired.icon) {
      summary.views_update++
      if (apply) await api(`${project}/views/${existing.id}`, 'PATCH', { config, icon: desired.icon, base_updated_at: existing.updated_at })
    }
    if (apply) await sleep(pace)
  }
  if (apply) {
    // Read values back through the same public projection used by every client.
    const verified = new Map(); cursor = null
    do {
      const result = await api(`${project}/tasks?limit=500${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`)
      for (const task of result.tasks) verified.set(task.id, task.properties ?? {})
      cursor = result.next_cursor
    } while (cursor)
    for (const task of plan.tasks) for (const [name, source] of Object.entries(task.properties))
      if (stable(verified.get(task.task_id)?.[propertyIds.get(name)] ?? null) !== stable(value(source)))
        throw new Error('The destination property read-back did not match the source plan.')
    summary.verified_tasks = plan.expected_tasks
  }
  await checkpoint({ ...summary, completed, finished: true })
  return summary
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), at = (name) => args[args.indexOf(name) + 1]
  const required = (name) => { if (!args.includes(name) || !at(name)) throw new Error(`Missing ${name}`); return at(name) }
  const input = required('--input'), output = required('--output')
  const json = async (name) => JSON.parse(await readFile(resolve(input, name), 'utf8'))
  const plan = await buildPlan({ source: await json('source-rows-complete.json'), configuration: await json('source-configuration.json'),
    mapping: JSON.parse(await readFile(required('--mapping'), 'utf8')), previous: JSON.parse(await readFile(required('--previous'), 'utf8')) })
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, JSON.stringify(plan, null, 2), { mode: 0o600 })
  if (args.includes('--origin')) {
    const bearer = (await readFile(required('--token-file'), 'utf8')).trim()
    const summary = await reconcile(plan, apiClient(at('--origin'), bearer), { apply: args.includes('--apply'),
      checkpoint: (state) => writeFile(`${output}.receipt.json`, JSON.stringify(state), { mode: 0o600 }) })
    console.log(JSON.stringify(summary))
  } else console.log(JSON.stringify({ tasks: plan.expected_tasks, properties: plan.properties.length, views: plan.views.map((v) => v.name), plan: output, applied: false }))
}
