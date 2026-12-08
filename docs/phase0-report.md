# Phase 0 — groundwork report (8 Dec 2026)

Read-only. Nothing on the live database was changed.

## What was built

- **Local copy:** a Supabase Postgres in Docker (`shiv-p0`, port 54331) built from `supabase/schema.sql` + every migration, with `supabase/tests/local-stubs.sql` for the bits the bare image lacks (`auth.jwt`, storage tables). All 19 migrations apply cleanly.
- **`supabase/tests/catalog.sql`:** one line per table, column, key, index, policy, function, trigger, grant and bucket; no table rows. `catalog-hash.sql` gives per-kind counts and hashes so live and local compare in a few rows.
- **`supabase/tests/isolation.sql`:** the two-company test. Tables are read from the catalog, so a new table can't be missed.

## Live vs the migrations

| Part | Result |
|---|---|
| Tables (24), row security, policies (29), grants, triggers | **Same** |
| Functions | `private.assign_doc_number` differs from the migration (live was edited by hand) |
| Unique keys | Live has **no** unique key on `quotations.quotation_number` or `event_types.name` (only `invoice_number`) |
| Foreign keys | Live: bookings → customers `on delete cascade` (migrations: restrict), invoices → bookings `cascade`; no foreign key on `occasion_id` in the sweets tables |
| Checks | Live has extra checks: `seasonal_items.weight_unit`, discount type and payment mode on sweets orders and pre-bookings |
| Columns | Definitions differ in 16 of 24 tables (types or defaults) |
| Storage | One bucket (`documents`) |

**Consequence for Phase 1:** write the company migration against live, not `schema.sql`. First step of Phase 1: rebuild `schema.sql` from live, then re-run the catalog compare until it matches.

Worth fixing on the way (Phase 1): duplicate quotation numbers are possible on live today; deleting a customer deletes their bookings (cascade).

## Isolation baseline (today, expected to fail)

| Check | Result |
|---|---|
| Row security on | 24 PASS |
| `company_id` not null | 24 FAIL |
| Policy checks company | 28 FAIL |
| Unique per company | 3 FAIL (event types, invoice and quotation numbers) |
| Owner-rights functions | 5 REVIEW (`is_owner`, `is_staff`, `keep_an_owner`, `keep_deleted`, `staff_role`) |
| Storage policy checks company | 1 FAIL |
| B sees none of A's rows | SKIP (no companies yet) |

Phase 1 is done only when every row is PASS, on a copy with two companies and real rows.

## Deferred to Phase 1

- Loading a data copy into the local database (backups stay private, local only).
- The PDF and translate services' membership check, storage folder test.
