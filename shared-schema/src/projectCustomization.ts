import { z } from 'zod'
import { DateOnly, Timestamp, Uuid } from './primitives.js'

/** Names only: clients resolve these against their packaged Lucide catalog. */
export const LucideIconName = z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
export const ProjectPropertyType = z.enum(['text', 'number', 'checkbox', 'date', 'url', 'person', 'select', 'multi_select'])
export const ProjectPropertyColor = z.enum(['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'])
export const ProjectPropertyOption = z.object({
  id: Uuid,
  name: z.string().trim().min(1).max(100),
  color: ProjectPropertyColor.default('default'),
})
export const ProjectPropertyOptions = z.array(ProjectPropertyOption).max(200).superRefine((options, ctx) => {
  if (new Set(options.map((o) => o.id.toLowerCase())).size !== options.length)
    ctx.addIssue({ code: 'custom', message: 'Option ids must be unique.' })
  if (new Set(options.map((o) => o.name.toLocaleLowerCase('en-US'))).size !== options.length)
    ctx.addIssue({ code: 'custom', message: 'Option names must be unique.' })
})
const PropertyMoment = z.union([DateOnly, Timestamp])
export const PropertyDateValue = z.object({ start: PropertyMoment, end: PropertyMoment.nullable().optional() }).strict()
export const ProjectPropertyValue = z.union([
  z.string().max(10_000),
  z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER),
  z.boolean(),
  z.array(z.string().max(100)).max(200),
  PropertyDateValue,
])
export const TaskPropertyValues = z.record(Uuid, ProjectPropertyValue)
export const TaskPropertyChanges = z.record(Uuid, ProjectPropertyValue.nullable())
  .refine((values) => Object.keys(values).length <= 100, 'Too many property changes.')
  .refine((values) => JSON.stringify(values).length <= 100_000, 'Property values are too large.')

const definition = {
  name: z.string().trim().min(1).max(100),
  type: ProjectPropertyType,
  icon: LucideIconName,
  options: ProjectPropertyOptions.default([]),
}
export const CreateProjectProperty = z.object(definition).strict().superRefine((property, ctx) => {
  if (!['select', 'multi_select'].includes(property.type) && property.options.length)
    ctx.addIssue({ code: 'custom', message: 'Only selection properties have options.' })
})
export const PatchProjectProperty = z.object({
  name: definition.name.optional(),
  type: definition.type.optional(),
  icon: definition.icon.optional(),
  options: ProjectPropertyOptions.optional(),
  base_updated_at: Timestamp,
}).strict().refine((p) => Object.keys(p).length > 1, 'No property changes were supplied.')
export const ProjectProperty = z.object({
  id: Uuid,
  project_id: Uuid,
  name: definition.name,
  type: ProjectPropertyType,
  icon: LucideIconName,
  options: ProjectPropertyOptions,
  created_at: Timestamp,
  updated_at: Timestamp,
  has_values: z.boolean(),
})
export const ProjectProperties = z.object({ properties: z.array(ProjectProperty), can_manage: z.boolean() })

export const ViewLayout = z.enum(['list', 'board', 'timeline', 'calendar'])
export const ViewVisibility = z.enum(['personal', 'project'])
export const BuiltinViewField = z.enum([
  'title', 'number', 'status', 'priority', 'assignee', 'description', 'agent',
  'sprint', 'due', 'starts', 'labels', 'created', 'completed', 'updated', 'votes', 'age', 'images',
])
export const ViewField = z.union([
  BuiltinViewField,
  z.string().regex(/^property:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
])
export const ViewFilterOperator = z.enum([
  'is', 'is_not', 'any_of', 'none_of', 'contains', 'not_contains',
  'is_empty', 'is_not_empty', 'gt', 'gte', 'lt', 'lte', 'before', 'after',
])
export const ViewFilter = z.object({
  field: ViewField,
  operator: ViewFilterOperator,
  value: z.union([z.string().max(10_000), z.number().finite(), z.boolean(), z.array(z.string().max(100)).max(200)]).nullable().optional(),
}).strict()
export const ViewSort = z.object({ field: z.union([ViewField, z.literal('manual')]), direction: z.enum(['asc', 'desc']) }).strict()
export const ProjectViewConfig = z.object({
  version: z.literal(1),
  layout: ViewLayout,
  visible_fields: z.array(ViewField).max(100),
  group_by: z.union([ViewField, z.literal('none')]),
  group_order: z.array(z.string().max(100)).max(200).default([]),
  hidden_groups: z.array(z.string().max(100)).max(200).default([]),
  hide_empty_groups: z.boolean().default(false),
  sorts: z.array(ViewSort).max(3),
  filter_mode: z.enum(['all', 'any']),
  filters: z.array(ViewFilter).max(30),
}).strict().superRefine((config, ctx) => {
  if (new Set(config.visible_fields).size !== config.visible_fields.length)
    ctx.addIssue({ code: 'custom', message: 'Visible properties must be unique.' })
  if (new Set(config.sorts.map((s) => s.field)).size !== config.sorts.length)
    ctx.addIssue({ code: 'custom', message: 'Sort properties must be unique.' })
})
const viewDefinition = {
  name: z.string().trim().min(1).max(100),
  icon: LucideIconName,
  visibility: ViewVisibility,
  config: ProjectViewConfig,
}
export const CreateProjectView = z.object(viewDefinition).strict()
export const PatchProjectView = z.object({
  name: viewDefinition.name.optional(),
  icon: viewDefinition.icon.optional(),
  visibility: ViewVisibility.optional(),
  config: ProjectViewConfig.optional(),
  base_updated_at: Timestamp,
}).strict().refine((p) => Object.keys(p).length > 1, 'No view changes were supplied.')
export const ProjectView = z.object({
  id: Uuid,
  project_id: Uuid,
  ...viewDefinition,
  created_by: Uuid,
  created_at: Timestamp,
  updated_at: Timestamp,
  can_edit: z.boolean(),
})
export const ProjectViews = z.object({ views: z.array(ProjectView), can_create: z.boolean(), can_share: z.boolean() })
export const ArchiveProjectDefinition = z.object({ base_updated_at: Timestamp }).strict()

export type ProjectPropertyType = z.infer<typeof ProjectPropertyType>
export type ProjectPropertyOption = z.infer<typeof ProjectPropertyOption>
export type ProjectPropertyValue = z.infer<typeof ProjectPropertyValue>
export type TaskPropertyValues = z.infer<typeof TaskPropertyValues>
export type ProjectProperty = z.infer<typeof ProjectProperty>
export type ProjectViewConfig = z.infer<typeof ProjectViewConfig>
export type ProjectView = z.infer<typeof ProjectView>
export type ViewFilter = z.infer<typeof ViewFilter>
export type ViewSort = z.infer<typeof ViewSort>
