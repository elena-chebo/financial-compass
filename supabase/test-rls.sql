-- Isolated security regression. All fixtures are rolled back, including Auth fixtures.
-- This tests PostgreSQL RLS under the actual anon/authenticated roles, not service_role.
begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); adm uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); ev uuid:=gen_random_uuid();
begin
 perform set_config('compass.a',a::text,true);
 perform set_config('compass.b',b::text,true);
 perform set_config('compass.admin',adm::text,true);
 perform set_config('compass.scenario',s::text,true);
 perform set_config('compass.event',ev::text,true);
 -- Non-login fixtures, used only to satisfy FKs in this transaction.
 insert into auth.users(id) values(a),(b),(adm);
 insert into public.admins(user_id) values(adm);
end $$;
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('compass.a'),'role','authenticated')::text,true);
do $$
declare s uuid:=current_setting('compass.scenario')::uuid; ev uuid:=current_setting('compass.event')::uuid; n integer;
begin
 insert into public.scenarios(id,input,choice,cheap_cost,is_educational,request_id)
 values(s,'{"educational":true,"purchase":"RLS transaction fixture"}','now',160000,true,gen_random_uuid());
 if (select count(*) from public.scenarios where id=s)<>1 then raise exception 'Own scenario not readable'; end if;
 update public.scenarios set input=input||'{"purchase":"Reopened and edited"}' where id=s;
 if (select input->>'purchase' from public.scenarios where id=s)<>'Reopened and edited' then raise exception 'Edit/reopen failed'; end if;
 insert into public.events(id,calculation_id,kind,is_educational,choice) values(ev,gen_random_uuid(),'saved',true,'now');
 if exists(select 1 from public.events where id=ev) then raise exception 'Non-admin can read event'; end if;
 begin
  update public.scenarios set user_id=current_setting('compass.b')::uuid where id=s;
  raise exception 'Owner transfer incorrectly allowed';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('compass.b'),'role','authenticated')::text,true);
do $$
declare n integer;
begin
 if exists(select 1 from public.scenarios where id=current_setting('compass.scenario')::uuid) then raise exception 'Foreign scenario visible'; end if;
 update public.scenarios set choice='later' where id=current_setting('compass.scenario')::uuid;
 get diagnostics n=row_count; if n<>0 then raise exception 'Foreign scenario writable'; end if;
 if exists(select 1 from public.events where id=current_setting('compass.event')::uuid) then raise exception 'Foreign events visible'; end if;
 begin
  insert into public.scenarios(id,user_id,input,choice,cheap_cost,is_educational,request_id)
  values(gen_random_uuid(),current_setting('compass.a')::uuid,'{"educational":true}','now',1,true,gen_random_uuid());
  raise exception 'Forged owner allowed';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.admins(user_id) values(current_setting('compass.b')::uuid);
  raise exception 'Self promotion allowed';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.events(id,user_id,calculation_id,kind,is_educational) values(gen_random_uuid(),current_setting('compass.a')::uuid,gen_random_uuid(),'started',true);
  raise exception 'Foreign event owner allowed';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('compass.admin'),'role','authenticated')::text,true);
do $$ begin
 if not public.is_admin() then raise exception 'Admin role not recognized'; end if;
 if not exists(select 1 from public.events where id=current_setting('compass.event')::uuid) then raise exception 'Admin cannot read journal'; end if;
 if exists(select 1 from public.scenarios where id=current_setting('compass.scenario')::uuid) then raise exception 'Admin can read foreign scenario'; end if;
end $$;
set local role anon;
select set_config('request.jwt.claims','{}',true);
do $$ begin
 begin
  perform * from public.scenarios;
  raise exception 'Anonymous read allowed';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.scenarios(id,input,choice,cheap_cost,is_educational,request_id)
  values(gen_random_uuid(),'{"educational":true}','now',1,true,gen_random_uuid());
  raise exception 'Anonymous insert allowed';
 exception when insufficient_privilege then null; end;
 begin
  perform public.is_admin();
  raise exception 'Anonymous function execution allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'PASS: owner save/read/edit; foreign read/update/insert denied; owner transfer denied; event isolation; self promotion denied; admin journal only; anonymous denied. All fixtures rolled back.' as result;
