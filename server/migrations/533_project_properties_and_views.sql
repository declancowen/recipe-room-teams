-- Definitions are project vocabulary. Values belong to tasks; renaming or
-- archiving a definition never destroys the values already written with it.
create table project_property (
  id uuid primary key,
  workspace_id uuid not null references workspace(id),
  project_id uuid not null references project(id),
  created_by uuid not null references actor(id),
  name text not null check (length(btrim(name)) between 1 and 100),
  type text not null check (type in ('text','number','checkbox','date','url','person','select','multi_select')),
  icon text not null check (length(icon) between 1 and 80 and icon ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) <= 200),
  created_at timestamptz not null default date_trunc('milliseconds', clock_timestamp()),
  updated_at timestamptz not null default date_trunc('milliseconds', clock_timestamp()),
  deleted_at timestamptz
);
create unique index project_property_name on project_property(project_id, lower(btrim(name))) where deleted_at is null;
create index project_property_scope on project_property(workspace_id, project_id);

create table task_property_value (
  task_id uuid not null references task(id) on delete cascade,
  property_id uuid not null references project_property(id) on delete cascade,
  workspace_id uuid not null references workspace(id),
  project_id uuid not null references project(id),
  value jsonb not null check (value <> 'null'::jsonb and octet_length(value::text) <= 100000),
  primary key(task_id, property_id)
);
create index task_property_by_definition on task_property_value(property_id, task_id);
create index task_property_by_scope on task_property_value(workspace_id, project_id);

-- Shared views are deliberate project settings. A personal view is only its
-- creator's, including when that creator opens another device.
create table project_view (
  id uuid primary key,
  workspace_id uuid not null references workspace(id),
  project_id uuid not null references project(id),
  created_by uuid not null references actor(id),
  name text not null check (length(btrim(name)) between 1 and 100),
  icon text not null check (length(icon) between 1 and 80 and icon ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  visibility text not null check (visibility in ('personal','project')),
  config jsonb not null check (jsonb_typeof(config) = 'object' and octet_length(config::text) <= 100000),
  created_at timestamptz not null default date_trunc('milliseconds', clock_timestamp()),
  updated_at timestamptz not null default date_trunc('milliseconds', clock_timestamp()),
  deleted_at timestamptz
);
create unique index project_view_shared_name on project_view(project_id, lower(btrim(name)))
  where visibility = 'project' and deleted_at is null;
create unique index project_view_personal_name on project_view(project_id, created_by, lower(btrim(name)))
  where visibility = 'personal' and deleted_at is null;
create index project_view_scope on project_view(workspace_id, project_id);

-- These version stamps travel through JSON as milliseconds. Advancing by at
-- least one millisecond makes two writes in one clock tick distinguishable.
create function touch_project_definition() returns trigger language plpgsql as $$
begin
  new.updated_at := date_trunc('milliseconds', greatest(clock_timestamp(), old.updated_at + interval '1 millisecond'));
  return new;
end $$;
create trigger project_property_touch before update on project_property
  for each row execute function touch_project_definition();
create trigger project_view_touch before update on project_view
  for each row execute function touch_project_definition();

create function check_project_definition_scope() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from project p where p.id = new.project_id and p.workspace_id = new.workspace_id) then
    raise check_violation using message = 'Definition does not belong to this project workspace';
  end if;
  return new;
end $$;
create trigger project_property_scope before insert or update of project_id, workspace_id on project_property
  for each row execute function check_project_definition_scope();
create trigger project_view_scope before insert or update of project_id, workspace_id on project_view
  for each row execute function check_project_definition_scope();

create function check_task_property_scope() returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from task t join project_property p on p.id = new.property_id
    where t.id = new.task_id and t.project_id = new.project_id and p.project_id = new.project_id
      and t.workspace_id = new.workspace_id and p.workspace_id = new.workspace_id
      and t.deleted_at is null and p.deleted_at is null
  ) then
    raise check_violation using message = 'Property does not belong to this task project';
  end if;
  return new;
end $$;
create trigger task_property_scope before insert or update on task_property_value
  for each row execute function check_task_property_scope();

alter table project_property enable row level security;
alter table project_view enable row level security;
alter table task_property_value enable row level security;
create policy project_property_scope on project_property for all to tracker_app
  using (workspace_id = current_workspace() and in_project(project_id))
  with check (workspace_id = current_workspace() and in_project(project_id));
create policy project_view_scope on project_view for all to tracker_app
  using (workspace_id = current_workspace() and in_project(project_id)
         and (visibility = 'project' or created_by = current_actor()))
  with check (workspace_id = current_workspace() and in_project(project_id)
              and (visibility = 'project' or created_by = current_actor()));
-- A moved task keeps historical values in their original project, but its
-- new project cannot read them. Moving back does not lose the old values.
create policy task_property_scope on task_property_value for all to tracker_app
  using (workspace_id = current_workspace() and in_project(project_id)
         and exists (select 1 from task t where t.id = task_id and t.project_id = task_property_value.project_id
                     and t.workspace_id = task_property_value.workspace_id and t.deleted_at is null))
  with check (workspace_id = current_workspace() and in_project(project_id)
              and exists (select 1 from task t where t.id = task_id and t.project_id = task_property_value.project_id
                          and t.workspace_id = task_property_value.workspace_id and t.deleted_at is null));
grant select, insert, update, delete on project_property, project_view, task_property_value to tracker_app;
