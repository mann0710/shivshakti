-- Several companies in one database. Every row gets company_id; each request works in one company,
-- chosen by the app's x-company-id header (or the person's only company when the header is missing).
-- Existing rows become Shiv Shakti's. Run once, in a transaction; rollback: 20261209_companies_rollback.sql.

begin;

-- ---------- companies, members, platform admins ----------
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  place text not null default '',
  modules text not null default 'both' check (modules in ('catering', 'sweets', 'both')),
  settings jsonb not null default '{}'::jsonb,   -- "How you work" answers
  status text not null default 'active' check (status in ('active', 'paused')),
  created_at timestamptz not null default now()
);

create table if not exists public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  email text not null check (email = lower(email) and length(email) between 3 and 320),
  name text,
  mobile text,
  role text not null default 'owner' check (role in ('owner', 'manager', 'counter', 'kitchen')),
  can_sign_in boolean not null default true,
  invited_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (company_id, email)
);
create index if not exists company_members_email_idx on public.company_members (email);

create table if not exists public.platform_admins (email text primary key check (email = lower(email)));

-- Shiv Shakti keeps a fixed id so this script and its rollback agree.
insert into public.companies (id, name, place, modules)
values ('c0000000-0000-4000-8000-000000000001', 'Shiv Shakti', 'Surat', 'both')
on conflict (id) do nothing;

-- Everyone on today's staff list joins Shiv Shakti with the same role.
insert into public.company_members (company_id, email, name, mobile, role, can_sign_in, invited_at)
select 'c0000000-0000-4000-8000-000000000001', lower(s.email), s.name, s.mobile, s.role, s.can_sign_in, s.invited_at
from public.staff s
on conflict (company_id, email) do nothing;

-- ---------- who is asking, and for which company ----------
create schema if not exists private;

create or replace function private.my_email() returns text
language sql stable set search_path = ''
as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.platform_admins where email = private.my_email()) $$;

-- The x-company-id request header, or null when missing or not a uuid.
create or replace function private.header_company() returns uuid
language plpgsql stable set search_path = ''
as $$
declare v text := nullif(current_setting('request.headers', true), '')::json ->> 'x-company-id';
begin
  return v::uuid;
exception when others then return null;
end $$;

-- The company this request works in: the header's, if the person may open it; else their only company.
create or replace function private.my_company() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare h uuid := private.header_company(); c uuid; n int;
begin
  if h is not null then
    if exists (select 1 from public.company_members m join public.companies co on co.id = m.company_id
               where m.company_id = h and m.email = private.my_email() and m.can_sign_in and co.status = 'active')
       or (private.is_platform_admin() and exists (select 1 from public.companies where id = h)) then
      return h;
    end if;
    return null;
  end if;
  select min(m.company_id::text)::uuid, count(*) into c, n
  from public.company_members m join public.companies co on co.id = m.company_id
  where m.email = private.my_email() and m.can_sign_in and co.status = 'active';
  return case when n = 1 then c end;
end $$;

-- Role in the current company; 'support' for a platform admin who is not a member.
create or replace function private.staff_role() returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select m.role from public.company_members m
     where m.company_id = private.my_company() and m.email = private.my_email() and m.can_sign_in),
    case when private.my_company() is not null and private.is_platform_admin() then 'support' end);
$$;

create or replace function private.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$ select private.staff_role() is not null $$;

create or replace function private.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.staff_role() = 'owner', false) $$;

create or replace function private.is_support() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.staff_role() = 'support', false) $$;

-- May the person use files under this company folder? Old files at the bucket root belong to Shiv Shakti.
create or replace function private.can_use_path(p text) returns boolean
language sql stable security definer set search_path = ''
as $$
  -- same rule as tables: a signed-in member of an active company
  select exists (
    select 1 from public.company_members m join public.companies co on co.id = m.company_id
    where m.company_id::text = case when (storage.foldername(p))[1] ~ '^[0-9a-f-]{36}$' then (storage.foldername(p))[1]
                                    else 'c0000000-0000-4000-8000-000000000001' end
      and m.email = private.my_email() and m.can_sign_in and co.status = 'active');
$$;

revoke all on function private.my_email(), private.is_platform_admin(), private.header_company(), private.my_company(),
  private.staff_role(), private.is_staff(), private.is_owner(), private.is_support(), private.can_use_path(text) from public, anon;
grant execute on function private.my_email(), private.is_platform_admin(), private.header_company(), private.my_company(),
  private.staff_role(), private.is_staff(), private.is_owner(), private.is_support(), private.can_use_path(text) to authenticated;

