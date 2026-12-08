# Many companies, and the kitchen side — plan

Goal: one app sold to many catering and sweets companies. Each company sees only its own data, picks how it works, and gets the full kitchen and cost side (groceries, cost per plate, suppliers, labour, vessels).

Status: plan only. Nothing is built or changed in the database yet.

## 1. How companies are kept apart

- **One shared database**, a `company_id` on every row, and row-level rules so a person only reads and writes rows of a company they belong to. (Cheaper and simpler than a database per company; one migration updates everyone.)
- **Membership:** `company_members (company_id, user_id, role)` replaces the single `staff` list. Roles are Owner / Manager / Counter / Kitchen, per company. Kitchen sees sheet quantities, workers and vessels, but no prices, dues, wages or money. Only an Owner can edit or delete a payment. One login may belong to several companies (a company switcher in the sidebar).
- **`private.my_company()`** returns the company chosen in the session; every policy checks `company_id = private.my_company()` and membership.
- **Platform admin** (you): create companies, see their status, switch into one for support.

### Everything that is "one business" today and must become per company

| Today | Change |
|---|---|
| 24 tables: bookings, credit_accounts, credit_entries, customers, data_center, deleted_items, event_types, invoices, menu_categories, menu_items, menu_subcategories, menus, payments, quotations, seasonal_customers, seasonal_day_closes, seasonal_items, seasonal_occasions, seasonal_orders, seasonal_preorders, spends, staff, team_members, translations | `company_id` column, backfilled to Shiv Shakti, then `not null` |
| `quotation_number`, `invoice_number`, `event_types.name` unique across the database | unique per company |
| `private.assign_doc_number` (one counter) | one counter per company |
| `confirm_booking`, `is_staff`, `my_role`, `keep_deleted`, `keep_an_owner` | check the company too |
| blanket `staff_all` policy on every table | company policy |
| storage bucket `documents` (logo, FSSAI) | files under `<company_id>/…`, policy by folder |
| `api/pdf.js`, `api/translate.js` call `is_staff` | check membership of the company |
| one `data_center` row (names, GST, documents, UPI) | one row per company |
| "Shiv Shakti" written in 19 source files, UPI payee name, `manifest.json`, logo | read from the company's settings |
| Gujarati dictionary in code holds Shiv Shakti's own course names (27afe5e) | generic words stay in code; a company's own names go in its `translations` rows |
| customers matched by phone, recycle bin, backups, held bills | inside one company only |
| things saved on the device (`ss-lang`, text size, held bills) | keyed by company |

**Before any change:** compare these lists with the live database (information schema, policies, functions), since migrations may not match live. One missed table is a leak.

## 2. "How you work" — per company settings

Every answer below is a setting; screens that don't apply are hidden.

| Setting | Options |
|---|---|
| What you run | Catering · Sweets shop · both |
| Groceries | We buy · Customer supplies · Either (chosen per event) |
| Labour | Hired per event · Regular staff · Both |
| Vessels and counters | We own · We rent · Both |
| Languages on screens and documents | English + one more (see 6) |
| GST | already per business; becomes per company |

## 3. Order of work

**Status (8 Dec 2026):** phases 1–6 are built in the app and tested on a local copy of the database (isolation checks 175/175, all unit tests pass). Nothing has been run on the live database yet. Not built: the customer accept-and-pay link, the offline sweets counter, the Diwali made/sold/left comparison, Excel import of old sheets, and cost per plate inside the quote editor. Deleting an item, worker, piece of equipment or section that history points to is refused by the database (`on delete restrict`); the screens turn it off instead.

Each phase: draw every screen, popup and document on the master canvas → self review + independent UX review → your approval → build → tests → live check. No phase starts on the live database without your yes.

### Phase 0 — Groundwork
- Copy of the live database to work on; live schema compared with the migrations.
- A two-company test: company B can't read, change or count any of company A's rows, files or numbers.

### Phase 1 — Companies (on the app as it is)
- Migration in steps, all additive first: add `company_id` → create Shiv Shakti as company 1 and fill it in → per-company numbers and unique keys → swap the policies → `not null`.
- Membership, company switcher, invites per company, platform admin.
- Brand, settings, storage, PDF and translate service per company; "Shiv Shakti" removed from code.
- "How you work" settings and module on/off.

### Phase 2 — Event requirement sheet (the head chef's list)

Model: the printed Gujarati list the head chef fills before an event (sample: two A4 pages). One sheet per event covers everything to buy, bring or book:
groceries and masala, flours, pulses, dry fruit, oil, ghee, sugar, dairy, vegetables and fruit, farali items, Chinese items, fuel (gas, wood, coal), helpers and waiters, disposables, cleaning, tent and furniture, kitchen vessels, dinner sets and crockery.
Its header has advance amount, meal date, date goods are sent and time; page 2 has the menu (up to 16 dishes) with lunch and dinner guest counts, morning and afternoon snacks, and sweets.

