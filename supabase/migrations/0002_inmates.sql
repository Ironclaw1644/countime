-- Inmate directory. Public-record facts only: what the BOP's own locator shows.
-- Cooperation and case links are deliberately not stored here.
create table if not exists countime.inmates (
  reg            text primary key check (reg ~ '^[0-9]{5}-[0-9]{3}$'),
  first_name     text not null,
  middle_name    text not null default '',
  last_name      text not null,
  suffix         text not null default '',
  search_name    text generated always as (lower(first_name || ' ' || middle_name || ' ' || last_name)) stored,
  age            integer,
  sex            text,
  facility_code  text not null,
  release_label  text not null default '',   -- as BOP shows it: date, LIFE or UNKNOWN
  release_date   date,
  district       text not null,
  circuit        text not null,
  case_reviewed  boolean not null default false, -- false = nobody has checked the case yet
  hidden         boolean not null default false,
  hidden_reason  text,
  bop_checked_at date not null,
  created_at     timestamptz not null default now()
);
create index if not exists inmates_visible_idx on countime.inmates (hidden, last_name, first_name);
create index if not exists inmates_facility_idx on countime.inmates (facility_code);

create table if not exists countime.prisons (
  code text primary key, name text not null, security text, gender text, has_camp boolean not null default false,
  mail_name text not null, street text not null, street2 text not null default '',
  city text not null, state text not null, zip text not null, bop_url text
);

-- "Take this page down" requests. The page is hidden first and reviewed after.
create table if not exists countime.inmate_removals (
  id uuid primary key default gen_random_uuid(),
  reg text not null, relationship text, email text, note text, ip_hash text,
  auto_hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists inmate_removals_ip_idx on countime.inmate_removals (ip_hash, created_at desc);

alter table countime.inmates         enable row level security;
alter table countime.prisons         enable row level security;
alter table countime.inmate_removals enable row level security;
grant select, insert, update, delete on countime.inmates, countime.prisons, countime.inmate_removals to service_role;
