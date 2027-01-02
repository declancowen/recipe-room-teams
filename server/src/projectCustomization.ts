import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import {
  CreateProjectProperty,
  ProjectViewConfig,
  TaskPropertyChanges,
  type ProjectProperty,
  type ProjectPropertyValue,
  type TaskPropertyValues,
} from '@tracker/shared-schema'
import type { Tx } from './db.js'
import type { AuthContext } from './auth/context.js'
import { publishTo } from './realtime.js'

export type PropertyDefinition = Pick<ProjectProperty, 'id' | 'project_id' | 'name' | 'type' | 'icon' | 'options'>
export function customizationRefused(code: string, status: 400 | 403 | 404 | 409 = 400): never {
  throw new HTTPException(status, { res: Response.json({ error: { code } }, { status }) })
}
export const sameDefinitionVersion = (actual: Date | string, supplied: string): boolean =>
  new Date(actual).getTime() === Date.parse(supplied)

export async function projectProperties(tx: Tx, projectId: string): Promise<PropertyDefinition[]> {
  return tx<PropertyDefinition[]>`
    select id, project_id, name, type, icon, options from project_property
    where project_id = ${projectId} and deleted_at is null order by created_at, id`
}

/** One indexed read per page, never a property request for each task row. */
export async function withTaskProperties<T extends { id: string }>(
  tx: Tx,
  tasks: T[],
): Promise<(T & { properties: TaskPropertyValues })[]> {
  if (!tasks.length) return []
  const rows = await tx<{ task_id: string; properties: TaskPropertyValues }[]>`
    select v.task_id, jsonb_object_agg(v.property_id, v.value) as properties
    from task_property_value v join project_property p on p.id = v.property_id
    join task t on t.id = v.task_id and t.project_id = p.project_id and t.workspace_id = p.workspace_id
    where v.task_id = any(${tasks.map((t) => t.id)}::uuid[]) and p.deleted_at is null
    group by v.task_id`
  const values = new Map(rows.map((row) => [row.task_id, row.properties]))
  return tasks.map((task) => Object.assign(task, { properties: values.get(task.id) ?? {} }))
}

export async function propertyPeopleBelong(tx: Tx, ctx: AuthContext, projectId: string, ids: string[]): Promise<boolean> {
  if (!ids.length) return true
  const [r] = await tx<{ n: number }[]>`
    select count(*)::int as n from membership m
    where m.workspace_id = ${ctx.workspaceId} and m.actor_id = any(${ids}::uuid[])
      and m.deleted_at is null and m.joined_at is not null and not page_actor(m.actor_id)
      and (m.role = 'owner' or exists (select 1 from project_member pm
        where pm.project_id = ${projectId} and pm.actor_id = m.actor_id and pm.deleted_at is null))`
  return r?.n === ids.length
}

function selection(value: ProjectPropertyValue): value is string[] {
  return Array.isArray(value) && value.every((part) => typeof part === 'string')
}
export async function validatePropertyValue(
  tx: Tx,
  ctx: AuthContext,
  property: PropertyDefinition,
  value: ProjectPropertyValue,
): Promise<boolean> {
  switch (property.type) {
    case 'text':
      return typeof value === 'string'
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'checkbox':
      return typeof value === 'boolean'
    case 'url': {
      if (typeof value !== 'string') return false
      try {
        return ['https:', 'http:'].includes(new URL(value).protocol)
      } catch {
        return false
      }
    }
    case 'date': {
      if (typeof value !== 'object' || value === null || Array.isArray(value) || !('start' in value)) return false
      return !value.end || Date.parse(value.start) <= Date.parse(value.end)
    }
    case 'select':
      return typeof value === 'string' && property.options.some((option) => option.id === value.toLowerCase())
    case 'multi_select':
      return (
        selection(value) &&
        new Set(value).size === value.length &&
        value.every((id) => property.options.some((option) => option.id === id.toLowerCase()))
      )
    case 'person':
      return (
        selection(value) &&
        new Set(value).size === value.length &&
        value.every((id) => z.uuid().safeParse(id).success) &&
        (await propertyPeopleBelong(tx, ctx, property.project_id, value))
      )
  }
}