So labour, vessels and the work sheet are **sections of one sheet**, not separate features.

1. **The company's item list:** its own sections, order and names (Gujarati + English), each item with a unit: kg, g, litre, ml, pieces, packet, dozen, tin, bottle, set, plate, person. Starter list from the sample form; each company edits its own. Excel import.
2. **Sheet per event:** header and menu filled from the booking (date, guests per meal, dishes); the chef types a quantity and unit beside any item on a grid (fast keyboard entry, phone friendly); prints as the familiar form in Gujarati, blank rows kept for hand-written additions; PDF and WhatsApp. One sheet for all events on the same day. Works on day one with no history.
3. **Suggested quantities ("learns over time"):**
   - Learns from the chef's **final typed numbers** on each sheet (nothing extra to enter). Optional after the event: "left over" or "ran short" per item, which corrects the next suggestion.
   - Suggestion = the company's most similar past events (same dishes, meal time, food style), scaled by guests; each number shows its reason ("3 past weddings with Paneer Angara: 1.8 kg per 100 guests"). The chef's number always wins.
   - Items not tied to a dish (oil, salt, gas, napkins, waiters, vessels) scale by guests, by meal or per event.
   - Rounded to how it is bought (15 L tin, 5 kg bag, packet).
   - Plain statistics on each company's own history: a new company sees no suggestions until it has a few sheets; nothing is shared between companies unless decided later.
   - Optional refinement: quantities per dish per 100 guests where the chef wants exact numbers.
4. **Prices → cost per plate:** today's price per item; sheet total; cost per plate in the quote editor with a below-cost warning; cost and margin on the event page.
5. **Who buys:** follows the Groceries setting: the company buys (lists per supplier, sent on WhatsApp, purchase bills, supplier dues as spends) or the customer supplies (the sheet goes to the customer; items can be split per event between "we bring" and "you buy").

### Phase 3 — Labour (the sheet's helpers and waiters section, in depth)
- Workers: role (cook, helper, waiter, driver), daily rate, regular or per event.
- Assign to events; warns when someone is on two venues at once.
- Wages paid → the event's cost and Money.

### Phase 4 — Vessels, tent and crockery (the sheet's vessel sections, in depth)
- Items owned (with count) or rented (from which supplier, at what rate).
- Out and back per event, clashes on busy days, missing or broken items.

### Phase 5 — Event-day work sheet
- The kitchen menu PDF plus the requirement sheet: timeline (prep, loading, leave, serve), counters, workers, vehicle.

### Phase 6 — Smaller gaps
- "Confirm final guest count by" reminder.
- Where an enquiry came from, and why it was lost; conversion by source.
- Link where the customer accepts the quote and picks dishes.
- After the event: feedback and Google review request on WhatsApp.
- Profit on the event page (today only in Money › Spends).
- Record of who changed or deleted a payment.
- Sweets: made vs sold vs left over; this season next to last season.
- Counter keeps billing with bad internet (offline mode).

## 4. Decisions for the owner (defaults in bold)

- Who creates a company: **you, from the platform admin** · self sign-up.
- One login in several companies: **yes**.
- Charging companies (plans, trial, payment): **later, after Phase 1**.
- Own web address per company: **no, one address; company chosen at sign-in**.

## 5. Safety

- Live database changes only after an explicit yes, each phase.
- Additive steps first, tested on the copy, the two-company test must pass before the policy swap.
- Backups (`backups/`) stay private.

## 6. Languages

The app keeps English and Gujarati. New companies may need Hindi, Marathi and others: Hindi can be added here; other languages are for each company to translate themselves (a translation tool or the Settings › Language screen helps).

## Design review (canvas page "Companies & kitchen")

An independent UX review raised 25 points. What changed on the boards:
- Head chef view of the sheet: quantities only, no money; phone rows are one line, with search ("kaju" finds કાજુ), a section picker, "Next suggested" and "Section done".
- After Final: a change in guests or menu shows what changed; typed numbers are never overwritten; sent purchase lists are marked "changed since sent".
- Multi-day events get a tab per day. The unit is the chef's choice. A number far from the usual asks "did you mean".
- Company name on every phone screen. "Open this company without asking" is off by default.
- Support view is read-only, time-limited and shown in the owner's history.
- Margin shows "at most" while prices are missing. Items with no supplier get their own list.
- Worker and vessel counts come from the sheet; their rules only fill its suggestion.
- One set of words: Requirement sheet, We buy / Customer buys, Pack size, Quantity depends on, Ran short, Add old sheets.

Not taken: cutting modules or settings (each company picks its own way of working). Build order is set on the Decisions board instead.
