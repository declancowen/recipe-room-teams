import { Hono } from 'hono'
import { v7 as uuidv7 } from 'uuid'
import { z } from 'zod'
import {
  ArchiveProjectDefinition,
  CreateProjectProperty,
  CreateProjectView,
  PatchProjectProperty,
  PatchProjectView,
  type ProjectProperty,
  type ProjectViewConfig,
} from '@tracker/shared-schema'
import { withActor, type Tx } from '../db.js'
import { allowIn, type AuthContext } from '../auth/context.js'
import {
  customizationChanged,
  customizationRefused,
  sameDefinitionVersion,
  validPropertyDefinition,
  validateViewConfig,
} from '../projectCustomization.js'
import { record } from './activity.js'

export const projectCustomization = new Hono<{ Variables: { ctx: AuthContext } }>()
type Property = Omit<ProjectProperty, 'created_at' | 'updated_at'> & { created_at: Date; updated_at: Date }
type View = {
  id: string
  project_id: string
  created_by: string
  name: string
  icon: string
  visibility: 'personal' | 'project'
  config: ProjectViewConfig
  created_at: Date
  updated_at: Date
}
const manage = (ctx: AuthContext, project: string) => allowIn(ctx, 'project.tools', project)
const create = (ctx: AuthContext, project: string) => allowIn(ctx, 'content.create', project)
const edits = (ctx: AuthContext, view: View) =>
  view.visibility === 'project' ? manage(ctx, view.project_id) : view.created_by === ctx.actorId && create(ctx, view.project_id)
const idOf = (value: string) => {
  if (!z.uuid().safeParse(value).success) customizationRefused('not_found', 404)
  return value.toLowerCase()
}
async function seen(tx: Tx, ctx: AuthContext, project: string, hold = false) {
  const rows = await tx`select id from project where id = ${project} and workspace_id = ${ctx.workspaceId}
    and deleted_at is null ${hold ? tx`for update` : tx``}`
  if (!rows.length) customizationRefused('not_found', 404)
}
const propertyColumns = (tx: Tx) => tx`id, project_id, name, type, icon, options, created_at, updated_at,
  project_property_used(id) as has_values`
const viewColumns = (tx: Tx) => tx`id, project_id, created_by, name, icon, visibility, config, created_at, updated_at`
async function property(tx: Tx, project: string, id: string, hold = false): Promise<Property> {
  const [row] = await tx<Property[]>`select ${propertyColumns(tx)} from project_property
    where id = ${id} and project_id = ${project} and deleted_at is null ${hold ? tx`for update` : tx``}`
  if (!row) customizationRefused('not_found', 404)
  return row
}
async function view(tx: Tx, project: string, id: string, hold = false): Promise<View> {
  const [row] = await tx<View[]>`select ${viewColumns(tx)} from project_view
    where id = ${id} and project_id = ${project} and deleted_at is null ${hold ? tx`for update` : tx``}`
  if (!row) customizationRefused('not_found', 404)
  return row
}
async function definitionWrite<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    const failure = error as { code?: string; message?: string }
    if (failure.code === '23505') customizationRefused('taken', 409)
    if (failure.code === '23514' && ['property_has_values', 'option_in_use'].includes(failure.message ?? ''))
      customizationRefused(failure.message!, 409)
    throw error
  }
}
const options = (value: ProjectProperty['options']) => value.map((option) => ({ ...option, id: option.id.toLowerCase() }))

