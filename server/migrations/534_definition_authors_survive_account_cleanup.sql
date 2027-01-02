-- Account cleanup discovers retained content by its author_id. Definitions
-- already expose their creator as created_by; this stored alias lets the same
-- cleanup retain that actor while a property or shared view still names them.
alter table project_property add column author_id uuid
  generated always as (created_by) stored references actor(id);
alter table project_view add column author_id uuid
  generated always as (created_by) stored references actor(id);
