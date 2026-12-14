-- Broad case type, sorted automatically from the DOJ sentencing headline. Null = not known or not sure.
alter table countime.inmates add column if not exists case_types text[];
create index if not exists inmates_case_types_idx on countime.inmates using gin (case_types);
comment on table countime.inmates is 'Public-record facts. Never store cooperation or links to the case here.';
