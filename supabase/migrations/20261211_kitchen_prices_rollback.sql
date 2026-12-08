-- Undo 20261211_kitchen_prices.sql: kitchen logins can write money again (as before). Run in one transaction.
begin;

do $$
declare t text; r record;
begin
  foreach t in array array['quotations', 'invoices', 'payments', 'credit_accounts', 'credit_entries', 'menus', 'menu_items',
                           'seasonal_items', 'seasonal_orders', 'seasonal_preorders', 'seasonal_day_closes', 'spends'] loop
    execute format('drop policy if exists no_kitchen_insert on public.%I', t);
    execute format('drop policy if exists no_kitchen_update on public.%I', t);
    execute format('drop policy if exists no_kitchen_delete on public.%I', t);
  end loop;
  for r in select * from (values ('kitchen_items', 'price'), ('req_lines', 'price'), ('equipment', 'rent_rate'),
                                 ('bookings', 'estimated_cost'), ('bookings', 'advance_received')) v(tbl, col) loop
    execute format('drop trigger if exists %I on public.%I', 'guard_' || r.col, r.tbl);
  end loop;
end $$;

drop function if exists private.guard_price();

commit;
