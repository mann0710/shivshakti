-- Undoes 20261210_kitchen.sql: kitchen tables (and everything typed into them), payment log, booking follow-up columns.
-- Run it before 20261209_companies_rollback.sql. Take a backup first: sheets, workers, vessels and their history are deleted.
begin;

drop trigger if exists payments_log on public.payments;
drop function if exists private.log_payment();
drop policy if exists no_manager_payment_update on public.payments;
drop policy if exists no_manager_payment_delete on public.payments;

drop table if exists public.payment_log, public.equipment_moves, public.equipment, public.worker_shifts, public.workers,
  public.supplier_entries, public.req_lines, public.req_sheets, public.kitchen_items, public.suppliers, public.kitchen_sections;

-- Their recycle-bin entries could never be brought back.
delete from public.deleted_items where kind in ('kitchen_items', 'suppliers', 'workers', 'equipment', 'req_sheets');

alter table public.bookings drop column if exists lead_source, drop column if exists lost_reason, drop column if exists feedback_score,
  drop column if exists feedback_note, drop column if exists guests_confirmed_at;

commit;