/** Validate everything before writing, under the definition locks. */
export async function setTaskProperties(tx: Tx, ctx: AuthContext, taskId: string, projectId: string, input: unknown): Promise<string[]> {
  const parsed = TaskPropertyChanges.safeParse(input)
  if (!parsed.success) customizationRefused('invalid_properties')
  const changes = Object.fromEntries(Object.entries(parsed.data).map(([id, value]) => [id.toLowerCase(), value]))
  const ids = Object.keys(changes)
  if (ids.length !== Object.keys(parsed.data).length) customizationRefused('invalid_properties')
  if (!ids.length) return []
  const definitions = await tx<PropertyDefinition[]>`
    select id, project_id, name, type, icon, options from project_property
    where id = any(${ids}::uuid[]) and project_id = ${projectId} and workspace_id = ${ctx.workspaceId}
      and deleted_at is null order by id for share`
  if (definitions.length !== ids.length) customizationRefused('invalid_properties')
  for (const property of definitions) {
    let value = changes[property.id]
    if (value !== null && ['select', 'multi_select', 'person'].includes(property.type)) {
      value = Array.isArray(value) ? value.map((id) => id.toLowerCase()) : typeof value === 'string' ? value.toLowerCase() : value
      changes[property.id] = value!
    }
    if (value !== null && !(await validatePropertyValue(tx, ctx, property, value!))) customizationRefused('invalid_property_value')
  }
  const changed = await tx<{ id: string }[]>`
    select v.key as id from jsonb_each(${tx.json(changes as never)}) v
    left join task_property_value old on old.task_id = ${taskId} and old.property_id = v.key::uuid
    where (v.value = 'null'::jsonb and old.property_id is not null)
       or (v.value <> 'null'::jsonb and v.value is distinct from old.value)`
  if (!changed.length) return []
  const cleared = ids.filter((id) => changes[id] === null)
  if (cleared.length)
    await tx`
    delete from task_property_value where task_id = ${taskId} and project_id = ${projectId}
      and property_id = any(${cleared}::uuid[])`
  const values = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== null))
  if (Object.keys(values).length)
    await tx`
    insert into task_property_value(task_id, property_id, workspace_id, project_id, value)
    select ${taskId}, v.key::uuid, ${ctx.workspaceId}, ${projectId}, v.value
    from jsonb_each(${tx.json(values as never)}) v
    on conflict(task_id, property_id) do update set value = excluded.value`
  return changed.map((row) => row.id)
}

export async function copyTaskProperties(tx: Tx, source: string, target: string): Promise<void> {
  await tx`
    insert into task_property_value(task_id, property_id, workspace_id, project_id, value)
    select n.id, v.property_id, v.workspace_id, v.project_id, v.value
    from task_property_value v join task n on n.id = ${target} and n.project_id = v.project_id
    join project_property p on p.id = v.property_id and p.deleted_at is null
    where v.task_id = ${source}
    on conflict(task_id, property_id) do nothing`
}

export function validPropertyDefinition(value: unknown): void {
  if (!CreateProjectProperty.safeParse(value).success) customizationRefused('invalid')
}

export async function customizationChanged(
  tx: Tx,
  ctx: AuthContext,
  projectId: string,
  kind: 'property' | 'view',
  id: string,
  operation: 'create' | 'update' | 'archive',
  personal = false,
): Promise<void> {
  await publishTo(tx, [personal ? `actor:${ctx.actorId}` : `project:${projectId}`], `project.${kind}.changed`, {
    workspace_id: ctx.workspaceId,
    project_id: projectId,
    id,
    operation,
    tab: ctx.tab ?? null,
  })
}

const CHOICE = new Set(['is', 'is_not', 'any_of', 'none_of', 'is_empty', 'is_not_empty'])
const WORDS = new Set(['is', 'is_not', 'contains', 'not_contains', 'is_empty', 'is_not_empty'])
const NUMBERS = new Set(['is', 'is_not', 'gt', 'gte', 'lt', 'lte', 'is_empty', 'is_not_empty'])
const DATES = new Set(['is', 'is_not', 'before', 'after', 'gte', 'lte', 'is_empty', 'is_not_empty'])
const BOOL = new Set(['is', 'is_not', 'is_empty', 'is_not_empty'])
export function viewReferences(config: z.infer<typeof ProjectViewConfig>): Set<string> {
  return new Set([...config.visible_fields, config.group_by, ...config.sorts.map((s) => s.field), ...config.filters.map((f) => f.field)])
}

