# Project properties and saved views

Implementation contract for the authorized customization work. These endpoints
are being implemented; the previously published desktop 0.0.3 does not have them.

## Scope and permissions

Every definition belongs to one project and workspace. Project access is checked
before permissions, so a hidden/foreign project or definition returns 404.
Read-only credentials cannot write. No client/platform flag grants permission.
All clients, including iOS and phone PWA, may expose create/edit controls when
the returned permissions permit it.

- Property definitions: project settings permission (`project.tools`).
- Personal views: members who can create content may create them, and their
  creator may edit them while retaining that right. Only the creator can read
  a personal view.
- Project views (Save for everyone): project settings permission to create,
  edit, publish or remove; everyone with project access may read them.
- Task property values: the same permission/version boundary as editing the
  task. Saving values never changes assignment or project membership.

Responses include permission booleans; clients do not reproduce the role matrix.
Shared view changes publish a project event, without forcing other clients to
navigate away from their current work.

## Property definitions

`GET /api/projects/:projectId/properties`

```json
{"properties":[],"can_manage":true}
```

`POST /api/projects/:projectId/properties` creates a definition (201).

```json
{
  "name":"Review",
  "type":"select",
  "icon":"clipboard-check",
  "options":[{"id":"<uuid>","name":"Approved","color":"green"}]
}
```

Types: `text`, `number`, `checkbox`, `date`, `url`, `person`, `select`,
`multi_select`. A property has a stable UUID. Every option has a stable UUID,
allocated by the client when it is added; renaming an option retains its UUID.
Colors: `default`, `gray`, `brown`, `orange`, `yellow`, `green`, `blue`,
`purple`, `pink`, `red`. An icon is a Lucide kebab-case name, not SVG, HTML or a
URL. The full outline catalog is packaged by clients.

Responses have `id`, `project_id`, `name`, `type`, `icon`, `options`,
`created_at`, `updated_at`, and `has_values`. Options are empty for other types.

`PATCH /api/projects/:projectId/properties/:propertyId` accepts changed
`name`, `type`, `icon`, `options`, plus required `base_updated_at`.
An obsolete version returns 409 `stale`. A type change with existing values,
or removing an option still used by tasks, returns 409 with a specific code;
existing data is preserved. Empty names, duplicate options, foreign property
references and invalid values return 400. Property count is bounded at 100 per
project and options at 200 per property.

`DELETE /api/projects/:projectId/properties/:propertyId` takes
`{"base_updated_at":"..."}` and archives the definition without deleting task
values. A view can retain an archived field reference but cannot newly select
it; clients ignore unavailable fields and identify the configuration change.

Task list/detail and task-write responses gain optional `properties`, a map
from property UUID to typed value. Missing keys are unset. Values are:

- text / url: string
- number: finite number
- checkbox: boolean (false is a value)
- date: `{ "start":"YYYY-MM-DD or ISO timestamp", "end":null }`, with an
  optional end date/time of the same form
- person: array of readable project actor UUIDs
- select: option UUID
- multi_select: array of option UUIDs

Task create and patch accept `properties` with these same keys/values; a null
value clears that key. A patch merges the supplied keys, preserving all others.
The existing task `base_updated_at` concurrency check applies when supplied;
it remains optional for fast per-key property picks, as for other task fields.
Clients send only dirty keys. Concurrent changes to different keys merge under
the task lock; an explicit base refuses a stale edit.
Property values and ordinary task fields are committed together.

## Saved views

`GET /api/projects/:projectId/views`

```json
{"views":[],"can_create":true,"can_share":true}
```

`POST /api/projects/:projectId/views` creates a view (201).

```json
{
  "name":"Bugs",
  "icon":"bug",
  "visibility":"project",
  "config":{
    "version":1,
    "layout":"list",
    "visible_fields":["number","priority","assignee","property:<uuid>"],
    "group_by":"status",
    "group_order":[],
    "hidden_groups":[],
    "hide_empty_groups":false,
    "sorts":[{"field":"priority","direction":"desc"}],
    "filter_mode":"all",
    "filters":[{"field":"property:<uuid>","operator":"is","value":"<option-uuid>"}]
  }
}
```

