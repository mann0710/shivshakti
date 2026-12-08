-- Undo 20261209_companies.sql: back to one business. Only safe while Shiv Shakti is the only company
-- (rows of other companies are deleted with them). Run in one transaction.
begin;

do $$
begin
  if exists (select 1 from public.companies where id <> 'c0000000-0000-4000-8000-000000000001') then
    raise exception 'Other companies exist; remove them first or restore from backup';
  end if;
end $$;

-- keys the migration added (not converted) go first, so the loop below doesn't turn them into new plain keys
alter table public.quotations drop constraint if exists quotations_company_number_key;
alter table public.event_types drop constraint if exists event_types_company_name_key;

-- policies, keys and company_id on every business table
do $$
declare
  t record; p record; k record; cols text;
  skip text[] := array['companies', 'company_members', 'platform_admins', 'staff'];
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> all (skip) loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t.tablename loop
      execute format('drop policy %I on public.%I', p.policyname, t.tablename);
    end loop;
    for k in select c.conname, c.contype, array_agg(a.attname order by x.ord) filter (where a.attname <> 'company_id') as names
             from pg_constraint c
             cross join lateral unnest(c.conkey) with ordinality x(attnum, ord)
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = x.attnum
             where c.conrelid = format('public.%I', t.tablename)::regclass and c.contype in ('p', 'u')
             group by c.conname, c.contype having bool_or(a.attname = 'company_id') loop
      select string_agg(quote_ident(n), ', ') into cols from unnest(k.names) n;
      execute format('alter table public.%I drop constraint %I', t.tablename, k.conname);
      execute format('alter table public.%I add constraint %I %s (%s)', t.tablename, k.conname,
                     case k.contype when 'p' then 'primary key' else 'unique' end, cols);
    end loop;
    execute format('alter table public.%I drop column company_id', t.tablename);
    if t.tablename = 'data_center' then
      create policy staff_read on public.data_center for select to authenticated using (private.is_staff());
      create policy owner_write on public.data_center for all to authenticated using (private.is_owner()) with check (private.is_owner());
    else
      execute format('create policy staff_all on public.%I for all to authenticated using (private.is_staff()) with check (private.is_staff())', t.tablename);
    end if;
  end loop;
end $$;

-- access from the staff list again (20261110_team_bin_tiers.sql)
create or replace function private.is_staff() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff s where lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', '')) and s.can_sign_in) $$;
create or replace function private.staff_role() returns text language sql stable security definer set search_path = ''
as $$ select s.role from public.staff s where lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', '')) and s.can_sign_in limit 1 $$;
create or replace function private.is_owner() returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(private.staff_role() = 'owner', false) $$;

create or replace function private.keep_an_owner() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.staff where role = 'owner' and can_sign_in) then
    raise exception 'Keep at least one owner who can sign in';
  end if;
  return null;
end $$;

create or replace function private.keep_deleted() returns trigger language plpgsql security definer set search_path = ''
as $$
declare r jsonb := to_jsonb(old);
begin
  insert into public.deleted_items (kind, row_id, label, data, deleted_by)
  values (tg_table_name, (r ->> 'id')::uuid,
          coalesce(r ->> 'name', r ->> 'quotation_number', r ->> 'customer_name', r ->> 'event_type', ''),
          r, auth.jwt() ->> 'email');
  return old;
end $$;

create or replace function private.assign_doc_number() returns trigger language plpgsql set search_path = ''
as $$
declare col text := tg_argv[0]; prefix text := tg_argv[1]; cur text; n int;
begin
  execute format('select ($1).%I', col) into cur using new;
  if coalesce(cur, '') <> '' then return new; end if;
  perform pg_advisory_xact_lock(hashtext('doc_number:' || tg_table_name));
  execute format('select coalesce(max(nullif(regexp_replace(%I, ''\D'', '''', ''g''), '''')::int), 0) + 1 from public.%I', col, tg_table_name) into n;
  new := jsonb_populate_record(new, jsonb_build_object(col, prefix || lpad(n::text, 4, '0')));
  return new;
end $$;

drop policy if exists "Staff manage documents" on storage.objects;
create policy "Staff manage documents" on storage.objects for all to authenticated
  using (bucket_id = 'documents' and private.is_staff()) with check (bucket_id = 'documents' and private.is_staff());

drop policy if exists staff_read on public.staff;
drop policy if exists owner_insert on public.staff;
drop policy if exists owner_update on public.staff;
drop policy if exists owner_delete on public.staff;
create policy staff_read on public.staff for select to authenticated using (private.is_staff());
create policy owner_insert on public.staff for insert to authenticated with check (private.is_owner());
create policy owner_update on public.staff for update to authenticated using (private.is_owner()) with check (private.is_owner());
create policy owner_delete on public.staff for delete to authenticated using (private.is_owner());
comment on table public.staff is null;
drop table if exists public.company_members, public.platform_admins, public.companies;
drop function if exists public.my_companies(), public.is_platform_admin(), public.create_company(text, text, text, text, text),
  public.set_company_status(uuid, text), private.can_use_path(text), private.is_support(), private.my_company(),
  private.header_company(), private.is_platform_admin(), private.my_email();


commit;
notify pgrst, 'reload schema';
