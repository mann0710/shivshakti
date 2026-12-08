-- Kitchen side: the head chef's requirement sheet, items and suppliers, workers, vessels, and smaller gaps.
-- Needs 20261209_companies.sql first. Additive: no existing row changes. Safe to run more than once.

-- ---------- items the chef writes on the sheet, in the printed order ----------
create table if not exists public.kitchen_sections (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  name_gu text not null default '',
  name_en text not null default '',
  page int not null default 1 check (page in (1, 2)),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  phone text,
  sells text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.kitchen_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  section_id uuid not null references public.kitchen_sections(id) on delete restrict,
  name_gu text not null default '',
  name_en text not null default '',
  unit text not null default 'kg',
  pack_size numeric check (pack_size is null or pack_size > 0),   -- in the item's unit; suggestions round up to it
  pack_label text not null default '',
  price numeric check (price is null or price >= 0),              -- per unit
  supplier_id uuid references public.suppliers(id) on delete set null,
  grows_with text not null default 'guests' check (grows_with in ('guests', 'dishes', 'meal', 'event', 'fixed')),
  usually text not null default 'we' check (usually in ('we', 'customer')),
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists kitchen_items_section_idx on public.kitchen_items (section_id, sort);

-- ---------- one sheet per event (or an old sheet typed in to learn from) ----------
create table if not exists public.req_sheets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  title text not null default '',
  event_type text not null default '',
  event_date date,
  meals jsonb not null default '[]'::jsonb,        -- [{ "label": "Lunch", "guests": 450, "date": "2026-12-12" }]
  goods_at text not null default '',               -- when goods must reach the venue
  status text not null default 'draft' check (status in ('draft', 'final', 'done')),
  is_history boolean not null default false,        -- an old sheet added only to learn from
  guests_at_final int,                              -- guest total when marked final, to spot later changes
  final_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists req_sheets_booking_idx on public.req_sheets (booking_id);
create index if not exists req_sheets_date_idx on public.req_sheets (company_id, event_date);

create table if not exists public.req_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  sheet_id uuid not null references public.req_sheets(id) on delete cascade,
  item_id uuid not null references public.kitchen_items(id) on delete restrict,
  qty numeric check (qty is null or qty >= 0),
  unit text not null default '',
  price numeric check (price is null or price >= 0),  -- frozen from the item when the sheet is final
  who text not null default 'we' check (who in ('we', 'customer')),
  typed boolean not null default true,                -- false: filled from a suggestion
  outcome text check (outcome in ('used', 'left', 'short')),
  outcome_qty numeric check (outcome_qty is null or outcome_qty >= 0),
  updated_at timestamptz not null default now(),
  unique (company_id, sheet_id, item_id)
);
create index if not exists req_lines_sheet_idx on public.req_lines (sheet_id);

-- ---------- what we owe suppliers ----------
create table if not exists public.supplier_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  kind text not null check (kind in ('bill', 'payment')),
  amount numeric not null check (amount > 0),
  entry_date date not null default (now() at time zone 'Asia/Kolkata')::date,
  bill_no text not null default '',
  booking_id uuid references public.bookings(id) on delete set null,
  mode text not null default '' check (mode in ('', 'cash', 'upi', 'bank')),
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists supplier_entries_supplier_idx on public.supplier_entries (supplier_id, entry_date);

-- ---------- cooks, helpers and waiters ----------
create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  mobile text,
  role text not null default 'helper' check (role in ('head_cook', 'cook', 'helper', 'waiter', 'other')),
  kind text not null default 'event' check (kind in ('event', 'regular')),
  rate numeric not null default 0 check (rate >= 0),  -- per day (per event) or per month (regular)
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.worker_shifts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  worker_id uuid not null references public.workers(id) on delete restrict,
  booking_id uuid references public.bookings(id) on delete set null,
  work_date date not null,
  days numeric not null default 1 check (days > 0),
  rate numeric not null default 0 check (rate >= 0),
  paid_on date,
  paid_mode text not null default '' check (paid_mode in ('', 'cash', 'upi', 'bank')),
  created_at timestamptz not null default now(),
  unique (company_id, worker_id, booking_id, work_date)
);
create index if not exists worker_shifts_date_idx on public.worker_shifts (company_id, work_date);

