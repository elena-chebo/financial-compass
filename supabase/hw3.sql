begin;
alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check check(kind in ('started','completed','saved','save_error','savings_plan_viewed','savings_plan_updated','calendar_export_started','calendar_export_retried','calendar_export_failed','calendar_export_succeeded'));
create table public.calendar_runs(
 id uuid primary key, user_id uuid not null default auth.uid() references auth.users,
 scenario_id uuid not null references public.scenarios, plan_id text not null, version text not null,
 parameters jsonb not null, event_ids text[] not null default '{}',
 status text not null check(status in ('started','partial','failed','succeeded')),
 attempt integer not null check(attempt>0), started_at timestamptz default now() not null,
 error_code text, error_message text, unique(user_id,plan_id,version,attempt)
);
alter table public.calendar_runs enable row level security;
revoke all on public.calendar_runs from public,anon,authenticated;
grant select,insert,update on public.calendar_runs to authenticated;
create policy own_runs on public.calendar_runs for all to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()) and exists(select 1 from public.scenarios s where s.id=scenario_id and s.user_id=(select auth.uid())));
commit;
