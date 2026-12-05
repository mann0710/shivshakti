-- Gujarati names and wording: one row per English text (a dish, category, sweet, package, document line or app word).
-- Additive and safe to run more than once; until it is run the app uses its built-in Gujarati and English names.
create table if not exists public.translations (
  en text primary key check (length(en) between 1 and 2000),
  gu text not null default '' check (length(gu) <= 4000),
  auto boolean not null default false,              -- filled by machine translation, not checked by a person yet
  updated_at timestamptz not null default now()
);

-- Staff only, like every other table (20261031_security_rls.sql).
alter table public.translations enable row level security;
drop policy if exists staff_all on public.translations;
create policy staff_all on public.translations for all to authenticated
  using (private.is_staff()) with check (private.is_staff());

notify pgrst, 'reload schema';
