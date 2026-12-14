alter table countime.inmate_removals add column if not exists reviewed_at timestamptz;
create index if not exists inmate_removals_open_idx on countime.inmate_removals (created_at desc) where reviewed_at is null;
create table if not exists countime.admin_logins (
  id bigint generated always as identity primary key, ip_hash text, ok boolean not null, created_at timestamptz not null default now()
);
create index if not exists admin_logins_recent_idx on countime.admin_logins (created_at desc);
alter table countime.admin_logins enable row level security;
grant select, insert on countime.admin_logins to service_role;
