-- Two-company isolation check. Run as an admin on a COPY: it adds a test company and rows, then rolls everything back.
-- Tables come from the catalog, so a new table can't be missed. Every row must say PASS (REVIEW: read the function).
begin;
create temp table iso_result (check_name text, target text, result text, detail text) on commit drop;

do $$
declare
  t record; p record; n bigint; ok boolean;
  a constant uuid := 'c0000000-0000-4000-8000-000000000001';  -- Shiv Shakti, holds the copied rows
  b uuid; cust uuid; bk uuid; inv text; w uuid; sec uuid; itm uuid; sh uuid; sup uuid; tb text; who text; want bigint;
  shared constant text[] := array['companies', 'company_members', 'platform_admins', 'staff'];

begin
  for t in select c.relname, c.relrowsecurity from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1 loop
    insert into iso_result values ('row security on', t.relname, case when t.relrowsecurity then 'PASS' else 'FAIL' end, null);
    continue when t.relname = any(shared);
    perform 1 from information_schema.columns where table_schema = 'public' and table_name = t.relname
      and column_name = 'company_id' and is_nullable = 'NO';
    insert into iso_result values ('company_id not null', t.relname, case when found then 'PASS' else 'FAIL' end, null);
    for p in select policyname, permissive, coalesce(qual, '') || ' ' || coalesce(with_check, '') as body from pg_policies
             where schemaname = 'public' and tablename = t.relname and permissive = 'PERMISSIVE' loop
      insert into iso_result values ('policy checks company', t.relname || '.' || p.policyname,
        case when p.body ilike '%my_company%' then 'PASS' else 'FAIL' end, left(p.body, 120));
    end loop;
  end loop;

  -- Numbers, names and natural keys are unique per company, not across the database.
  for p in select conrelid::regclass::text as tbl, pg_get_constraintdef(oid) as def from pg_constraint
           where connamespace = 'public'::regnamespace and contype in ('u', 'p')
             and conrelid::regclass::text <> all (shared) and pg_get_constraintdef(oid) <> 'PRIMARY KEY (id)' loop
    insert into iso_result values ('unique per company', p.tbl, case when p.def ilike '%company_id%' then 'PASS' else 'FAIL' end, p.def);
  end loop;

  -- Owner-rights functions skip row security: each must scope by company (or only read the person's own role).
  for p in select n.nspname || '.' || f.proname as fn, f.prosrc from pg_proc f join pg_namespace n on n.oid = f.pronamespace
           where n.nspname in ('public', 'private') and f.prosecdef loop
    insert into iso_result values ('owner-rights fn checks company', p.fn,
      case when p.prosrc ~* 'company|staff_role|my_email|platform_admins' then 'PASS' else 'REVIEW' end, null);
  end loop;

  for p in select policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '') as body from pg_policies where schemaname = 'storage' loop
    insert into iso_result values ('storage policy checks company', p.policyname, case when p.body ~* 'company|can_use_path' then 'PASS' else 'FAIL' end, left(p.body, 120));
  end loop;

  -- ---------- data: company B next to the copied Shiv Shakti rows ----------
  insert into public.companies (name, place, modules) values ('Test Caterers', 'Vadodara', 'catering') returning id into b;
  insert into public.company_members (company_id, email, role) values
    (b, 'b-owner@test.local', 'owner'), (b, 'both@test.local', 'kitchen'), (a, 'both@test.local', 'owner');
  insert into public.platform_admins values ('admin@test.local');
  insert into public.customers (company_id, name) values (b, 'B customer') returning id into cust;
  insert into public.bookings (company_id, customer_id, event_type, event_date) values (b, cust, 'Wedding', current_date) returning id into bk;

  -- 0. Today's staff, with today's app (no header, one company), still see and add Shiv Shakti rows.
  perform set_config('request.jwt.claims', json_build_object('email',
    (select email from public.company_members where company_id = a and email not like '%@test.local' limit 1), 'role', 'authenticated')::text, true);
  perform set_config('request.headers', '{}', true);
  execute 'set local role authenticated';
  select count(*) into n from public.customers;
  insert into public.customers (name) values ('added by old app') returning company_id into b;
  execute 'reset role';
  insert into iso_result values ('old app still works: reads', 'customers', case when n > 0 then 'PASS' else 'FAIL' end, n || ' rows');
  insert into iso_result values ('old app still works: new row is Shiv Shakti''s', 'customers', case when b = a then 'PASS' else 'FAIL' end, null);
  select company_id into b from public.company_members where email = 'b-owner@test.local';

  -- 1. B's owner sees none of A's rows, anywhere.
  perform set_config('request.jwt.claims', '{"email":"b-owner@test.local","role":"authenticated"}', true);
  perform set_config('request.headers', '{}', true);
  for t in select table_name from information_schema.columns where table_schema = 'public' and column_name = 'company_id'
           and table_name <> all (shared) loop
    execute 'set local role authenticated';
    execute format('select count(*) from public.%I where company_id = $1', t.table_name) into n using a;
    execute 'reset role';
    insert into iso_result values ('B sees none of A', t.table_name, case when n = 0 then 'PASS' else 'FAIL' end, n || ' rows visible');
  end loop;

  execute 'set local role authenticated';
  select count(*) into n from public.staff;
  execute 'reset role';
  insert into iso_result values ('B cannot read the old staff list', 'staff', case when n = 0 then 'PASS' else 'FAIL' end, n || ' rows');

  -- 2. B cannot write a row into A, nor change A's rows.
  execute 'set local role authenticated';
  begin
    insert into public.customers (company_id, name) values (a, 'sneaked in');
    ok := false;
  exception when others then ok := true;
  end;
  update public.customers set name = name where company_id = a;
  get diagnostics n = row_count;
  execute 'reset role';
  insert into iso_result values ('B cannot insert into A', 'customers', case when ok then 'PASS' else 'FAIL' end, null);
  insert into iso_result values ('B cannot update A', 'customers', case when n = 0 then 'PASS' else 'FAIL' end, n || ' rows changed');

  -- 3. A new row lands in B, and invoice numbers start again at 0001.
  execute 'set local role authenticated';
  insert into public.invoices (booking_id, invoice_number) values (bk, '') returning invoice_number into inv;
  execute 'reset role';
  insert into iso_result values ('numbers per company', 'invoices', case when inv = 'INV-0001' then 'PASS' else 'FAIL' end, inv);

  -- 4. One person in two companies: the header picks one; no header picks none.
  perform set_config('request.jwt.claims', '{"email":"both@test.local","role":"authenticated"}', true);
  perform set_config('request.headers', json_build_object('x-company-id', b)::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.customers where company_id = a;
  execute 'reset role';
  insert into iso_result values ('two companies: header B hides A', 'customers', case when n = 0 then 'PASS' else 'FAIL' end, n || ' rows');
  perform set_config('request.headers', json_build_object('x-company-id', a)::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.customers where company_id = b;
  execute 'reset role';
  insert into iso_result values ('two companies: header A hides B', 'customers', case when n = 0 then 'PASS' else 'FAIL' end, n || ' rows');
  perform set_config('request.headers', '{}', true);
  execute 'set local role authenticated';
  select count(*) into n from public.customers;
  execute 'reset role';
  insert into iso_result values ('two companies: no header sees nothing', 'customers', case when n = 0 then 'PASS' else 'FAIL' end, n || ' rows');

  -- 5. A header for a company the person is not in gets nothing.
  perform set_config('request.jwt.claims', '{"email":"b-owner@test.local","role":"authenticated"}', true);
  perform set_config('request.headers', json_build_object('x-company-id', a)::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.customers;
  execute 'reset role';
  insert into iso_result values ('foreign header sees nothing', 'customers', case when n = 0 then 'PASS' else 'FAIL' end, n || ' rows');

  -- 5b. Files follow the same rule as tables: own active company only, nothing once it is paused.
  ok := private.can_use_path(b || '/x.pdf') and not private.can_use_path(a || '/x.pdf') and not private.can_use_path('x.pdf');
  update public.companies set status = 'paused' where id = b;
  ok := ok and not private.can_use_path(b || '/x.pdf');
  update public.companies set status = 'active' where id = b;
  insert into iso_result values ('files follow company', 'storage', case when ok then 'PASS' else 'FAIL' end, null);

  -- 6. Platform support view reads but cannot write.
  perform set_config('request.jwt.claims', '{"email":"admin@test.local","role":"authenticated"}', true);
  perform set_config('request.headers', json_build_object('x-company-id', b)::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.customers;
  begin
    insert into public.customers (name) values ('support wrote this');
    ok := false;
  exception when others then ok := true;
  end;
  execute 'reset role';
  insert into iso_result values ('support reads', 'customers', case when n = 1 then 'PASS' else 'FAIL' end, n || ' rows');
  insert into iso_result values ('support cannot write', 'customers', case when ok then 'PASS' else 'FAIL' end, null);

  -- 7. Kitchen side (after 20261210_kitchen.sql): wages and supplier bills owner/manager only; counter sees no kitchen table.
  if to_regclass('public.workers') is not null then
    insert into public.company_members (company_id, email, role) values (b, 'counter@test.local', 'counter');
    insert into public.workers (company_id, name) values (b, 'Ramesh') returning id into w;
    insert into public.worker_shifts (company_id, worker_id, booking_id, work_date) values (b, w, bk, current_date);
    insert into public.suppliers (company_id, name) values (b, 'Jalaram') returning id into sup;
    insert into public.supplier_entries (company_id, supplier_id, kind, amount) values (b, sup, 'bill', 500);
    insert into public.kitchen_sections (company_id, name_en) values (b, 'Spices') returning id into sec;
    insert into public.kitchen_items (company_id, section_id, name_en, unit) values (b, sec, 'Turmeric', 'kg') returning id into itm;
    insert into public.req_sheets (company_id, booking_id) values (b, bk) returning id into sh;
    insert into public.req_lines (company_id, sheet_id, item_id, qty) values (b, sh, itm, 2);
    for who, tb, want in select * from (values
        ('b-owner@test.local', 'workers', 1), ('b-owner@test.local', 'supplier_entries', 1),
        ('both@test.local', 'workers', 0), ('both@test.local', 'worker_shifts', 0), ('both@test.local', 'supplier_entries', 0), ('both@test.local', 'req_lines', 1),
        ('counter@test.local', 'req_lines', 0), ('counter@test.local', 'kitchen_items', 0)) v(e, t, n) loop
      perform set_config('request.jwt.claims', json_build_object('email', who, 'role', 'authenticated')::text, true);
      perform set_config('request.headers', json_build_object('x-company-id', b)::text, true);
      execute 'set local role authenticated';
      execute format('select count(*) from public.%I', tb) into n;
      execute 'reset role';
      insert into iso_result values ('kitchen roles: ' || split_part(who, '@', 1) || ' reads', tb, case when n = want then 'PASS' else 'FAIL' end, n || ' rows, want ' || want);
    end loop;
  end if;

  -- 8. Prices (after 20261211_kitchen_prices.sql): a kitchen login changes no money but still edits the rest; the owner can.
  -- Refused means a permission error or no row touched; any other error fails the check.
  if to_regprocedure('private.guard_price()') is not null then
    update public.kitchen_items set price = 100 where id = itm;
    declare q text; allowed boolean; got text; cnt int; itm2 uuid;
    begin
      insert into public.kitchen_items (company_id, section_id, name_en, unit, price) values (b, sec, 'Chilli', 'kg', 50) returning id into itm2;
      for who, q, allowed in select * from (values
          ('both@test.local', 'update public.kitchen_items set price = 1 where id = %1$L', false),
          ('both@test.local', 'update public.req_lines set price = 1 where item_id = %1$L', false),
          ('both@test.local', 'update public.req_lines set price = 100 where item_id = %1$L', true),
          ('both@test.local', 'update public.req_lines set item_id = %3$L where item_id = %1$L', false),
          ('both@test.local', 'update public.kitchen_items set name_en = ''Haldi'' where id = %1$L', true),
          ('both@test.local', 'update public.invoices set total_amount = 1 where booking_id = %2$L', false),
          ('both@test.local', 'insert into public.invoices (booking_id, invoice_number) values (%2$L, '''')', false),
          ('both@test.local', 'update public.bookings set estimated_cost = 5 where id = %2$L', false),
          ('both@test.local', 'update public.bookings set guest_count = 300 where id = %2$L', true),
          ('b-owner@test.local', 'update public.kitchen_items set price = 120 where id = %1$L', true),
          ('b-owner@test.local', 'update public.invoices set total_amount = 1 where booking_id = %2$L', true),
          ('b-owner@test.local', 'update public.req_sheets set status = ''final'' where id = %4$L', true),
          ('both@test.local', 'update public.req_lines set price = 120 where item_id = %1$L', false),
          ('both@test.local', 'update public.req_lines set qty = 3 where item_id = %1$L', true)) v(e, s, ok) loop
        perform set_config('request.jwt.claims', json_build_object('email', who, 'role', 'authenticated')::text, true);
        perform set_config('request.headers', json_build_object('x-company-id', b)::text, true);
        begin
          execute 'set local role authenticated';
          execute format(q, itm, bk, itm2, sh);
          get diagnostics cnt = row_count;
          got := case when cnt > 0 then 'done' else 'refused' end;
        exception when insufficient_privilege then got := 'refused';
                  when others then got := 'error: ' || sqlerrm;
        end;
        execute 'reset role';
        insert into iso_result values ('prices: ' || split_part(who, '@', 1) || case when allowed then ' may' else ' may not' end,
          left(regexp_replace(format(q, '…', '…', '…', '…'), 'public\.', ''), 70),
          case when got = case when allowed then 'done' else 'refused' end then 'PASS' else 'FAIL' end, got);
      end loop;
    end;
  end if;
end $$;

select result, check_name, target, detail from iso_result order by result = 'PASS', check_name, target;
rollback;