/** A removed field can remain in a stored view; it cannot be newly chosen. */
export async function validateViewConfig(
  tx: Tx,
  ctx: AuthContext,
  projectId: string,
  input: unknown,
  previous?: z.infer<typeof ProjectViewConfig>,
): Promise<z.infer<typeof ProjectViewConfig>> {
  const parsed = ProjectViewConfig.safeParse(input)
  if (!parsed.success) customizationRefused('invalid_view')
  const config = parsed.data
  const properties = await projectProperties(tx, projectId)
  const byID = new Map(properties.map((p) => [p.id, p]))
  const kept = previous ? viewReferences(previous) : new Set<string>()
  const custom = (field: string) => (field.startsWith('property:') ? byID.get(field.slice(9).toLowerCase()) : undefined)
  for (const field of viewReferences(config))
    if (field.startsWith('property:') && !custom(field) && !kept.has(field)) customizationRefused('invalid_property_reference')
  const group = custom(config.group_by)
  if (group && !['select', 'multi_select', 'person', 'checkbox'].includes(group.type)) customizationRefused('invalid_group')
  if (
    !config.group_by.startsWith('property:') &&
    !['none', 'status', 'assignee', 'priority', 'sprint', 'labels', 'due'].includes(config.group_by)
  )
    customizationRefused('invalid_group')
  for (const sort of config.sorts) {
    const property = custom(sort.field)
    if (property && !['text', 'number', 'date', 'select', 'checkbox', 'url'].includes(property.type)) customizationRefused('invalid_sort')
    if (
      !sort.field.startsWith('property:') &&
      !['manual', 'title', 'number', 'priority', 'status', 'due', 'starts', 'created', 'completed', 'updated', 'votes'].includes(sort.field)
    )
      customizationRefused('invalid_sort')
  }
  for (const filter of config.filters) {
    const property = custom(filter.field)
    if (filter.field.startsWith('property:') && !property) continue
    const type =
      property?.type ??
      (
        {
          title: 'text',
          number: 'number',
          votes: 'number',
          due: 'date',
          starts: 'date',
          created: 'date',
          completed: 'date',
          updated: 'date',
          priority: 'select',
          status: 'select',
          sprint: 'select',
          labels: 'multi_select',
          assignee: 'person',
        } as Record<string, string>
      )[filter.field]
    const operators =
      type === 'number'
        ? NUMBERS
        : type === 'date'
          ? DATES
          : type === 'checkbox'
            ? BOOL
            : ['select', 'multi_select', 'person'].includes(type ?? '')
              ? CHOICE
              : type === 'text' || type === 'url'
                ? WORDS
                : null
    if (!operators?.has(filter.operator)) customizationRefused('invalid_filter')
    if (['is_empty', 'is_not_empty'].includes(filter.operator)) continue
    const values = ['any_of', 'none_of'].includes(filter.operator) ? filter.value : [filter.value]
    if (!Array.isArray(values) || values.length === 0) customizationRefused('invalid_filter')
    if (type === 'number' && !values.every((v) => typeof v === 'number' && Number.isFinite(v))) customizationRefused('invalid_filter')
    if (type === 'checkbox' && !values.every((v) => typeof v === 'boolean')) customizationRefused('invalid_filter')
    if (type === 'date' && !values.every((v) => typeof v === 'string' && z.iso.date().safeParse(v).success))
      customizationRefused('invalid_filter')
    if (['text', 'url', 'select', 'multi_select', 'person'].includes(type ?? '') && !values.every((v) => typeof v === 'string'))
      customizationRefused('invalid_filter')
    if (property && ['select', 'multi_select'].includes(property.type)) {
      const old =
        previous?.filters.filter((f) => f.field === filter.field).flatMap((f) => (Array.isArray(f.value) ? f.value : [f.value])) ?? []
      if (!values.every((v) => v === 'none' || property.options.some((o) => o.id === v) || old.includes(v as never)))
        customizationRefused('invalid_filter')
    }
    if (!property && ['priority', 'status', 'sprint', 'labels'].includes(filter.field)) {
      const old =
        previous?.filters.filter((f) => f.field === filter.field).flatMap((f) => (Array.isArray(f.value) ? f.value : [f.value])) ?? []
      const newlyChosen = values.filter((v): v is string => typeof v === 'string' && v !== 'none' && !old.includes(v as never))
      if (filter.field === 'priority') {
        if (!newlyChosen.every((v) => ['urgent', 'high', 'medium', 'low'].includes(v))) customizationRefused('invalid_filter')
      } else if (newlyChosen.length) {
        if (!newlyChosen.every((v) => z.uuid().safeParse(v).success)) customizationRefused('invalid_filter')
        const table = filter.field === 'status' ? 'task_list' : filter.field === 'sprint' ? 'cycle' : 'label'
        const unique = [...new Set(newlyChosen)]
        const [found] = await tx<{ n: number }[]>`select count(*)::int as n from ${tx(table)}
          where id = any(${unique}::uuid[]) and project_id = ${projectId} and deleted_at is null`
        if (found?.n !== unique.length) customizationRefused('invalid_filter')
      }
    }
    if (type === 'person') {
      const people = values.filter((v): v is string => typeof v === 'string' && !['me', 'none', 'unassigned'].includes(v))
      if (!people.every((id) => z.uuid().safeParse(id).success) || !(await propertyPeopleBelong(tx, ctx, projectId, [...new Set(people)])))
        customizationRefused('invalid_filter')
    }
  }
  return config
}
