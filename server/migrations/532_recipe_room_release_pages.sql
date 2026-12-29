/* Recipe Room's releases belong to this fork. Preserve old migration history,
   discard a cached upstream notice, then constrain future notices to our repo. */
update instance_setting
set release_version = null, release_url = null, release_published_at = null,
    release_security = false, release_checked_at = null
where release_url is not null
  and release_url !~ '^https://github\.com/declancowen/tuff/releases/[A-Za-z0-9._/-]{1,200}$';

alter table instance_setting drop constraint instance_setting_release_url_check;
alter table instance_setting add constraint instance_setting_release_url_check
  check (release_url ~ '^https://github\.com/declancowen/tuff/releases/[A-Za-z0-9._/-]{1,200}$');