projectCustomization.get('/projects/:projectId/properties', async (c) => {
  const ctx = c.get('ctx'),
    project = idOf(c.req.param('projectId'))
  const properties = await withActor(ctx.actorId, ctx.workspaceId, async (tx) => {
    await seen(tx, ctx, project)
    return tx<Property[]>`select ${propertyColumns(tx)} from project_property
      where project_id = ${project} and deleted_at is null order by created_at, id`
  })
  return c.json({ properties, can_manage: manage(ctx, project) })
})
projectCustomization.post('/projects/:projectId/properties', async (c) => {
  const ctx = c.get('ctx'),
    project = idOf(c.req.param('projectId'))
  const body = CreateProjectProperty.safeParse(await c.req.json().catch(() => null))
  if (!body.success) customizationRefused('invalid')
  const result = await definitionWrite(() =>
    withActor(ctx.actorId, ctx.workspaceId, async (tx) => {
      await seen(tx, ctx, project, true)
      if (!manage(ctx, project)) customizationRefused('forbidden', 403)
      const [count] = await tx<{ n: number }[]>`select count(*)::int as n from project_property
      where project_id = ${project} and deleted_at is null`
      if ((count?.n ?? 0) >= 100) customizationRefused('limit_reached', 409)
      const id = uuidv7(),
        input = body.data
      await tx`insert into project_property(id, workspace_id, project_id, created_by, name, type, icon, options)
      values (${id}, ${ctx.workspaceId}, ${project}, ${ctx.actorId}, ${input.name}, ${input.type}, ${input.icon}, ${tx.json(options(input.options) as never)})`
      await record(tx, ctx, 'project.update', { projectId: project, meta: { property_id: id, operation: 'create' } })
      await customizationChanged(tx, ctx, project, 'property', id, 'create')
      return property(tx, project, id)
    }),
  )
  return c.json(result, 201)
})
projectCustomization.patch('/projects/:projectId/properties/:propertyId', async (c) => {
  const ctx = c.get('ctx'),
    project = idOf(c.req.param('projectId')),
    id = idOf(c.req.param('propertyId'))
  const body = PatchProjectProperty.safeParse(await c.req.json().catch(() => null))
  if (!body.success) customizationRefused('invalid')
  const result = await definitionWrite(() =>
    withActor(ctx.actorId, ctx.workspaceId, async (tx) => {
      await seen(tx, ctx, project)
      const before = await property(tx, project, id, true)
      if (!manage(ctx, project)) customizationRefused('forbidden', 403)
      if (!sameDefinitionVersion(before.updated_at, body.data.base_updated_at)) customizationRefused('stale', 409)
      const d = body.data,
        type = d.type ?? before.type
      if (type !== before.type && before.has_values) customizationRefused('property_has_values', 409)
      const choices = options(d.options ?? (!['select', 'multi_select'].includes(type) ? [] : before.options))
      validPropertyDefinition({ name: d.name ?? before.name, type, icon: d.icon ?? before.icon, options: choices })
      for (const removed of before.options.filter((old) => !choices.some((next) => next.id === old.id))) {
        const [used] = await tx<{ used: boolean }[]>`select project_property_option_used(${id}, ${removed.id}) as used`
        if (used?.used) customizationRefused('option_in_use', 409)
      }
      await tx`update project_property set name = ${d.name ?? before.name}, type = ${type}, icon = ${d.icon ?? before.icon},
      options = ${tx.json(choices as never)} where id = ${id} and project_id = ${project}`
      await record(tx, ctx, 'project.update', { projectId: project, meta: { property_id: id, operation: 'update' } })
      await customizationChanged(tx, ctx, project, 'property', id, 'update')
      return property(tx, project, id)
    }),
  )
  return c.json(result)
})
projectCustomization.delete('/projects/:projectId/properties/:propertyId', async (c) => {
  const ctx = c.get('ctx'),
    project = idOf(c.req.param('projectId')),
    id = idOf(c.req.param('propertyId'))
  const body = ArchiveProjectDefinition.safeParse(await c.req.json().catch(() => null))
  if (!body.success) customizationRefused('invalid')
  await withActor(ctx.actorId, ctx.workspaceId, async (tx) => {
    await seen(tx, ctx, project)
    const before = await property(tx, project, id, true)
    if (!manage(ctx, project)) customizationRefused('forbidden', 403)
    if (!sameDefinitionVersion(before.updated_at, body.data.base_updated_at)) customizationRefused('stale', 409)
    await tx`update project_property set deleted_at = clock_timestamp() where id = ${id} and project_id = ${project}`
    await record(tx, ctx, 'project.update', { projectId: project, meta: { property_id: id, operation: 'archive' } })
    await customizationChanged(tx, ctx, project, 'property', id, 'archive')
  })
  return c.json({ ok: true })
})

