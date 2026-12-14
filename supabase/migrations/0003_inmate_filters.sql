alter table countime.inmates add column if not exists race text;
alter table countime.inmates add column if not exists sentenced_on date;
alter table countime.inmates add column if not exists sentence_months integer;  -- 9999 = life, null = unknown
alter table countime.inmates add column if not exists left_at date;             -- no longer in a prison; off the site
alter table countime.inmates add column if not exists left_reason text;         -- released | halfway_or_home | not_in_custody
create index if not exists inmates_live_idx on countime.inmates (last_name, first_name) where not hidden and left_at is null;
create table if not exists countime.inmate_checks (
  id bigint generated always as identity primary key, ran_at timestamptz not null default now(),
  checked integer not null, came_in integer not null, left_released integer not null,
  left_halfway_or_home integer not null, left_other integer not null, moved integer not null, listed_after integer not null
);
alter table countime.inmate_checks enable row level security;
grant select, insert on countime.inmate_checks to service_role;
