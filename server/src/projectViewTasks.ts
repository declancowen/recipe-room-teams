import { createHash } from 'node:crypto'
import type postgres from 'postgres'
import type { Context } from 'hono'
import { z } from 'zod'
import { ProjectViewConfig, zoneOrNull, type ViewFilter } from '@tracker/shared-schema'
import { withActor, type Tx } from './db.js'
import type { AuthContext } from './auth/context.js'
import { customizationRefused, projectProperties, type PropertyDefinition } from './projectCustomization.js'
import { pageSize, rangeOf } from './http/limits.js'

type Part = postgres.Fragment
type Field = {
  value: Part
  empty: Part
  kind: 'text' | 'number' | 'date' | 'checkbox' | 'choice'
  many?: boolean
  property?: PropertyDefinition
}
type Order = { value: Part; kind: 'text' | 'number' | 'date' | 'instant' | 'boolean'; desc: boolean }
const UUID = z.uuid()
const together = (tx: Tx, parts: Part[], any = false): Part =>
  parts.reduce((a, b) => (any ? tx`(${a}) or (${b})` : tx`(${a}) and (${b})`), any ? tx`false` : tx`true`)
const day = (tx: Tx, value: Part, tz: string): Part =>
  tx`case when length(${value}) = 10 then (${value})::date else ((${value})::timestamptz at time zone ${tz})::date end`

/** Field names are selected here, never interpolated as caller-supplied SQL. */
function fieldOf(tx: Tx, name: string, properties: Map<string, PropertyDefinition>, tz: string): Field | null {
  if (name.startsWith('property:')) {
    const property = properties.get(name.slice(9).toLowerCase())
    if (!property) return null
    const raw = tx`(select v.value from task_property_value v where v.task_id = t.id and v.property_id = ${property.id})`
    const text = tx`(${raw} #>> '{}')`
    const empty = tx`(${raw} is null or ${raw} = '""'::jsonb or ${raw} = '[]'::jsonb)`
    if (property.type === 'number') return { property, empty, kind: 'number', value: tx`(${text})::numeric` }
    if (property.type === 'checkbox') return { property, empty, kind: 'checkbox', value: tx`coalesce((${text})::boolean, false)` }
    if (property.type === 'date') return { property, empty, kind: 'date', value: day(tx, tx`(${raw}->>'start')`, tz) }
    if (['select', 'multi_select', 'person'].includes(property.type))
      return {
        property,
        empty,
        kind: 'choice',
        many: property.type !== 'select',
        value: property.type === 'select' ? text : tx`coalesce(${raw}, '[]'::jsonb)`,
      }
    return { property, empty, kind: 'text', value: text }
  }
  const scalar = (value: Part, kind: Field['kind']): Field => ({
    value,
    kind,
    empty: kind === 'text' ? tx`(${value} is null or ${value} = '')` : tx`${value} is null`,
  })
  switch (name) {
    case 'title':
      return scalar(tx`t.title`, 'text')
    case 'number':
      return scalar(tx`t.number`, 'number')
    case 'votes':
      return scalar(tx`(select count(*)::int from task_vote v where v.task_id = t.id and v.workspace_id = t.workspace_id)`, 'number')
    case 'priority':
      return scalar(tx`t.priority::text`, 'choice')
    case 'status':
      return scalar(tx`t.list_id::text`, 'choice')
    case 'sprint':
      return scalar(tx`t.cycle_id::text`, 'choice')
    case 'assignee':
      return { kind: 'choice', many: true, value: tx`to_jsonb(t.assignee_ids)`, empty: tx`coalesce(cardinality(t.assignee_ids), 0) = 0` }
    case 'labels':
      return {
        kind: 'choice',
        many: true,
        value: tx`coalesce((select jsonb_agg(tl.label_id::text) from task_label tl join label l on l.id = tl.label_id and l.deleted_at is null where tl.task_id = t.id), '[]'::jsonb)`,
        empty: tx`not exists(select 1 from task_label tl join label l on l.id = tl.label_id and l.deleted_at is null where tl.task_id = t.id)`,
      }
    case 'due':
      return scalar(tx`t.due_on`, 'date')
    case 'starts':
      return scalar(tx`t.starts_on`, 'date')
    case 'created':
      return scalar(tx`(t.created_at at time zone ${tz})::date`, 'date')
    case 'completed':
      return scalar(tx`(t.completed_at at time zone ${tz})::date`, 'date')
    case 'updated':
      return scalar(tx`(t.updated_at at time zone ${tz})::date`, 'date')
    default:
      return null
  }
}

