-- Visitors get one random person at a time. There is no browsable list, and
-- pages use a random id so register numbers can't be walked through.
alter table countime.inmates alter column district drop not null;
alter table countime.inmates alter column circuit drop not null;
alter table countime.inmates add column if not exists public_id uuid not null default gen_random_uuid();
alter table countime.inmates add column if not exists picks integer not null default 0;
create unique index if not exists inmates_public_id_idx on countime.inmates (public_id);

create table if not exists countime.picks (
  id bigint generated always as identity primary key, ip_hash text, created_at timestamptz not null default now()
);
create index if not exists picks_recent_idx on countime.picks (ip_hash, created_at desc);
alter table countime.picks enable row level security;
grant select, insert on countime.picks to service_role;

-- p_skip: case types to leave out. People whose case type isn't known are left
-- out too whenever anything is skipped, because we can't promise what it is.
-- People who have been picked less often are more likely to come up.
create or replace function countime.pick_person(
  p_age_min int default null, p_age_max int default null, p_race text default null, p_sex text default null,
  p_codes text[] default null, p_skip text[] default null, p_sent_min int default null, p_sent_max int default null,
  p_out_from date default null, p_out_to date default null, p_not uuid default null, p_count_only boolean default false
) returns table (public_id uuid, total bigint)
language plpgsql security invoker set search_path = countime as $$
declare v_id uuid; v_total bigint;
begin
  create temp table _m on commit drop as
    select i.public_id as pid, i.picks as n from countime.inmates i
    where not i.hidden and i.left_at is null and (i.release_date is null or i.release_date >= current_date)
      and (p_age_min is null or i.age >= p_age_min) and (p_age_max is null or i.age <= p_age_max)
      and (p_race is null or i.race = p_race) and (p_sex is null or i.sex = p_sex)
      and (p_codes is null or i.facility_code = any(p_codes))
      and (coalesce(cardinality(p_skip),0) = 0 or (i.case_types is not null and not i.case_types && p_skip))
      and (p_sent_min is null or i.sentence_months >= p_sent_min) and (p_sent_max is null or i.sentence_months <= p_sent_max)
      and (p_out_from is null or i.release_date >= p_out_from) and (p_out_to is null or i.release_date < p_out_to);
  select count(*) into v_total from _m;
  if not p_count_only then
    select pid into v_id from _m where p_not is null or pid <> p_not or v_total = 1 order by random() * (1 + n) limit 1;
    if v_id is not null then update countime.inmates i set picks = i.picks + 1 where i.public_id = v_id; end if;
  end if;
  drop table _m;
  return query select v_id, v_total;
end $$;
revoke all on function countime.pick_person from public;
do $$ begin
  execute 'revoke all on function countime.pick_person from anon, authenticated';
exception when undefined_object then null; end $$;
grant execute on function countime.pick_person to service_role;
