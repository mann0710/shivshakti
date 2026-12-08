-- Per-kind counts and hashes of catalog.sql, so live and local compare in a few rows.
with s as (select line from (
  select 'table|' || c.relname || '|rls=' || c.relrowsecurity as line
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'
  union all
  select 'column|' || table_name || '.' || column_name || '|' || data_type || '|null=' || is_nullable || '|def=' || coalesce(column_default, '')
    from information_schema.columns where table_schema = 'public'
  union all
  select 'constraint|' || conrelid::regclass || '|' || contype::text || '|' || pg_get_constraintdef(oid)
    from pg_constraint where connamespace = 'public'::regnamespace and contype in ('u', 'p', 'f', 'c')
  union all
  select 'index|' || tablename || '|' || indexdef from pg_indexes where schemaname = 'public'
  union all
  select 'policy|' || schemaname || '.' || tablename || '|' || policyname || '|' || cmd || '|' || array_to_string(roles, ',') || '|' || coalesce(qual, '') || '|' || coalesce(with_check, '')
    from pg_policies where schemaname in ('public', 'storage')
  union all
  select 'function|' || n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')|definer=' || p.prosecdef || '|md5=' || md5(p.prosrc)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private')
  union all
  select 'trigger|' || tgrelid::regclass || '|' || tgname || '|' || pg_get_triggerdef(oid)
    from pg_trigger where not tgisinternal and tgrelid::regclass::text not like 'auth.%' and tgrelid::regclass::text not like 'storage.%' and tgrelid::regclass::text not like 'realtime.%'
  union all
  select 'grant|' || table_name || '|' || grantee || '|' || string_agg(privilege_type, ',' order by privilege_type)
    from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated') group by table_name, grantee
  union all
  select 'sequence|' || sequence_name from information_schema.sequences where sequence_schema in ('public', 'private')
  union all
  select 'bucket|' || id || '|public=' || public from storage.buckets
) x)
select split_part(line, '|', 1) as kind, count(*) as n, md5(string_agg(line, E'\n' order by line)) as hash from s group by 1 order by 1;