Layouts: `list`, `board`, `timeline`, `calendar`. Dashboard and gallery are
excluded by the user's instruction. Every view has its own Lucide icon.
`visibility` is `personal` or `project`; Save for everyone sets `project` and
persists the entire configuration above together.

Built-in display fields: `number`, `priority`, `assignee`, `description`,
`agent`, `sprint`, `due`, `starts`, `labels`, `created`, `completed`,
`updated`, `votes`, `age`, `images`.
`title` and `status` are also field references for filtering/sorting/grouping;
task title remains visible. Custom references are `property:<uuid>`.

Groups: `none`, `status`, `assignee`, `priority`, `sprint`, `labels`, `due`, or a
select/multi-select/person/checkbox custom property. Group keys are stable
option/actor UUIDs, `none` for unset, and status/list UUIDs for status groups.
An assignee group includes the existing avatar/initials beside its name/count.
The visual row-property chooser uses compact, clearly checked property rows.

Sort fields: `manual`, `title`, `number`, `priority`, `status`, `due`, `starts`,
`created`, `completed`, `updated`, `votes`, or text/number/date/select/checkbox
custom properties. Directions: `asc`, `desc`. At most three sort fields; list
position, task sort key and UUID break ties. Unset values sort last in both
directions. Priority ascending means urgent through low; selections use option
order. Day filters use `tz=<IANA zone>` for timestamp fields (UTC by default).

Filters: at most 30, with `filter_mode` `all` or `any`. Operators are `is`,
`is_not`, `any_of`, `none_of`, `contains`, `not_contains`, `is_empty`,
`is_not_empty`, `gt`, `gte`, `lt`, `lte`, `before`, `after`.
Only operators appropriate to the referenced field type are accepted.
`assignee` accepts literal `me` (resolved for the reader) and `unassigned`,
plus actor UUIDs. The Assigned seed view uses `assignee is me`, not an owner's
fixed actor UUID. `agent` and `description` are display-only for this version.
Changing a property label or option label does not break stored filters.

View responses have `id`, `project_id`, `name`, `icon`, `visibility`,
`created_by`, `config`, `created_at`, `updated_at`, and `can_edit`.
`PATCH /api/projects/:projectId/views/:viewId` takes changed fields and
required `base_updated_at`; replacing `config` is atomic. A stale version
returns 409 `stale`. Changing visibility to project checks sharing permission.
`DELETE` takes `{ "base_updated_at":"..." }` and archives the view.

`GET /api/projects/:projectId/tasks?saved_view=<uuid>` reads the named view's
filtered task data with existing task-page response shape and cursor paging.
It can be combined with `from/to` for calendar windows, `dated` for timeline
and `list` for a board column. The URL still uses `view=list|board|timeline|calendar`
for layout; the saved view identifier is separate. The server must validate
view access, property references and cursor compatibility before reading.
Clients may apply extra local display preferences without publishing them;
Save for everyone publishes a deliberate complete configuration.

## Source reconciliation

The source is the active Recipe Room Notion workspace, not its archived
namesake: data source `4b4a0207-552a-826c-b8fd-874a2828391c`. A current keyset
read exhausts all 413 rows. Target project Product is
`01a2c36f-6f1a-76fe-920a-5c1c3ab2bfe8`. Reuse the previous source-page/task-ID
mapping, verify it against current destination data, and update existing tasks
without duplicating them or replacing their descriptions/attachments.

Custom definitions preserve Review, Type, Feature, Device, Platform, Build and
Release as distinct properties with source option order/colors. Existing title,
status, priority, real member assignments use their built-in fields. Original Notion dates use
Created (Notion) and Completed on date properties: the application creation and
completion stamps record the import and must not be rewritten. Preserve original non-member assignee names as existing source
metadata; do not create accounts or invent assignments. Seed Fixes, Bugs,
Review, Features, and Assigned as project-shared views. No Notion changes.
