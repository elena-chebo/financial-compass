-- Read-only inspection; run after applying schema.sql.
select n.nspname as schema, c.relname as name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('scenarios','events','admins');
select schemaname,tablename,policyname,roles,cmd,qual,with_check
from pg_policies where schemaname='public' and tablename in ('scenarios','events','admins')
order by tablename,policyname;
select table_name,grantee,privilege_type from information_schema.role_table_grants
where table_schema='public' and table_name in ('scenarios','events','admins')
  and grantee in ('anon','authenticated','PUBLIC') order by table_name,grantee,privilege_type;
select p.proname,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) as owner
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname='is_admin';