projectCustomization.get('/projects/:projectId/views', async (c) => {
  const ctx = c.get('ctx'),
    project = idOf(c.req.param('projectId'))
  const views = await withActor(ctx.actorId, ctx.workspaceId, async (tx) => {
    await seen(tx, ctx, project)
    return tx<View[]>`select ${viewColumns(tx)} from project_view
      where project_id = ${project} and deleted_at is null order by created_at, id`
  })
  return c.json({
    views: views.map((v) => ({ ...v, can_edit: edits(ctx, v) })),
    can_create: create(ctx, project),
    can_share: manage(ctx, project),
  })
})
projectCustomization.post('/projects/:projectId/views', async (c) => {
  const ctx = c.get('ctx'),
    project = idOf(c.req.param('projectId'))
  const body = CreateProjectView.safeParse(await c.req.json().catch(() => null))
  if (!body.success) customizationRefused('invalid')
  const result = await definitionWrite(() =>
    withActor(ctx.actorId, ctx.workspaceId, async (tx) => {
      await seen(tx, ctx, project, true)
      if (!create(ctx, project) || (body.data.visibility === 'project' && !manage(ctx, project))) customizationRefused('forbidden', 403)
      const [count] = await tx<{ n: number }[]>`select count(*)::int as n from project_view
      where project_id = ${project} and deleted_at is null and visibility = ${body.data.visibility}
        ${body.data.visibility === 'personal' ? tx`and created_by = ${ctx.actorId}` : tx``}`
      if ((count?.n ?? 0) >= 100) customizationRefused('limit_reached', 409)
      const config = await validateViewConfig(tx, ctx, project, body.data.config)
      const id = uuidv7(),
        d = body.data
      await tx`insert into project_view(id, workspace_id, project_id, created_by, name, icon, visibility, config)
      values (${id}, ${ctx.workspaceId}, ${project}, ${ctx.actorId}, ${d.name}, ${d.icon}, ${d.visibility}, ${tx.json(config as never)})`
      if (d.visibility === 'project')
        await record(tx, ctx, 'project.update', { projectId: project, meta: { view_id: id, operation: 'create' } })
      await customizationChanged(tx, ctx, project, 'view', id, 'create', d.visibility === 'personal')
      const row = await view(tx, project, id)
      return { ...row, can_edit: edits(ctx, row) }
    }),
  )
  return c.json(result, 201)
})
projectCustomization.patch('/projects/:projectId/views/:viewId', async (c) => {
  const ctx = c.get('ctx'),
    project = idOf(c.req.param('projectId')),
    id = idOf(c.req.param('viewId'))
  const body = PatchProjectView.safeParse(await c.req.json().catch(() => null))
  if (!body.success) customizationRefused('invalid')
  const result = await definitionWrite(() =>
    withActor(ctx.actorId, ctx.workspaceId, async (tx) => {
      await seen(tx, ctx, project)
      const before = await view(tx, project, id, true)
      if (!edits(ctx, before)) customizationRefused('forbidden', 403)
      if (!sameDefinitionVersion(before.updated_at, body.data.base_updated_at)) customizationRefused('stale', 409)
      const d = body.data,
        visibility = d.visibility ?? before.visibility
      if (visibility === 'project' && !manage(ctx, project)) customizationRefused('forbidden', 403)
      if (before.visibility === 'project' && visibility === 'personal') customizationRefused('shared_view_requires_copy', 409)
      const config = await validateViewConfig(tx, ctx, project, d.config ?? before.config, before.config)
      await tx`update project_view set name = ${d.name ?? before.name}, icon = ${d.icon ?? before.icon},
      visibility = ${visibility}, config = ${tx.json(config as never)} where id = ${id} and project_id = ${project}`
      if (visibility === 'project')
        await record(tx, ctx, 'project.update', { projectId: project, meta: { view_id: id, operation: 'update' } })
      await customizationChanged(tx, ctx, project, 'view', id, 'update', visibility === 'personal')
      const row = await view(tx, project, id)
      return { ...row, can_edit: edits(ctx, row) }
    }),
  )
  return c.json(result)
})
projectCustomization.delete('/projects/:projectId/views/:viewId', async (c) => {
  const ctx = c.get('ctx'),
    project = idOf(c.req.param('projectId')),
    id = idOf(c.req.param('viewId'))
  const body = ArchiveProjectDefinition.safeParse(await c.req.json().catch(() => null))
  if (!body.success) customizationRefused('invalid')
  await withActor(ctx.actorId, ctx.workspaceId, async (tx) => {
    await seen(tx, ctx, project)
    const before = await view(tx, project, id, true)
    if (!edits(ctx, before)) customizationRefused('forbidden', 403)
    if (!sameDefinitionVersion(before.updated_at, body.data.base_updated_at)) customizationRefused('stale', 409)
    await tx`update project_view set deleted_at = clock_timestamp() where id = ${id} and project_id = ${project}`
    if (before.visibility === 'project')
      await record(tx, ctx, 'project.update', { projectId: project, meta: { view_id: id, operation: 'archive' } })
    await customizationChanged(tx, ctx, project, 'view', id, 'archive', before.visibility === 'personal')
  })
  return c.json({ ok: true })
})