-- ---------- every business table: company_id, company-scoped policies, per-company keys ----------
do $$
declare
  t record; p record; k record;
  skip text[] := array['companies', 'company_members', 'platform_admins', 'staff'];
  scope text := '(company_id = (select private.my_company()))';
  cols text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> all (skip) loop
    -- constant default: fills existing rows without firing row triggers
    execute format('alter table public.%I add column if not exists company_id uuid not null default %L references public.companies(id) on delete cascade',
                   t.tablename, 'c0000000-0000-4000-8000-000000000001');
    execute format('alter table public.%I alter column company_id set default private.my_company()', t.tablename);
    execute format('create index if not exists %I on public.%I (company_id)', t.tablename || '_company_idx', t.tablename);

    -- each policy keeps its own rule and adds the company check
    for p in select * from pg_policies where schemaname = 'public' and tablename = t.tablename
             and policyname not like 'no_support_%'
             and coalesce(qual, '') || coalesce(with_check, '') not like '%my_company%' loop
      execute format('drop policy %I on public.%I', p.policyname, t.tablename);
      execute format('create policy %I on public.%I as %s for %s to %s %s %s', p.policyname, t.tablename, p.permissive, p.cmd,
        array_to_string(p.roles, ', '),
        case when p.cmd = 'INSERT' then '' else format('using (%s and (%s))', scope, coalesce(p.qual, 'true')) end,
        case when p.cmd in ('SELECT', 'DELETE') then '' else format('with check (%s and (%s))', scope, coalesce(p.with_check, p.qual, 'true')) end);
    end loop;

    -- support view reads but never writes
    execute format('drop policy if exists no_support_insert on public.%I', t.tablename);
    execute format('drop policy if exists no_support_update on public.%I', t.tablename);
    execute format('drop policy if exists no_support_delete on public.%I', t.tablename);
    execute format('create policy no_support_insert on public.%I as restrictive for insert to authenticated with check (not private.is_support())', t.tablename);
    execute format('create policy no_support_update on public.%I as restrictive for update to authenticated using (not private.is_support())', t.tablename);
    execute format('create policy no_support_delete on public.%I as restrictive for delete to authenticated using (not private.is_support())', t.tablename);

    -- unique and primary keys (other than a plain id) become unique per company
    for k in select c.conname, c.contype, array_agg(a.attname order by x.ord) as names
             from pg_constraint c
             cross join lateral unnest(c.conkey) with ordinality x(attnum, ord)
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = x.attnum
             where c.conrelid = format('public.%I', t.tablename)::regclass and c.contype in ('p', 'u')
             group by c.conname, c.contype loop
      continue when 'company_id' = any(k.names) or (k.contype = 'p' and k.names = array['id']::name[]);
      select string_agg(quote_ident(n), ', ') into cols from unnest(k.names) n;
      execute format('alter table public.%I drop constraint %I', t.tablename, k.conname);
      execute format('alter table public.%I add constraint %I %s (company_id, %s)', t.tablename, k.conname,
                     case k.contype when 'p' then 'primary key' else 'unique' end, cols);
    end loop;
  end loop;
end $$;

-- Live never had these two keys: quote numbers and event type names become unique per company.
do $$
declare k record;
begin
  for k in select * from (values ('quotations', 'quotations_company_number_key', 'quotation_number'), ('event_types', 'event_types_company_name_key', 'name')) v(tbl, con, col) loop
    continue when exists (select 1 from pg_constraint where conrelid = format('public.%I', k.tbl)::regclass and contype = 'u'
                          and pg_get_constraintdef(oid) = format('UNIQUE (company_id, %s)', k.col));
    execute format('alter table public.%I add constraint %I unique (company_id, %I)', k.tbl, k.con, k.col);
  end loop;
end $$;

-- ---------- company and team tables ----------
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.platform_admins enable row level security;
grant select, update on public.companies to authenticated;
grant select, insert, update, delete on public.company_members to authenticated;
revoke all on public.platform_admins from anon, authenticated;

drop policy if exists company_read on public.companies;
drop policy if exists company_owner_update on public.companies;
create policy company_read on public.companies for select to authenticated using (id = (select private.my_company()));
create policy company_owner_update on public.companies for update to authenticated
  using (id = (select private.my_company()) and private.is_owner()) with check (id = (select private.my_company()) and private.is_owner());

drop policy if exists team_read on public.company_members;
drop policy if exists team_owner_write on public.company_members;
create policy team_read on public.company_members for select to authenticated
  using (company_id = (select private.my_company()) and private.is_staff());
create policy team_owner_write on public.company_members for all to authenticated
  using (company_id = (select private.my_company()) and private.is_owner())
  with check (company_id = (select private.my_company()) and private.is_owner());
alter table public.company_members alter column company_id set default private.my_company();

-- Never leave a company without an owner who can sign in.
create or replace function private.keep_an_owner() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.company_members group by company_id
             having not bool_or(role = 'owner' and can_sign_in)) then
    raise exception 'Keep at least one owner who can sign in';
  end if;
  return null;
end $$;
drop trigger if exists members_keep_owner on public.company_members;
create trigger members_keep_owner after update or delete on public.company_members
  for each statement execute function private.keep_an_owner();