function filterOf(tx: Tx, filter: ViewFilter, properties: Map<string, PropertyDefinition>, actor: string, tz: string): Part {
  const field = fieldOf(tx, filter.field, properties, tz)
  // Archiving a field must never turn a narrow view into the whole project.
  if (!field) return tx`false`
  const { value, empty } = field
  if (filter.operator === 'is_empty') return empty
  if (filter.operator === 'is_not_empty') return tx`not (${empty})`
  if (field.kind === 'choice') {
    const values = Array.isArray(filter.value) ? filter.value : [filter.value]
    const matches = values.map((v) => {
      const wanted = v === 'me' ? actor : v
      if (wanted === 'none' || wanted === 'unassigned') return empty
      return field.many ? tx`coalesce(${value} ? ${String(wanted)}, false)` : tx`coalesce(${value} = ${String(wanted)}, false)`
    })
    const yes = together(tx, matches, true)
    return ['is_not', 'none_of'].includes(filter.operator) ? tx`not (${yes})` : yes
  }
  const wanted = filter.value as string | number | boolean
  const right =
    field.kind === 'number'
      ? tx`${wanted}::numeric`
      : field.kind === 'date'
        ? tx`${wanted}::date`
        : field.kind === 'checkbox'
          ? tx`${wanted}::boolean`
          : tx`lower(${String(wanted)}::text)`
  const left = field.kind === 'text' ? tx`lower(${value})` : value
  switch (filter.operator) {
    case 'is':
      return tx`coalesce(${left} = ${right}, false)`
    case 'is_not':
      return tx`not coalesce(${left} = ${right}, false)`
    case 'contains':
      return tx`coalesce(strpos(${left}, ${right}) > 0, false)`
    case 'not_contains':
      return tx`not coalesce(strpos(${left}, ${right}) > 0, false)`
    case 'gt':
    case 'after':
      return tx`coalesce(${left} > ${right}, false)`
    case 'gte':
      return tx`coalesce(${left} >= ${right}, false)`
    case 'lt':
    case 'before':
      return tx`coalesce(${left} < ${right}, false)`
    case 'lte':
      return tx`coalesce(${left} <= ${right}, false)`
    default:
      return tx`false`
  }
}

function orderOf(tx: Tx, config: z.infer<typeof ProjectViewConfig>, properties: Map<string, PropertyDefinition>, tz: string): Order[] {
  const orders: Order[] = []
  for (const sort of config.sorts) {
    const desc = sort.direction === 'desc'
    if (sort.field === 'manual') continue
    if (sort.field === 'priority') {
      orders.push({
        value: tx`case t.priority::text when 'urgent' then 0 when 'high' then 1 when 'medium' then 2 when 'low' then 3 end`,
        kind: 'number',
        desc,
      })
      continue
    }
    if (sort.field === 'status') {
      orders.push({ value: tx`(select l.sort_key from task_list l where l.id = t.list_id and l.deleted_at is null)`, kind: 'text', desc })
      continue
    }
    if (['created', 'completed', 'updated'].includes(sort.field)) {
      const column = sort.field === 'created' ? tx`t.created_at` : sort.field === 'completed' ? tx`t.completed_at` : tx`t.updated_at`
      orders.push({ value: column, kind: 'instant', desc })
      continue
    }
    const f = fieldOf(tx, sort.field, properties, tz)
    if (!f) continue
    if (f.property?.type === 'date') {
      const start = tx`(select v.value->>'start' from task_property_value v where v.task_id = t.id and v.property_id = ${f.property.id})`
      orders.push({
        value: tx`case when length(${start}) = 10 then ((${start})::date::timestamp at time zone 'UTC') else (${start})::timestamptz end`,
        kind: 'instant',
        desc,
      })
    } else if (f.property?.type === 'select') {
      orders.push({
        value: tx`(select o.n::int from jsonb_array_elements(${tx.json(f.property.options as never)}) with ordinality o(item, n) where o.item->>'id' = ${f.value})`,
        kind: 'number',
        desc,
      })
    } else if (f.kind !== 'choice') {
      const value = f.kind === 'text' ? tx`lower(${f.value})` : f.value
      orders.push({
        value: f.property ? tx`case when ${f.empty} then null else ${value} end` : value,
        kind: f.kind === 'checkbox' ? 'boolean' : f.kind,
        desc,
      })
    }
  }
  // Identical values retain the project's hand-arranged order.
  return [
    ...orders,
    {
      value: tx`coalesce((select l.sort_key from task_list l where l.id = t.list_id and l.deleted_at is null), '')`,
      kind: 'text',
      desc: false,
    },
    { value: tx`t.sort_key`, kind: 'text', desc: false },
    { value: tx`t.id::text`, kind: 'text', desc: false },
  ]
}

