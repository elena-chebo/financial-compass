-- Apply once after schema.sql and hw3.sql. No data backfill.
begin;
set local lock_timeout='3s';
create table public.annual_plans (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 input jsonb not null check(jsonb_typeof(input)='object'),
 purchases jsonb not null check(jsonb_typeof(purchases)='array'),
 start_month text not null check(start_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 is_educational boolean not null,
 request_id uuid not null unique,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(input ? 'educational' and input->'educational'=to_jsonb(is_educational))
);
alter table public.annual_plans enable row level security;
revoke all on public.annual_plans from public,anon,authenticated;
grant select,insert,update on public.annual_plans to authenticated;
create policy owner on public.annual_plans for all to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create index annual_owner on public.annual_plans(user_id,updated_at desc);
alter table public.events add constraint events_kind_individual check(kind in (
 'started','completed','saved','save_error','savings_plan_viewed','savings_plan_updated',
 'calendar_export_started','calendar_export_retried','calendar_export_failed','calendar_export_succeeded',
 'annual_plan_opened','annual_purchase_added','annual_plan_calculated','annual_plan_saved',
 'purchase_added_to_annual_plan','pdf_export_started','pdf_export_generated','pdf_export_failed'));
alter table public.events drop constraint events_kind_check;
alter table public.events rename constraint events_kind_individual to events_kind_check;
commit;