-- ---------- functions that write rows: keep them inside the row's company ----------
create or replace function private.keep_deleted() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare r jsonb := to_jsonb(old);
begin
  insert into public.deleted_items (company_id, kind, row_id, label, data, deleted_by)
  values ((r ->> 'company_id')::uuid, tg_table_name, (r ->> 'id')::uuid,
          coalesce(r ->> 'name', r ->> 'quotation_number', r ->> 'customer_name', r ->> 'event_type', ''),
          r, auth.jwt() ->> 'email');
  return old;
end $$;

-- Invoice and quote numbers count per company: each company starts at INV-0001.
create or replace function private.assign_doc_number() returns trigger
language plpgsql set search_path = ''
as $$
declare
  col text := tg_argv[0];
  prefix text := tg_argv[1];
  cur text;
  n int;
begin
  execute format('select ($1).%I', col) into cur using new;
  if coalesce(cur, '') <> '' then return new; end if;
  perform pg_advisory_xact_lock(hashtext('doc_number:' || tg_table_name || ':' || new.company_id::text));
  execute format(
    'select coalesce(max(nullif(regexp_replace(%I, ''\D'', '''', ''g''), '''')::int), 0) + 1 from public.%I where company_id = $1',
    col, tg_table_name) into n using new.company_id;
  new := jsonb_populate_record(new, jsonb_build_object(col, prefix || lpad(n::text, 4, '0')));
  return new;
end $$;

-- ---------- for the app ----------
-- Companies this person can open: their own, and every company for a platform admin.
create or replace function public.my_companies()
returns table (id uuid, name text, place text, modules text, status text, role text)
language sql stable security definer set search_path = ''
as $$
  select co.id, co.name, co.place, co.modules, co.status,
         coalesce(m.role, case when private.is_platform_admin() then 'support' end)
  from public.companies co
  left join public.company_members m on m.company_id = co.id and m.email = private.my_email() and m.can_sign_in
  where m.email is not null or private.is_platform_admin()
  order by co.name;
$$;

create or replace function public.is_platform_admin() returns boolean
language sql stable security invoker set search_path = ''
as $$ select private.is_platform_admin() $$;

-- Platform admin: a new company and its first owner.
create or replace function public.create_company(p_name text, p_place text, p_modules text, p_owner_email text, p_owner_name text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare cid uuid;
begin
  if not private.is_platform_admin() then raise exception 'Only the platform admin can add a company'; end if;
  insert into public.companies (name, place, modules) values (trim(p_name), coalesce(trim(p_place), ''), p_modules) returning id into cid;
  insert into public.company_members (company_id, email, name, role, invited_at)
  values (cid, lower(trim(p_owner_email)), p_owner_name, 'owner', now());
  return cid;
end $$;

-- Platform admin: pause or reopen a company.
create or replace function public.set_company_status(p_company uuid, p_status text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_platform_admin() then raise exception 'Only the platform admin can change this'; end if;
  update public.companies set status = p_status where id = p_company;
end $$;

revoke all on function public.my_companies(), public.is_platform_admin(), public.create_company(text, text, text, text, text),
  public.set_company_status(uuid, text) from public, anon;
grant execute on function public.my_companies(), public.is_platform_admin(), public.create_company(text, text, text, text, text),
  public.set_company_status(uuid, text) to authenticated;

-- ---------- files: one folder per company ----------
drop policy if exists "Staff manage documents" on storage.objects;
create policy "Staff manage documents" on storage.objects for all to authenticated
  using (bucket_id = 'documents' and private.can_use_path(name))
  with check (bucket_id = 'documents' and private.can_use_path(name));

-- The old staff list is no longer read for access; kept until the next release for the old app's Team page,
-- and only Shiv Shakti's own team may see it.
drop policy if exists staff_read on public.staff;
drop policy if exists owner_insert on public.staff;
drop policy if exists owner_update on public.staff;
drop policy if exists owner_delete on public.staff;
create policy staff_read on public.staff for select to authenticated
  using ((select private.my_company()) = 'c0000000-0000-4000-8000-000000000001' and private.is_staff());
create policy owner_insert on public.staff for insert to authenticated
  with check ((select private.my_company()) = 'c0000000-0000-4000-8000-000000000001' and private.is_owner());
create policy owner_update on public.staff for update to authenticated
  using ((select private.my_company()) = 'c0000000-0000-4000-8000-000000000001' and private.is_owner())
  with check ((select private.my_company()) = 'c0000000-0000-4000-8000-000000000001' and private.is_owner());
create policy owner_delete on public.staff for delete to authenticated
  using ((select private.my_company()) = 'c0000000-0000-4000-8000-000000000001' and private.is_owner());
comment on table public.staff is 'Replaced by company_members (20261209). Drop after the new app is live.';

commit;

notify pgrst, 'reload schema';
