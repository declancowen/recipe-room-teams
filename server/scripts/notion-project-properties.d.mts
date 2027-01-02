import type { ProjectPropertyOption, ProjectPropertyType, ProjectPropertyValue } from '@tracker/shared-schema'

export const PRODUCT: string
export type SourceInput = {
  source: { workspace: unknown; source: unknown; fetchedAt: string; rows: Record<string, unknown>[] }
  configuration: { workspace: unknown; schema: { schema: Record<string, unknown> }; views: Record<string, unknown>[] }
  mapping: Record<string, { id: string; number: number }>
  previous: { lists: Record<string, string> }
  projectId?: string
}
export type ReconciliationPlan = {
  version: 1
  project_id: string
  expected_tasks: number
  source: { workspace_id: string; collection_id: string; fetched_at: string }
  properties: { key: string; name: string; type: ProjectPropertyType; icon: string; options: ProjectPropertyOption[] }[]
  statuses: { name: string; existing_id: string | null }[]
  tasks: { task_id: string; expected_number: number; source_id: string; source_url: string;
    source_status: string; source_priority: string | null; properties: Record<string, ProjectPropertyValue | null> }[]
  views: { name: string; icon: string; visibility: 'project'; config: {
    version: 1; layout: 'list'; visible_fields: string[]; group_by: string; group_order: string[];
    hidden_groups: string[]; hide_empty_groups: boolean; filter_mode: 'all';
    sorts: { field: string; direction: 'asc' | 'desc' }[];
    filters: { field: string; operator: string; value?: string | string[] }[];
  } }[]
}
export type Api = (path: string, method?: string, body?: unknown) => Promise<any>
export function buildPlan(input: SourceInput): ReconciliationPlan
export function apiClient(origin: string, bearer: string): Api
export function reconcile(plan: ReconciliationPlan, api: Api, options?: {
  apply?: boolean; checkpoint?: (state: Record<string, unknown>) => Promise<unknown>; pace?: number
}): Promise<Record<string, number | boolean>>