-- ---------- vessels, tent and crockery ----------
create table if not exists public.equipment (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  category text not null default 'vessels' check (category in ('vessels', 'dinner', 'crockery', 'tent')),
  owned int not null default 0 check (owned >= 0),
  rent_from text not null default '',
  rent_rate numeric check (rent_rate is null or rent_rate >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.equipment_moves (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies(id) on delete cascade,
  equipment_id uuid not null references public.equipment(id) on delete restrict,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  needed int not null default 0 check (needed >= 0),
  sent int not null default 0 check (sent >= 0),
  returned int not null default 0 check (returned >= 0),
  rented int not null default 0 check (rented >= 0),
  notes text not null default '',
  unique (company_id, equipment_id, booking_id)
);

-- ---------- smaller gaps on bookings ----------
alter table public.bookings add column if not exists lead_source text not null default '';
alter table public.bookings add column if not exists lost_reason text not null default '';
alter table public.bookings add column if not exists feedback_score int check (feedback_score between 1 and 5);
alter table public.bookings add column if not exists feedback_note text not null default '';
alter table public.bookings add column if not exists guests_confirmed_at timestamptz;

-- Who changed or deleted a payment, kept per company.
create table if not exists public.payment_log (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  payment_id uuid,
  action text not null check (action in ('insert', 'update', 'delete')),
  before jsonb,
  after jsonb,
  changed_by text,
  changed_at timestamptz not null default now()
);
create index if not exists payment_log_payment_idx on public.payment_log (company_id, payment_id, changed_at desc);

create or replace function private.log_payment() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.payment_log (company_id, payment_id, action, before, after, changed_by)
  values ((r ->> 'company_id')::uuid, (r ->> 'id')::uuid, lower(tg_op),
          case when tg_op = 'INSERT' then null else to_jsonb(old) end,
          case when tg_op = 'DELETE' then null else to_jsonb(new) end,
          auth.jwt() ->> 'email');
  return coalesce(new, old);
end $$;
drop trigger if exists payments_log on public.payments;
create trigger payments_log after insert or update or delete on public.payments
  for each row execute function private.log_payment();

-- ---------- row security: each company sees its own; money and wages owner/manager only; counter logins see none ----------
do $$
declare
  t text;
  scope text := '(company_id = (select private.my_company()))';
  money text[] := array['supplier_entries', 'workers', 'worker_shifts'];
  kitchen text := 'private.staff_role() in (''owner'', ''manager'', ''kitchen'', ''support'')';
begin
  foreach t in array array['kitchen_sections', 'kitchen_items', 'suppliers', 'req_sheets', 'req_lines', 'supplier_entries',
                           'workers', 'worker_shifts', 'equipment', 'equipment_moves', 'payment_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('drop policy if exists no_support_insert on public.%I', t);
    execute format('drop policy if exists no_support_update on public.%I', t);
    execute format('drop policy if exists no_support_delete on public.%I', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (%s and %s) with check (%s and %s)', t,
      scope, case when t = any(money) then 'private.staff_role() in (''owner'', ''manager'', ''support'')' else kitchen end,
      scope, case when t = any(money) then 'private.staff_role() in (''owner'', ''manager'')' else kitchen end);
    execute format('create policy no_support_insert on public.%I as restrictive for insert to authenticated with check (not private.is_support())', t);
    execute format('create policy no_support_update on public.%I as restrictive for update to authenticated using (not private.is_support())', t);
    execute format('create policy no_support_delete on public.%I as restrictive for delete to authenticated using (not private.is_support())', t);
    execute format('create index if not exists %I on public.%I (company_id)', t || '_company_idx', t);
  end loop;
end $$;

-- The payment log is written only by its trigger.
drop policy if exists staff_all on public.payment_log;
create policy staff_all on public.payment_log for select to authenticated
  using (company_id = (select private.my_company()) and private.staff_role() in ('owner', 'manager', 'support'));
revoke insert, update, delete on public.payment_log from authenticated;

-- Managers add payments but never change or delete one (owners do; every change is in payment_log).
drop policy if exists no_manager_payment_update on public.payments;
drop policy if exists no_manager_payment_delete on public.payments;
create policy no_manager_payment_update on public.payments as restrictive for update to authenticated
  using (private.staff_role() is distinct from 'manager');
create policy no_manager_payment_delete on public.payments as restrictive for delete to authenticated
  using (private.staff_role() is distinct from 'manager');

-- Recycle bin for the lists people build by hand.
do $$
declare t text;
begin
  foreach t in array array['kitchen_items', 'suppliers', 'workers', 'equipment', 'req_sheets'] loop
    execute format('drop trigger if exists keep_deleted on public.%I', t);
    execute format('create trigger keep_deleted before delete on public.%I for each row execute function private.keep_deleted()', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
