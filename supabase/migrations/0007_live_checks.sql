-- One row per live BOP check made when someone's name comes up.
create table if not exists countime.live_checks (
  id bigint generated always as identity primary key, result text not null, created_at timestamptz not null default now()
);
create index if not exists live_checks_recent_idx on countime.live_checks (created_at desc);
alter table countime.live_checks enable row level security;
grant select, insert on countime.live_checks to service_role;
