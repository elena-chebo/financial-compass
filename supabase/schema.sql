-- Initial additive migration. Apply once after reviewing the target project.
-- Existing objects cause an error and the transaction rolls back; nothing is dropped.
begin;

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;
revoke all on public.admins from public, anon, authenticated;
grant select on public.admins to authenticated;
create policy self_role on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

-- Owner is the migration role, never an application user.
-- Fully qualified references and an empty search_path prevent object shadowing.
create function public.is_admin() returns boolean
  language sql stable security definer set search_path = ''
  as $$
    select exists (
      select 1 from public.admins where user_id = (select auth.uid())
    )
  $$;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;

create table public.scenarios (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  input jsonb not null,
  choice text not null check (choice in ('now','later','cheaper')),
  cheap_cost numeric not null check (cheap_cost > 0 and cheap_cost <= 1000000000000),
  is_educational boolean not null,
  request_id uuid not null unique,
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(input) = 'object'),
  check (input ? 'educational' and jsonb_typeof(input->'educational') = 'boolean'),
  check ((input->>'educational')::boolean = is_educational)
);
alter table public.scenarios enable row level security;
revoke all on public.scenarios from public, anon, authenticated;
grant select, insert, update on public.scenarios to authenticated;
create policy own_read on public.scenarios for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_insert on public.scenarios for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy own_update on public.scenarios for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  calculation_id uuid not null,
  kind text not null check (kind in ('started','completed','saved','save_error')),
  is_educational boolean not null,
  choice text check (choice in ('now','later','cheaper')),
  created_at timestamptz not null default now(),
  check (kind not in ('saved','save_error') or choice is not null)
);
alter table public.events enable row level security;
revoke all on public.events from public, anon, authenticated;
grant select, insert on public.events to authenticated;
create policy event_insert on public.events for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy admin_event_read on public.events for select to authenticated
  using ((select public.is_admin()));

create index events_metric_index on public.events(is_educational,kind,calculation_id);
create index scenarios_user_index on public.scenarios(user_id,updated_at desc);
commit;

-- Separate, deliberate role assignment after creating the intended test account:
-- insert into public.admins(user_id) values ('USER_UUID');
-- No client INSERT/UPDATE/DELETE/TRUNCATE rights on admins.
-- No client DELETE rights on scenarios, nor UPDATE/DELETE rights on events.
