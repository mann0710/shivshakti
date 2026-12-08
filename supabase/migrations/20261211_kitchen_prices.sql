-- Kitchen logins never change money. They cannot write the money tables, and on tables they do edit
-- the price columns keep what an owner or manager set. Admin sessions (SQL editor) are not end users and pass.
-- Undo: 20261211_kitchen_prices_rollback.sql
begin;

-- Money tables: kitchen logins may read but not add, change or delete rows.
do $$
declare t text;
begin
  foreach t in array array['quotations', 'invoices', 'payments', 'credit_accounts', 'credit_entries', 'menus', 'menu_items',
                           'seasonal_items', 'seasonal_orders', 'seasonal_preorders', 'seasonal_day_closes', 'spends'] loop
    execute format('drop policy if exists no_kitchen_insert on public.%I', t);
    execute format('drop policy if exists no_kitchen_update on public.%I', t);
    execute format('drop policy if exists no_kitchen_delete on public.%I', t);
    execute format('create policy no_kitchen_insert on public.%I as restrictive for insert to authenticated with check (private.staff_role() is distinct from ''kitchen'')', t);
    execute format('create policy no_kitchen_update on public.%I as restrictive for update to authenticated using (private.staff_role() is distinct from ''kitchen'')', t);
    execute format('create policy no_kitchen_delete on public.%I as restrictive for delete to authenticated using (private.staff_role() is distinct from ''kitchen'')', t);
  end loop;
end $$;

-- Price columns: only owners and managers set them. Others may leave them as they are, or start them empty.
create or replace function private.guard_price() returns trigger
language plpgsql set search_path = '' as $$
declare
  col text := tg_argv[0];
  n jsonb := to_jsonb(new);
  v numeric := (n ->> col)::numeric;
begin
  if current_user <> 'authenticated' or private.staff_role() in ('owner', 'manager') then return new; end if;
  -- unchanged is fine, unless a sheet line moves to another item with its old price
  if tg_op = 'UPDATE' and v is not distinct from (to_jsonb(old) ->> col)::numeric
     and n ->> 'item_id' is not distinct from to_jsonb(old) ->> 'item_id' then return new; end if;
  if tg_op = 'INSERT' and coalesce(v, 0) = 0 then return new; end if;
  -- a line on a sheet being filled (or an old one typed in) may take its item's own price; it is frozen at Mark final
  if tg_table_name = 'req_lines'
     and v = (select i.price from public.kitchen_items i where i.id = (n ->> 'item_id')::uuid)
     and (select s.status = 'draft' or s.is_history from public.req_sheets s where s.id = (n ->> 'sheet_id')::uuid) then return new; end if;
  raise exception 'Only the owner or a manager can change prices' using errcode = '42501';
end $$;

do $$
declare r record;
begin
  for r in select * from (values ('kitchen_items', 'price', 'price'), ('req_lines', 'price', 'price, item_id'), ('equipment', 'rent_rate', 'rent_rate'),
                                 ('bookings', 'estimated_cost', 'estimated_cost'), ('bookings', 'advance_received', 'advance_received')) v(tbl, col, watch) loop
    execute format('drop trigger if exists %I on public.%I', 'guard_' || r.col, r.tbl);
    execute format('create trigger %I before insert or update of %s on public.%I for each row execute function private.guard_price(%L)',
                   'guard_' || r.col, r.watch, r.tbl, r.col);
  end loop;
end $$;

commit;