const Cursor = z.object({ scope: z.string(), marks: z.array(z.string().max(10000).nullable()).max(6) }).strict()
function after(tx: Tx, orders: Order[], marks: (string | null)[]): Part {
  const alternatives: Part[] = [],
    equal: Part[] = []
  for (let i = 0; i < orders.length; i++) {
    const column = tx(`s${i}`),
      order = orders[i]!,
      mark = marks[i]!
    const right =
      mark === null
        ? tx`null`
        : order.kind === 'number'
          ? tx`${mark}::numeric`
          : order.kind === 'date'
            ? tx`${mark}::date`
            : order.kind === 'instant'
              ? tx`${mark}::timestamptz`
              : order.kind === 'boolean'
                ? tx`${mark}::boolean`
                : tx`${mark}::text`
    const next =
      mark === null
        ? tx`false`
        : order.desc
          ? tx`(${column} < ${right} or ${column} is null)`
          : tx`(${column} > ${right} or ${column} is null)`
    alternatives.push(together(tx, [...equal, next]))
    equal.push(tx`${column} is not distinct from ${right}`)
  }
  return together(tx, alternatives, true)
}

type ReadRows = (tx: Tx, actor: string, which: { ids: string[] }, pictures?: boolean) => Promise<Record<string, unknown>[]>
/** Named-view reads keep filtering, sorting and cursor boundaries on the server. */
export async function savedViewTasks(c: Context<{ Variables: { ctx: AuthContext } }>, readRows: ReadRows) {
  const ctx = c.get('ctx'),
    project = c.req.param('projectId')!,
    viewId = c.req.query('saved_view')!
  if (!UUID.safeParse(project).success || !UUID.safeParse(viewId).success) customizationRefused('invalid')
  if (c.req.query('order') || (c.req.query('by') && c.req.query('by') !== 'list')) customizationRefused('invalid')
  const tzAsked = c.req.query('tz'),
    tz = tzAsked ? zoneOrNull(tzAsked) : 'UTC'
  if (!tz) customizationRefused('invalid_timezone')
  const oneList = c.req.query('list'),
    byList = oneList !== undefined || c.req.query('by') === 'list'
  if (oneList !== undefined && !UUID.safeParse(oneList).success) customizationRefused('invalid')
  const dated = c.req.query('dated')
  if (dated !== undefined && !['0', '1'].includes(dated)) customizationRefused('invalid')
  const hasRange = c.req.query('from') !== undefined || c.req.query('to') !== undefined
  const range = hasRange ? rangeOf(c.req.query('from'), c.req.query('to'), undefined) : null
  if (hasRange && (!range || dated !== undefined || byList)) customizationRefused('invalid')
  const limit = pageSize(c.req.query('limit'), byList ? 50 : 200, byList ? 200 : 500)
  return withActor(ctx.actorId, ctx.workspaceId, async (tx) => {
    const [view] = await tx<{ config: unknown; updated_at: Date }[]>`select config, updated_at from project_view
      where id = ${viewId} and project_id = ${project} and deleted_at is null`
    if (!view) customizationRefused('not_found', 404)
    const parsed = ProjectViewConfig.safeParse(view.config)
    if (!parsed.success) customizationRefused('invalid_view')
    const config = parsed.data,
      properties = new Map((await projectProperties(tx, project)).map((p) => [p.id, p]))
    const match = together(
      tx,
      config.filters.map((f) => filterOf(tx, f, properties, ctx.actorId, tz)),
      config.filter_mode === 'any' && config.filters.length > 0,
    )
    const orders = orderOf(tx, config, properties, tz)
    const scopeFor = (list: string | undefined) =>
      createHash('sha256')
        .update(
          JSON.stringify([ctx.workspaceId, ctx.actorId, project, viewId, view.updated_at, tz, list, byList, dated, range, config.layout]),
        )
        .digest('hex')
    const scope = scopeFor(oneList)
    if (oneList && !(await tx`select id from task_list where id = ${oneList} and project_id = ${project} and deleted_at is null`).length)
      customizationRefused('not_found', 404)
    let marks: (string | null)[] | null = null
    const cursor = c.req.query('cursor')
    if (cursor) {
      try {
        if (cursor.length > 100000) customizationRefused('invalid_cursor')
        const parsed = Cursor.safeParse(JSON.parse(Buffer.from(cursor, 'base64url').toString()))
        if (!parsed.success || parsed.data.scope !== scope || parsed.data.marks.length !== orders.length)
          customizationRefused('invalid_cursor')
        marks = parsed.data.marks
        for (let i = 0; i < orders.length; i++) {
          const value = marks[i]
          if (
            value !== null &&
            (orders[i]!.kind === 'number'
              ? !/^-?\d+(\.\d+)?$/.test(value!)
              : orders[i]!.kind === 'date'
                ? !z.iso.date().safeParse(value).success
                : orders[i]!.kind === 'instant'
                  ? !Number.isFinite(Date.parse(value!))
                  : orders[i]!.kind === 'boolean'
                    ? !['true', 'false'].includes(value!)
                    : false)
          )
            customizationRefused('invalid_cursor')
        }
      } catch {
        customizationRefused('invalid_cursor')
      }
    }
    const parentMustMatch = config.layout !== 'list' || byList || hasRange || dated !== undefined
    const conditions = [
      tx`t.project_id = ${project} and t.deleted_at is null and t.parent_id is null`,
      parentMustMatch
        ? match
        : tx`((${match}) or exists(select 1 from task child
        where child.parent_id = t.id and child.deleted_at is null and child.project_id = ${project}
          and child.id in (select t.id from task t where t.id = child.id and (${match}))))`,
      ...(oneList ? [tx`t.list_id = ${oneList}`] : []),
      ...(dated === '1'
        ? [tx`(t.starts_on is not null or t.due_on is not null)`]
        : dated === '0'
          ? [tx`t.starts_on is null and t.due_on is null`]
          : []),
      ...(range
        ? [tx`coalesce(t.starts_on, t.due_on) <= ${range.to}::date and coalesce(t.due_on, t.starts_on) >= ${range.from}::date`]
        : []),
    ]
    const columns = orders.map((order, i) => tx`${order.value} as ${tx(`s${i}`)}`).reduce((a, b) => tx`${a}, ${b}`)
    const order = orders
      .map((o, i) => (o.desc ? tx`${tx(`s${i}`)} desc nulls last` : tx`${tx(`s${i}`)} asc nulls last`))
      .reduce((a, b) => tx`${a}, ${b}`)
    const all = together(tx, conditions)
    type Row = { id: string; list_id: string | null; marks: (string | null)[] }
    const markColumns = orders.map((_, i) => tx`${tx(`s${i}`)}::text`).reduce((a, b) => tx`${a}, ${b}`)
    if (byList && !oneList) {
      if (cursor) customizationRefused('invalid_cursor')
      const lists = await tx<{ id: string; total: number }[]>`select l.id,
        (select count(*)::int from task t where t.list_id = l.id and (${all})) as total
        from task_list l where l.project_id = ${project} and l.deleted_at is null order by l.sort_key, l.id`
      const rows = await tx<Row[]>`
        with candidates as (select t.id, t.list_id, ${columns} from task t where ${all}),
        ranked as (select *, row_number() over(partition by list_id order by ${order}) as rn from candidates)
        select id, list_id, array[${markColumns}] as marks from ranked where rn <= ${limit + 1}
        order by list_id, ${order}`
      const page: Row[] = []
      const answer = lists.map((list) => {
        const ours = rows.filter((r) => r.list_id === list.id),
          kept = ours.slice(0, limit)
        page.push(...kept)
        const last = kept.at(-1)
        return {
          ...list,
          next_cursor:
            ours.length > limit && last
              ? Buffer.from(JSON.stringify({ scope: scopeFor(list.id), marks: last.marks })).toString('base64url')
              : null,
        }
      })
      const parents = page.map((row) => row.id)
      const parts = parents.length
        ? await tx<{ id: string }[]>`select id from task where parent_id = any(${parents}::uuid[])
        and project_id = ${project} and deleted_at is null order by parent_id, sort_key, id`
        : []
      const tasks = await readRows(tx, ctx.actorId, { ids: [...parents, ...parts.map((row) => row.id)] }, c.req.query('pictures') === '1')
      return c.json({ tasks, lists: answer })
    }
    const rows = await tx<Row[]>`
      with candidates as (select t.id, t.list_id, ${columns} from task t where ${all})
      select id, list_id, array[${markColumns}] as marks
      from candidates where ${marks ? after(tx, orders, marks) : tx`true`}
      order by ${order} limit ${limit + 1}`
    const page = rows.slice(0, limit),
      last = page.at(-1)
    const parents = page.map((row) => row.id)
    const parts = parents.length
      ? await tx<{ id: string }[]>`select id from task where parent_id = any(${parents}::uuid[])
      and project_id = ${project} and deleted_at is null order by parent_id, sort_key, id`
      : []
    const tasks = await readRows(tx, ctx.actorId, { ids: [...parents, ...parts.map((row) => row.id)] }, c.req.query('pictures') === '1')
    const next_cursor = rows.length > limit && last ? Buffer.from(JSON.stringify({ scope, marks: last.marks })).toString('base64url') : null
    const [count] = oneList ? await tx<{ total: number }[]>`select count(*)::int as total from task t where ${all}` : []
    const [none] =
      dated === '1' && !cursor
        ? await tx<{ undated: number }[]>`select count(*)::int as undated
      from task t where t.project_id = ${project} and t.deleted_at is null and t.parent_id is null
        and t.starts_on is null and t.due_on is null and (${match})
        ${oneList ? tx`and t.list_id = ${oneList}` : tx``}`
        : []
    return c.json({ tasks, next_cursor, ...(count ? { total: count.total } : {}), ...(none ?? {}) })
  })
}
