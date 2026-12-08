# Shiv Shakti — Catering & Sweets

Web app for Shiv Shakti's two businesses:

- **Catering:** customers, bookings, quotations (single and multi-day), invoices, payments, calendar and finance.
- **Sweets (Sessional):** a tap-to-bill POS, pre-bookings, and an item catalog priced per kg.

Built with React 18 + TypeScript (Create React App), TanStack Query and Supabase (Postgres + PostgREST). Printed documents are HTML templates; real PDF files come from a small PDF service (`api/pdf.js`, headless Chrome on Vercel).

## Quick start

```bash
npm ci
npm start
```

Create `.env.local` (not committed):

```
REACT_APP_SUPABASE_URL=https://<project>.supabase.co
REACT_APP_SUPABASE_ANON_KEY=<anon key>
```

### Security: staff login (do this first)

The Supabase Security Advisor reported 22 errors and 1 warning:
- row-level security was off on every table;
- the five existing policies allowed everything to everyone;
- the `documents` storage bucket let anyone list, upload or delete files.

Because the anon key is public (it ships inside the website), anyone could read or wipe all data. The app now requires a staff login, and the database only serves signed-in staff.

1. Supabase → **Authentication → Users → Add user → Create new user**: your email and a password, with **Auto Confirm User** ticked.
2. Optional but recommended: Authentication → Sign In / Providers → turn off **Allow new users to sign up**.
3. SQL Editor: open [`supabase/migrations/20261031_security_rls.sql`](supabase/migrations/20261031_security_rls.sql), replace `owner@example.com` with your login email (add a line per staff member), and run it.
   - Every table gets row-level security with a single rule: only signed-in emails listed in the `staff` table can read or write. The check (`private.is_staff()`) lives in a schema the API doesn't expose.
   - The open policies are removed.
   - The documents bucket stays viewable by direct link, but only staff can list, upload, replace or delete files.
4. Open the app and sign in. To add staff later use **Settings → Team & access → Invite** (after `20261110_team_bin_tiers.sql`, see below).

A signed-in email that isn't on the staff list sees an "Access not set up" screen. Sign out is at the bottom of the sidebar, and in the phone **More** menu.

Done on the live project on 30 Oct 2026, after a full data backup (`backups/`, gitignored). Security Advisor: 0 errors, 0 warnings. The pack-sizes update below was also applied.

### One-time database update (required for the new sweets features)

Open Supabase → **SQL Editor**, paste and run
[`supabase/migrations/20261030_sessional_pack_sizes.sql`](supabase/migrations/20261030_sessional_pack_sizes.sql).
It is safe to run more than once. It:

- adds `unit`, `rate`, `pack_sizes`, `pack_prices` and `category` to `seasonal_items`, and fills `unit` and `rate` from the old rows;
- adds `pack_sizes` (shop default sizes) to `data_center`;
- adds running bill numbers (`bill_no`) to `seasonal_orders`.

### Invoice and quote numbers

Run [`supabase/migrations/20261102_doc_numbers.sql`](supabase/migrations/20261102_doc_numbers.sql) **before** deploying this version: new invoices and quotations get their number from a database trigger (continuing from the highest existing one). Applied on the live project on 30 Oct 2026.

### Older advances

Run [`supabase/migrations/20261103_backfill_advances.sql`](supabase/migrations/20261103_backfill_advances.sql) once: invoices made before payment history existed kept the advance only as a total. This gives each a payment row so it shows in history. (The app also does this automatically the first time such an invoice is saved or paid, so the advance is never lost.) Applied on the live project on 30 Oct 2026.

### Pre-booking pickup / delivery and hand-over payments

Run [`supabase/migrations/20261104_preorder_fulfillment.sql`](supabase/migrations/20261104_preorder_fulfillment.sql) (adds `fulfillment`, `delivered_at`, `balance_paid`, `balance_mode` to `seasonal_preorders`; safe to re-run). Until it is run, the app skips these fields: pickup/delivery is guessed from the address, and the hand-over payment mode overwrites the advance mode as before. Applied on the live project on 31 Oct 2026.

### Document settings

Run [`supabase/migrations/20261105_doc_settings.sql`](supabase/migrations/20261105_doc_settings.sql) (adds `data_center.doc_settings`; safe to re-run). Until it is run, Data Center → Documents shows a notice and every document uses the defaults. Applied on the live project on 31 Oct 2026.

### Quotation options and price ranges

Run [`supabase/migrations/20261106_quote_options.sql`](supabase/migrations/20261106_quote_options.sql) (adds `option_group`, `option_label`, `option_name`, `per_plate_max`, `total_max` to `quotations`; safe to re-run). Until it is run, "+ Add option" stays hidden and price ranges are not stored (choice groups still work, inside the dishes). Applied on the live project on 31 Oct 2026, after copying `seasonal_preorders`, `data_center` and `quotations` into the `backup_20261031` schema (not exposed to the API, RLS on; drop it once you are happy).

### PDF service (Vercel)

`api/pdf.js` turns a document into a PDF with headless Chrome (`puppeteer-core` + `@sparticuz/chromium`). It needs no setup beyond the usual `REACT_APP_SUPABASE_URL` and `REACT_APP_SUPABASE_ANON_KEY` environment variables in Vercel (it also accepts `SUPABASE_URL` / `SUPABASE_ANON_KEY`).
- Only signed-in staff can use it (it calls `is_staff` with the user's token).
- The page may load nothing but embedded images and Google Fonts.
- Every page gets "Page X of Y" and the document reference in the footer.
- `GET /api/pdf` is a health check (Node version and whether the PDF libraries load). Live and checked on 31 Oct 2026: a staff request returns a PDF in about 4–5 s on a cold start.
- If the service cannot be reached (local `npm start`, offline), the app opens the print window instead; choose "Save as PDF".
- To try it locally: `CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"` and call `require('./api/pdf').render(html, footer)` from Node.

### Advance and payments on catering bookings

Run [`supabase/migrations/20261114_booking_payments.sql`](supabase/migrations/20261114_booking_payments.sql) (adds `payments.booking_id`, lets a payment exist before its invoice, keeps payments when an invoice is deleted, and turns any old one-number booking advance into a payment row; safe to re-run). Settings › Data lists it until it has run.

### Credit (pay later)

Run [`supabase/migrations/20261112_credit_accounts.sql`](supabase/migrations/20261112_credit_accounts.sql) (adds `credit_accounts`, `credit_entries` and `seasonal_orders.due_date`, staff-only like every table; safe to re-run). Until it is run, the Credit tab works from bills alone and hides limits, promises, call notes and old balances. Applied on the live project on 11 Nov 2026 (checked: both tables with row-level security and one staff policy each, plus the new column).

### Item prices and customer GSTIN

Run [`supabase/migrations/20261101_prices_gstin.sql`](supabase/migrations/20261101_prices_gstin.sql) (adds `menu_items.default_price` and `customers.gstin`; safe to re-run). Until it is run, the price and GSTIN fields stay hidden. Applied on the live project on 30 Oct 2026, after copying every table into the `backup_20261030` schema (not exposed to the API; drop it once you are happy).

Then open **Sessional Items** and click **Review & merge** to fold old one-row-per-pack items into single items (see below).

Until the SQL is run, the app keeps working in a compatible mode and shows a yellow banner. Standard 250 g / 500 g / 750 g / 1 kg packs work. Custom sizes, manual pack prices, categories, per-piece items and bill numbers need the update.

## Sweets: per-kg pricing and pack sizes

Each sweet is **one item** with a rate per kg, per litre or per piece. Pack prices are calculated automatically:

| Kaju Katli at ₹850/kg | 250 g | 500 g | 750 g | 1 kg |
|---|---|---|---|---|
| Price | ₹213 | ₹425 | ₹638 | ₹850 |

- **Shop pack sizes** (Sessional Items → ⚖ Pack sizes): the default buttons for every item, e.g. add 400 g or 2 kg. Litre and piece items have their own lists.
- **Per-item sizes:** untick "Use shop pack sizes" in the item form to give one item its own sizes.
- **Manual pack price:** type a price for any size (e.g. ₹240 for a 250 g gift box). It overrides the calculated price for that size only.
- **Duplicate guard:** adding an item whose name already exists for that occasion is blocked, with an "Edit it instead" button. Typing a weight in the name ("Kaju Katli 500g") shows a hint to remove it.
- **Merge duplicates:** old data stored one row per pack ("Kaju Katli 250 gm", "Kaju Katli 500 gm", …). The merge tool:
  - groups rows by name, unit and occasion and keeps one row per group;
  - keeps every old price exactly (as a manual pack price where it differs from the rate);
  - re-links old bills and pre-bookings to the kept item so reports add up;
  - deletes the extra rows.

  You see a preview first and can untick any group.
- **Bulk price change:** tick items (or use the current filter), then **₹ Change prices**: ± % or ± ₹, rounded to ₹1/5/10/20/50, with a preview. Manual pack prices move by the same rule.
- Search, occasion, category and active/inactive filters; bulk activate/deactivate.

## Sweets POS (Sessional billing)

The grid-and-bill layout follows NodeDR POS.

- **Item grid:** search (Enter adds the top match), category chips and an occasion filter. Items with no occasion always show. Best sellers are listed first.
- **Tiles:** one tap on a pack button (250 g ₹213) adds it. Tap the name or **Custom** to pick a quantity, sell a loose weight ("300", "1.25 kg") or sell by amount ("₹100 worth").
- **Bill panel:**
  - +/− steppers plus a typed quantity (tap the number, type 24), discount in ₹ or %;
  - payment by **Cash / UPI / Cash + UPI / Credit** (see *Credit (pay later)* below);
  - cash received shows the change to return;
  - a big **Charge ₹X** button.
- **Customers:** walk-in by default. Name and mobile are required only for unpaid bills and pre-bookings. Typing a name or number suggests saved customers. New customers with a valid mobile are saved automatically.
- **Counter bill / Pre-booking** toggle on the same screen. Pre-bookings take **Pickup from shop / Home delivery** (delivery needs the address), a date (defaults to tomorrow), an advance and the advance mode.
- After saving: **Print receipt** / **Receipt PDF** (bills: 80 mm thermal receipt; pre-bookings: **Print slip** / **Slip PDF**, a full A4 slip with customer, hand-over, items, advance, amount paid at hand-over, balance and signature lines), **Print invoice** / **Invoice PDF** (the A4 sweets invoice below), **WhatsApp** and **New bill**. Past bills and pre-bookings have the same buttons in POS › Bills (receipts and slips under ⋯ More); an open pre-booking keeps Print slip and Download PDF. A bill PDF is one page as wide as the 80 mm roll and as tall as the bill (`receiptDoc` in `lib/sessionalReceipts.ts`; the slip's `data-pdf-width` tells `api/pdf.js` to size the page), named like *Bill_214_Jayesh_Bhai_Modi.pdf*.
- On computers and tablets the POS fills the screen: the item grid and the bill run to the bottom and only their lists scroll.
- The bill in progress survives a page refresh. Phones get a sticky bar with the item count, total and "View bill".
- **Bills tab:**
  - today's sales split into cash, UPI and unpaid;
  - every sale of the year: counter bills **and** pre-bookings (before, pre-bookings only showed here while a handed-over one still owed money, so fully paid hand-overs never appeared). A pre-booking's date is its hand-over date, else its pickup date (`billRows` in `lib/billList.ts`);
  - **stage chips** with counts, colour-coded: All · Booked (orange) · Packed (purple) · **Given** (green, the default) · Cancelled (red). Counter bills count as Given (handed over at the counter). Counts follow the other filters (`stageCounts` in `lib/billList.ts`);
  - more filters: bill dates (All dates, Today, Yesterday, Last 7 days, This month or Pick dates…), occasion, counter bills / pre-bookings, paid / unpaid, payment mode (Cash, UPI, Cash + UPI) and search by name, mobile or bill #; **Reset filters** goes back to Given (`components/sessional/BillFilters.tsx`, `filterBills`);
  - the filters are remembered on this device (`shivshakti.billFilters`); a quick range like Today or Last 7 days is worked out again each day (`freshFilter`). Opening Bills for one customer shows all their sales without changing the remembered filters;
  - colour-coded totals for what is shown: sales, billed (navy), received (green) and due (red; cancelled ones add no money; `billTotals`);
  - each card has a stage-coloured left edge, chips for Counter bill / Pre-booking, stage, Paid · mode / Part paid / Unpaid and occasion, the received and due split, items and packs, and the billed / pickup / handed-over date (red **Overdue** when a pre-booking is past its pickup date and not given);
  - **Print invoice** and **Invoice PDF** on every sale, plus collect (Cash/UPI), Remind, WhatsApp, and ⋯ More (80 mm receipt or pre-booking slip, take back items, **Cancel…** and **Delete…** for bills and pre-bookings in any stage; see *Cancel and delete sweets sales* below).
- **Sweets invoice** (`lib/docs/sweetsInvoice.ts`): A4, with the sweets shop name, address, GSTIN and FSSAI from Settings, bill number and date, customer, occasion, items with pack size, qty, rate and amount, discount, GST already inside the prices (taxable value + CGST/SGST, only when GSTIN and *GST on sweets* are set; titled **Tax invoice**), total in words, every payment, balance due, **Bank details** and UPI ID from Settings, with a UPI QR (balance filled in when something is due, an open amount on paid invoices, none on cancelled ones; Settings › Documents › *Invoice: UPI QR*), a signature line and **Terms on sweets invoices** (Settings › Documents, one per line). Saved as *Invoice_214_Jayesh_Bhai_Modi.pdf*.
- **Pre-bookings tab:**
  - **Sheet view** (default), the paper register as a to-do list: one row per customer, one column per sweet with its ₹/kg, cells like "500 g × 2", a **Total quantity** row, and tick boxes for **Packed** and **Given**. Ticking Given asks for the balance received (Cash/UPI). **Print sheet** prints the paper register (see *Pre-booking register print* below);
  - **List view**: cards with Confirm, Mark packed, Hand over & collect, Print slip, WhatsApp, Edit, Cancel, Delete;
  - status flow: Pending → Confirmed → Packed → Handed over (or Cancelled);
  - Open / Due by tomorrow / Done / All filters, search, overdue highlighting;
  - a **kitchen prep list** (each sweet still to make per date: packs as size × count, e.g. *1 kg × 20 + 500 g × 1*, and the total; printable).
- **Reports tab:** pick a period (Today, Yesterday, Last 7 days, This month, Last month, This FY, This year or any from–to dates) and an occasion. Every report has headline numbers, tables with totals, an empty state, **Print / PDF** (A4, the print dialog saves as PDF) and **CSV / Excel**. Cancelled bills, cancelled pre-bookings and cancelled catering events are never in a report's rows or totals (the note says "N cancelled left out"); deleted ones are in the recycle bin, not the tables. One exception: money kept on a cancelled bill (not refunded) still counts in **Payments**, since it was received. A pre-booking belongs to its **hand-over day**; one not handed over yet goes by its due date (`bookingDay` in `lib/preorders.ts`), so Sales and Pre-bookings agree. The Bill register and the bookings list show both dates (`liveBills`, `preordersOf`, `ordersOf` in `lib/reports/input.ts`; `isCancelledBooking` in `lib/dues.ts`).
  - **Summary:** gross, discounts, net, number of sales, average bill, items a bill, quantity, take-backs, cash / UPI at the sale and what was left on credit, each **compared with the same number of days just before and the same dates last year** (`lib/reports/sales.ts`, `salesDetail.ts`);
  - **Bill register:** every bill and handed-over pre-booking, newest first: date, time, bill, customer, items, quantity, discount, total, paid, due, paid by, status;
  - **Item × day:** quantity of each sweet per day (per month for periods over two months), with totals and sales; busiest day, top and slowest item;
  - **Customers:** every customer (matched by mobile; walk-ins as one row): sales, quantity, amount, average bill, first and last visit, paid, due; how many came back;
  - **Time of day:** counter bills by IST hour and by weekday (average a day), busiest and quietest hour, average bill after 6 PM (`salesTime.ts`);
  - **Discounts & take-backs:** every discount (with %), take-back and credit let go;
  - **Sales:** counter bills + pre-bookings handed over, day by day (month by month for long periods), by occasion, unpaid bills;
  - **Items:** item-wise packs, quantity (kg / ltr / pcs) and revenue with share, plus sales by pack size;
  - **Categories:** the same by category (set in Sessional Items);
  - **Payments:** money received by mode (Cash / UPI / bank / cheque) from counter bills, pre-booking advances, hand-over balances and catering payments, day by day;
  - **Pre-bookings:** bookings in the period by status and date (pickup vs delivery), what is still to make, every booking with its due date, hand-over date, paid and balance;
  - **Dues:** everything still to collect as of today: unpaid bills (with age), pre-booking balances, catering invoice balances;
  - **Catering:** events in the period with value, invoiced, paid, balance, by event type and status;
  - **Top:** top 10 items, sweets customers and catering customers;
  - **Credit:** given on credit vs got back day by day, who owes split by the age of each bill (0–7, 8–30, 31–60, over 60 days), open and missed promises, and what was let go or written off.

The phone bottom bar now has a **POS** button.

## Credit (pay later)

Sweets given now and paid for later, kept as one **credit account per mobile number** across counter bills, pre-bookings handed over with money still due, and **old balances** from the paper register. Built on what Khatabook, OkCredit, Vyapar and Tally do. It is called *Credit* everywhere (never "udhar" or "khata"). Design: master canvas, row *Credit (pay later)*.

- **At the counter** (`components/credit/CreditCheck.tsx`, `lib/credit/checks.ts`): pick **Credit** as the way to pay (name and mobile needed). A box shows what they owe now, after this bill and their limit, and checks:
  - over the limit (shop default or their own), a bill older than *Stop credit when a bill is this old*, a "No credit" customer, a dispute, a missed or open promise, a pay-by date already passed;
  - **Warn** lets the counter carry on; **Block** (Settings › Credit) stops it, and only an owner login can allow it, typing why (kept in the account). A "No credit" customer or credit switched off always blocks;
  - **Paying some now?** (cash or UPI) puts only the rest on credit; **Use ₹X from their advance** when they paid extra before;
  - **Pay by**: 3 days, 1 week, 15 days, 1 month or a date (default from Settings), saved on the bill (`due_date`);
  - the 80 mm receipt gets a **CREDIT · PAY LATER** box (this bill, earlier balance, total, pay-by) and a customer signature line (Settings).
- **POS › Credit tab** (`components/credit/CreditTab.tsx`): tiles for to collect, follow up today, given and got back this month; filters Follow up today · Overdue · Promised · Disputed · All owing · Advance · Settled; search by name, mobile or bill #; sort; what is due split by the age of each bill. Each customer has **Remind** and **Receive**.
- **One customer's account** (`CreditPanel.tsx`): what they owe with a limit bar, what is still due oldest first (late ones in red), the statement with given / got / running balance, and follow-ups. Actions:
  - **Receive payment**: goes to the oldest bill first (shown before saving); more than owed is kept as **advance**; a date in the past and a UPI ref under *More options*; an owner can let go of the rest as a discount. Each receipt has **Undo** (toast and in the account), which takes its payments back off the bills;
  - **Remind on WhatsApp** in English or Hindi (per customer), with the UPI ID, and optionally the statement PDF; **Remind all due today** walks through everyone one WhatsApp at a time (Sent / Skipped / Next);
  - **Promised to pay…** (date and amount; a missed promise comes back to Follow up today), **Log a call** (No answer, Will pay, Call later, Says not owed → Disputed, Paid elsewhere);
  - **Statement PDF** (A4, `lib/docs/creditStatement.ts`) with a UPI QR for the amount due;
  - ⋯ **Credit settings** (owner: own limit / shop default / no limit, allow credit, disputed, reminder language, note), **Let go or write off** (discount or bad debt, with a reason; clears oldest bills first), **Pay from advance**, **New sweets bill**, **Open in Customers**.
- **Follow up today**: a missed promise, or a promise date that has come, or *Remind again every* N days after the last reminder or call, or the first pay-by date. Disputed accounts are left out.
- **+ Add old balance**: money owed from before the app; it is never counted as a sale, and money paid against it counts in Day close and Money.
- **Money rules** (`lib/payments.ts`): write-offs (`writeoff`) and advance used (`from_advance`) settle a bill but are never money in, so Day close, Money and the Payments report only count real cash and UPI. Advances kept and old balances paid back come in through `accountMoney` (`lib/credit/accounts.ts`).
- **Elsewhere**: Home › Needs you shows one *Follow up on credit* row (replacing one row per unpaid bill); a customer's Owes tile and ⋯ menu open their credit account; Settings › **Credit (pay later)**: credit at the counter on/off, default limit, warn or block, stop when a bill is this old, default pay-by, remind every, reminder language, signature line.
- Code: `lib/credit/` (types, items, accounts, allocate, ledger, checks, messages, view, dates; tests in `credit.test.ts`), `hooks/useCredit.ts`, `hooks/useMyRole.ts`, `components/credit/`. The Hindi reminder text came from a translation pass; edit it in `lib/credit/messages.ts`.

## Easier to use, especially on phones

- **Popups that always show:** forms open in dialogs, bottom sheets on phones. Before, they rendered below long lists and looked dead. This covers new/edit booking, customer and package. Deletes and other risky actions use an in-app confirmation instead of the browser's confirm box, which many phone home-screen setups block silently.
- **Back button works:** each screen and open record has its own address (see *Links to any screen or record* below), so the phone Back button returns to the previous screen instead of leaving the app.
- **One tap to the form:** dashboard quick actions (New booking, New quotation, Add customer, Create invoice) open the form directly. A booking's **Quote** action opens a new quotation with that booking already selected.
- **Share on WhatsApp:**
  - quotations and invoices can be shared as a PDF;
  - **straight to the saved number**, like POS pre-bookings: when the customer has a phone number, the PDF is saved and WhatsApp opens **that customer's chat** with the message ready — no need to save the number in your phone. WhatsApp links cannot carry a file, so tap 📎 → **Document** and pick the saved PDF. If the phone blocks the chat from opening, tap **PDF saved — open WhatsApp chat**;
  - with no number saved, a phone uses the share sheet (pick WhatsApp and the contact) and a computer downloads the PDF and opens WhatsApp.
- **Phone layouts:** booking, quotation, invoice and Sweets admin lists turn into cards on phones, so no actions are cut off. Stats show two per row. Menu Builder stacks its columns instead of squeezing three onto a phone screen.
- **Search:** bookings, quotations and invoices can be searched by name, phone or number.
- **Item prices:** set a **₹ price** on any Menu Builder item. Adding it to a quotation fills that price; items without one use the price you last quoted.
- **Quote first:** **New Quotation** starts with *New event*: pick or add the customer, type event, date, venue and guests, and saving creates the booking too. *Existing booking* is still there. Guests typed in the quote update the booking.
- **Statuses move by themselves:** sharing a draft quote marks it **Sent** and the booking **Follow-up**; marking it **Accepted** confirms the booking and offers **Create invoice**.
- **Per-plate pricing by default:** item price boxes are hidden unless **Price each item** is ticked (remembered per device; quotes that already have item prices show them).
- **Event page:** tap a customer name in Bookings (or an upcoming event on the Dashboard, or a booking in a customer's history) to see one page with a progress bar *Inquiry → Quoted → Confirmed → Invoiced → Paid*, the next step as a button, its quotations (edit, share, accept) and invoice (open, record payment). Under the quotations, **Menu · QTN-…** shows the booked menu course by course with **Customer's choice** (✓ Gujarati Sweet: Churma Na Ladoo; picks not made yet show in red as "not chosen yet (A or B)"), one block per meal for multi-day events, and a **Kitchen PDF** button (`lib/eventMenu.ts`). A dish whose name already says what it is served with ("Mix Bhajiya … with Chutney") no longer prints "with Chutney" twice on PDFs.
- **Packages + Menu Builder together:** pick package lines from Menu Builder, then use **Start from package** in a quotation to add its items with their prices and the package's per-plate rate (the booking's package is preselected).
- **Simpler billing:** one **Save changes** bar for guest counts, extra charges, discounts and transport (with Discard). Single-day invoices take the **final guest count**. Statuses read Unpaid / Part paid / Paid.
- **Safer money:** payment edits can't exceed the balance; deleting a payment on a completed booking sets it back to confirmed; invoice and quote numbers come from the database, so two phones never get the same number.
- **Real amounts everywhere:** bookings, calendar, customer cards and Finance show the invoice total, else the chosen quotation, instead of a ₹0 package estimate.
- **Bookings:** the same venue can't be double-booked across overlapping multi-day dates. Customer cards show the next upcoming event.
- **GST-ready invoices:** with GST on, the PDF is titled **Tax Invoice** and shows the SAC code (996334), the customer's GSTIN (add it on the customer), CGST + SGST halves (IGST when the customer's GSTIN is from another state) and the amount in words. Billing shows the same split.
- **Packages** can be reactivated ("Show inactive"). The calendar (now inside Bookings) has a "+ New booking on this day" shortcut.
- **Quote → booking → invoice:** marking a quotation Accepted offers to confirm its booking, then shows "Create invoice →". Confirmed bookings also have an **Invoice** button that opens the invoice form with that booking selected.
- **GST stays as issued:** editing an old quotation or invoice keeps the GST rate it was issued at, even if the Data Center rate has changed since.
- **Long lists are complete:** customers, bookings, quotations, invoices, payments and sweets load page by page, so nothing silently drops after 1,000 rows.
- **Google Calendar:** the "add to Google Calendar" step is a button you tap. It used to be an automatic popup that phones blocked. It shows after every way of confirming: Bookings → Confirm, and accepting a quotation (event page, Quotations, Home), next to "Create invoice". Google opens the event filled in; tap **Save** there. Missed it? Event ⋯ → Add to Google Calendar.

## Links to any screen or record (Nov 2026)

Every page and every opened record has its own address. Copy it from the address bar and send it to staff. Opening it in a new tab, or refreshing, lands on the same screen. A signed-out person sees the sign-in screen first and then lands on the link. Links in emails (invite, "Forgot password?") still open the home page.

| Address | Opens |
|---|---|
| `/home`, `/customers`, `/bookings`, `/calendar`, `/quotations`, `/invoices`, `/money`, `/menu-builder`, `/packages`, `/settings` | the page |
| `/quotations/<quote id>` (or `<booking id>`: its quote, else a new one) | one quotation in the editor |
| `/bookings/<booking id>`, `/calendar/<booking id>` | the event page (side panel) |
| `/customers/<customer id>` | that customer's detail |
| `/invoices/<invoice id>` | one invoice |
| `/settings/<group>`: `business`, `money`, `documents`, `catering`, `sweets`, `credit`, `reminders`, `team`, `data`, `device` | one Settings section |
| `/money/reports`, `/money/spends`; `/money/month` and the other periods | a Money tab or period |
| `/pos`, `/pos/bills`, `/pos/preorders`, `/pos/preorders/<id>`, `/pos/credit`, `/pos/close`, `/pos/reports`, `/pos/reports/<report>` | Sweets POS: counter, Bills and the other tabs |
| `/sweets`, `/sweet-items`, `/occasions`, `/sweets-customers` | the sweets pages |

- **Back and Forward** follow what you open and close: quotations, the event panel, customers, invoices and Settings sections. Close or **‹ Back** on a record goes back to the screen that opened it. On a pasted link it goes to the page's list. POS and Money tabs change the address without adding Back steps, so Back still leaves the POS.
- The sidebar and phone bar highlight the page from the address. A link to a page your login can't open goes to your home screen.
- **Old links still work:** `#quotations`, `#dashboard` and the other `#page` links open their page and switch to the new address. A bare `/` opens the last page you used.
- Customer links carry a record id, never a mobile number. Links never open a "new", payment or confirm dialog by themselves.
- Code: `lib/route.ts` (address ↔ page and record, tests in `route.test.ts`), `hooks/useRoute.ts` (the history store: `goTo`, `closeRoute`, `useRecordRoute`), `components/quotes/useQuoteRoute.ts` (editor ↔ address). Vercel already serves `index.html` for these paths, so `vercel.json` needs no rewrite.

## One look across the app (redesign, Nov 2026)

Design: the "Shiv Shakti — Master Design" canvas (its first board maps every screen, popup and printout to its design).

- **Sidebar:** Home, Customers, Bookings, Quotations, Invoices, Money · *Catering:* Menu Builder, Packages · *Sweets:* Sweets today, Sweets POS, Sweet items · Settings. Occasions and sweets customers are tabs on **Sweet items**. Old names: Dashboard → Home, Billing → Invoices, Finance & Analytics → Money, Sessional Dashboard → Sweets today, Sessional Items → Sweet items, Data Center → Settings.
- **Phone bar:** Home · POS · Bookings · Quotes · More. **More** is a sheet with every page, grouped like the sidebar, and Sign out.
- **Buttons:** main buttons use a deeper orange (`--primary` in `index.css`) so white text is readable; the bright brand orange stays for picks and borders.
- **Popups:** Esc closes only the top popup; focus stays inside and returns to where you were; the page behind doesn't scroll. A form with typed changes asks "Throw away what you typed?" before closing. `Modal` also has a side-panel variant (`variant="panel"`). Confirms that delete say **Keep** instead of Cancel.
- **Toasts:** one place, bottom centre, above the phone bar, 6 seconds.
- **Home → Needs you:** money to collect, sweets pre-bookings with no advance, quotes waiting for a reply or still drafts, unpaid sweets bills, and past events with no invoice, most urgent first, each with one button (`lib/cateringTodo.ts`).
- **Quotations → tidy-up:** quotes that don't match their booking are listed in a banner and **Fix all** sets them: confirmed or done → accepted, cancelled or passed with no answer → not chosen. A quote still waiting for the customer's pick is left alone (`lib/quoteSync.ts`).
- **Invoices:** *Ready to invoice* (confirmed events with a quote) and *Past events with no invoice* (with the quoted total) sit above the list.
- **Money:** invoices of cancelled bookings no longer count; the average is per invoiced event.
- **Settings → GST on bills:** Not GST-registered (bill of supply), 5% or 18%. An old 12% setting is flagged.
- **Accept with advance:** the Confirm booking dialog records an advance taken there and then (amount + cash/UPI/bank). It's saved on the booking and fills in on the invoice when it is made.
- **Occasion dates:** occasions get a first and last day; bills and pre-bookings inside the dates count for that season, and Sweets today counts down to the festival.

### Screens rebuilt to the master design

- **Home:** "Needs you" first (two actions per row, Later, See all), then To collect, Received, Next 30 days and Quotes tiles, Next events and Sweets this week. Phone: the same with a **+ New** sheet.
- **Quotations:** follow-ups first (Waiting for the customer, Drafts to send), tabs To do / Accepted / Declined & expired / All, a side panel for the selected quote. A quote with options is one row with lettered option lines under it. The editor **saves as you type** (a new quote is created on the first change), has option tabs plus **Compare**, a sticky summary with "Ready to send?", and a **Send** dialog (WhatsApp on a computer with the PDF saved to attach; the share sheet on a phone). The old quote calendar view is gone: Bookings → Calendar shows every event.
- **Invoices:** Waiting for money, Ready to invoice, Past events with no invoice (with **Mark all as settled outside**). The invoice editor saves as you type; **Record payment** is the main action.
- **Money:** period picker, received / to collect / booked / past-no-invoice tiles, who owes by age, coming in, received each month (catering vs sweets), payments received, **Add a spend** and **Paste from Excel** (`spends` table), and **Download for CA** (one Excel file with a sheet per part).
- **Customers:** one list for catering and sweets (matched by phone), filters All / Catering / Sweets / Owes money, a "saved twice" banner with **Combine** (gives the copies one name, with Undo), history across both, and one customer form that warns when the phone number already exists.
- **Bookings:** a shorter booking form (customer picker, event chips, food style, notes; status is set later), the event page as a side panel (stages, next step, quotes, invoice, payments, advance), and a grouped ⋯ menu with arrow keys. A booking whose quote is only a draft is still an Inquiry ("Send quote"); one confirmed while its sent quote waits for the customer's pick stays Quoted. Food style is saved in `bookings.food_type`.
- **Sweets today:** season strip from the occasion dates, today's tiles (cancelled bills never count), pre-bookings due with Hand over, What to make by day, This season so far, and Reports links that open the POS tab.
- **Sweet items / Occasions:** kg price with box sizes, season filters; occasions show their dates and counts and are edited in a small dialog.
- **Settings:** eight groups with their status and search; each change saves by itself with Undo (see *Settings, team and data* below).
- **Counter on a computer:** the POS takes the whole screen; **‹ Back** returns to the app.

### Sweets POS (redesign)

- **Counter:** "Bill / Pre-booking" toggle; every box size is a one-tap button; **Loose (weight or ₹)** on each sweet; the tile order stays put during the day; 48 px − / + and real buttons for Discount, Note and Clear bill (Clear has an Undo toast instead of a confirm).
- **Paying:** Cash (quick "cash handed over" amounts and change to give back), UPI (amount + QR from the UPI ID in Settings, then **Received**), **Cash + UPI** (type the cash, UPI fills in the rest) or **Credit** (needs name and mobile; checks their limit and dues, see *Credit (pay later)*).
- **Hold:** park a bill and serve the next customer; **Held bills** brings it back.
- **Bills:** Collect takes part payments (cash or UPI); what's short stays due. **Remind** on WhatsApp. ⋯ More → Take back items or **Cancel bill** with a reason and refund (the number stays, marked cancelled). Delete: see *Cancel and delete sweets sales*.
- **UPI links** (`upiLink` in `lib/docs/qr.ts`) follow the NPCI UPI linking spec: `upi://pay?pa=<UPI ID>&pn=Shiv%20Shakti&am=<2 decimals>&cu=INR&tn=<note>`, spaces as `%20` (some apps show a `+` literally), a bare `@` in the UPI ID and a plain-text note (no `#`). Every QR has the amount and note filled in: the counter (POS checkout, collect, pre-booking advance), Credit receive and statement, quotes, invoices, and the catering payment dialogs (Record payment, Confirm with advance, Accept quote), where picking **UPI** with an amount shows the QR (note: invoice number, else *Advance/Payment <name>* or *Booking <quote no.>*).
- **Pre-bookings:** Booked → Packed → Handed over. Hand-over collects what's paid; a shortfall stays as a due under Bills → Unpaid.
- **Day close:** opening cash + cash from bills, advances, hand-overs and old dues − cash taken out = should be in the drawer; count the notes, see the difference, keep cash for tomorrow, then close and print an 80 mm summary. Reopen if needed.
- **Phone:** a Back control leaves the POS; short tab names; every button is at least 44 px.

### Database updates for this release

Run in the Supabase SQL editor, in order (both are additive and safe to re-run):

1. `supabase/migrations/20261107_pos_payments_dayclose.sql` — payment lists, paid amount and time, cancelled bills, pre-booking payments, and the `seasonal_day_closes` table (staff-only).
2. `supabase/migrations/20261108_advance_occasion_dates.sql` — booking food style, advance on bookings, and occasion dates.
3. `supabase/migrations/20261109_spends.sql` — the `spends` table for Money → Add a spend (staff-only).

Until they run, the app hides Cancel bill and Day close and saves bills without the new fields.

### Layout and button fixes (audit, Nov 2026)

- **One page width:** every page uses `--page-max` (1440px, `index.css`) and the same gutters (16px on phones); Bookings now has the same header as the other pages. The Sweets POS can go full screen (see *Quote courses, text size and Menu Builder*).
- **Readable text:** nothing is smaller than 12px, and faint grey text (`MUTED`, tab labels, table heads) is darker.
- **Big screens:** from 2200px wide the whole app scales up (`--zoom` in `index.css`: 1.15, 1.3 from 2500px, 1.6 from 3200px), so a 2560px monitor looks like a 1920px one instead of a small page in a wide gap. Full-height sizes use `calc(Xvh / var(--zoom))`, and pop-up menus place themselves with `measure()` from `lib/viewport.ts`; new `vh` sizes or menus must do the same. Phones, tablets and laptops are unchanged.
- **Links into the POS** (`lib/posIntent.ts`): `posLink.preorder()` opens the counter in Pre-booking mode, `posLink.bill(who)` starts a bill for a customer (an open bill for someone else is held first), `posLink.bills(who)` / `posLink.preorders(id, who)` open those lists filtered to the person, `posLink.report(id)` opens one report. **‹ Back** returns to the screen you came from.
- **Sweets:** "+ Pre-booking" (also on phones) opens a pre-booking; each Reports link on Sweets today opens its own report; "Ask for advance" asks for an advance, not the full amount; after a pre-booking the button says **New pre-booking**; Bills and Pre-bookings keep their filter and search after an edit; Pack sizes and Change season work on phones; a new occasion starts switched off; a category chip resets to All when the occasion changes.
- **Phone bar:** **More** lights up on pages that aren't in the bar.
- **Bookings & quotes:** an unsent draft shows **Send quote** (opens the Send dialog), never "Pick & accept"; **Confirm booking** takes the sent quote, not a newer draft; **+ New quote** always starts a new one; Mark sent / lost / Reopen / Delete on a quote with options act on every option; **Reopen** is hidden once the event date has passed and brings a cancelled booking back to follow-up; Send everywhere follows the "Show each dish's price" setting (`useQuotePdfPref`); phones get the quote ⋯ menu and "See the N" on the tidy banner.
- **Home, Money, Invoices, Customers:** Pick & confirm opens the Confirm booking dialog; a draft's **Send on WhatsApp** sends it and **Open** opens the quote; the tidy row is split into invoices and quotes; "Received in <month>" opens Money on This month; Invoices leaves out cancelled bookings like Home and Money; **+ Record payment** hides when nothing is due; an invoice opened from a booking goes back to it; **Download for CA** works on phones; **+ Sweets bill** and a customer's sweets history open the POS for that person; a customer with bookings gets an explanation instead of a Delete that always fails.

### Quotation PDF polish (27 Nov 2026)

A review of QTN-0029 found headings printed twice, wording that read as extra charges and dates that made no sense (`lib/docs/menuGrid.ts`, `menu.ts`, `quotationDoc.ts`, `theme.ts`).

- **A course heading prints once:** a long course that runs into the next column no longer repeats "MAIN COURSE 9 dishes" (`table.course thead` is a plain row group). A "choose" box named like its course (Floating Stater) drops its own title and starts at "Choose 1 of 2".
- **No "+₹" for prices already in the plate:** the plate carries the cheapest pick, so picks that cost the same print their own price with no surcharge (Pizza / Dosa ₹110), and picks that differ show what the dearer one adds ("+₹15", "up to +₹20 / plate").
- **Meal cards are tables:** a meal that runs onto the next page repeats its heading (Dinner · 6:30 PM, guests, amount). A day with one meal shows its amount once, on the meal.
- **Dates:** Valid till never passes the event date. A payment step written like "One month before the event" gets its date ("· by 20 Nov 2026"), or reads "Before the event" when that date had already passed when the quote was issued (`dueText`).
- **Labels:** "2 days · 5 meals" (no "(s)"); the fact reads "Guests" when no food style is set.
- **Look:** the logo blends into the grey header (`mix-blend-mode: darken`, works for white or grey logo backgrounds); signatures use the full width when the UPI QR sits beside the payment schedule.
- Not changed: page breaks. QTN-0029 is still 4 pages (the payment schedule does not fit under the total on page 3).
- Still your call per quote: untick *Show each dish's price* for a premium menu without ₹4 / ₹7 lines; menu typos are menu data.

### Quotation PDF: no more blank first page (Nov 2026)

A quote whose Main Course held several "choose any" boxes printed an almost empty page 1: course cards could not split, so the tall Main Course jumped to page 2 and took the menu heading with it, and the short course beside it left a gap (`lib/docs/menu.ts`, `theme.ts`, `quotationDoc.ts`).

- **The menu flows** down two columns and on across pages (`.courses { columns: 2 }`). Short courses, single dishes and "choose" boxes never split; a course taller than about half a column may continue in the next column, its heading prints once (see *Quotation PDF polish*).
- **Subcategory labels** sit in a narrow column beside their dishes (MAIN COURSE › PUNJABI SABJI · Paneer Angara), so they add no extra lines.
- **"Choose" boxes** read "Punjabi Sabji · choose 1 of 2"; two boxes with the same title are numbered (Punjabi Sabji 1, Punjabi Sabji 2); the hint line shows only when the pick changes the plate price ("Your pick changes the plate price." even with dish prices hidden). Tick boxes are 17px.
- **Page 1 shows the total** (or *Estimated total* for a range) next to the event facts, since a WhatsApp preview shows only the first page. Issued and Valid till sit on two lines.
- **Pages:** a short price table stays with its subtotal and total; meal boxes may break across pages (`overflow: clip`); the closing "Thank you" line stays with the terms and signatures.
- **Price a plate (every meal, and one-meal quotes):** one block under the dishes (`PlateBlock.tsx`):
  - **Menu value:** what the dishes add up to as listed (a choice counts its first dish; *Included in the plate* choices count nothing; a meal on *One price for any pick* counts its dearest picks), or a **List price a plate** set under *More* (it warns that the PDF strikes it through).
  - **Your price:** what you charge. Empty follows the menu value, never ₹0; **Use ₹703** goes back to it.
  - **Plate discount** = menu value − your price ("₹13 off a plate · ₹5,200 off this meal"); a price above it says "₹47 above the dishes".
  - When choices move the price: **Price follows the pick** (a range, final once they choose) or **One price for any pick** (the dearest pick; change it in Your price). Price still offers **Use one price on all meals** with Undo when meals are ranged (`MealRangeBox.tsx`).
  - **On the PDF:** **Show the discount** prints ~~₹703~~ ₹690 / plate on the meal and in the price table, "₹13 off a plate saves ₹5,200 on this meal" and adds it to **You save**; **Show each dish's price** per meal. A discount prints only when the customer can see why: the dish prices print, or a list price is set. Turning it on while dish prices are off keeps the dish total as the list price.
  - Totals, payments and invoices always use Your price; the ticks change only the print. Rules: `menuValueOf`, `plateOff`, `showsDiscount` in `lib/mealPrice.ts`. Meals keep `full_price`, `hide_discount`, `hide_prices` in `event_days`; one-meal quotes use `quotations.full_price` and `hide_discount` ([`20261127_plate_discount.sql`](supabase/migrations/20261127_plate_discount.sql), applied on the live project on 27 Nov 2026).
  - The older **Offer price a plate** stays under *More* on meals that already have one and still lowers the total; such a meal shows no plate discount.
  - Old quotes that print dish prices and charge less than them now show that discount (live: QTN-0023 ~~₹217~~ ₹215, QTN-0026 Lunch ₹33 off and Dinner ~~₹935~~ ₹861, QTN-0029 Hi-tea ~~₹40~~ ₹35); untick *Show the discount* on a meal to hide it. One-meal PDFs with dish prices call the line "Plate discount" (was "Special price").
- **One editor layout:** a one-meal quote is one meal card with Date, Time and Guests. **+ Add a meal** / **+ Add a day** turn it into several meals, keeping its dishes, price and discount as Day 1's first meal (`toSeveral` in `useQuoteForm.ts`); on the last meal left, *More* → **Make it a one-meal quote** goes back (`toOne`). The "One meal / Several meals or days" switch and "Several days?" link are gone. Saving a several-meal quote sets the booking's guests to its largest meal. "price each dish" in an unpriced one-meal block switches on dish prices.
- **One wording for customer choices:** "Pradeep picks 1 of 2", **Make it a choice** / **Edit choice**; the choice dialog's price is **Follows the dish** or **Included in the plate** (was "Same for all").
- **Side panel:** meals carry their day when there are several days, plate discounts show "(₹13 off)", **You save** sits under the total, "Final once Pradeep picks…" shows only when the pick changes the total, and a draft offers **Sent the PDF yourself? Mark as sent**. *On the PDF* lists the meals with dish prices off or a discount shown. The **+ GST** button never says 0%.

### Quote courses, text size and Menu Builder (Nov 2026)

- **Courses follow Menu Builder:** a dish prints in its category's course (`lib/menuOrder.ts`), so Farsan kept under Main Course shows in Main Course. A course that mixes subcategories shows them as sections, in the editor and as small headings on the PDF (Main Course › Indian Breads, Gujarati Vegetables, Farsan …; `subGroups` in `lib/menuOrder.ts`). A "choose any" group keeps its own course, named after the group; moved into another course (tap a dish › *Course in this quote*, or drag one of its dishes there) it shows as its own named block inside that course with **Edit the choice**, and the course keeps its normal header. Click a section heading (Indian Breads, Gujarati Vegetables …) or a choice's name inside a course to **rename it for this quote only** (`sub_label` on the dish, `renameSection` / `renameChoice` in `lib/quoteCourses.ts`; an empty name goes back to Menu Builder's); the PDF uses the same names.
- **Free dragging in the quote editor** (`lib/quoteCourses.ts`, `MenuCourses.tsx`): drag a dish onto another dish (it lands before it) or onto any course (it lands at the end), and it takes that course; a dish in a "choose any" group brings the whole group. Drag a course by its **⠿** grip above or below another. Click a course name to **rename** it for this quote (Enter saves, Esc cancels, an empty name goes back to Menu Builder's course; a choice's title follows). **+ New course** (under the courses) adds an empty, dashed course to drag dishes into; it becomes a real course once a dish is in it. On phones, tap a dish and pick its **Course** (or *New course…*). The course is saved on each dish (`course` in the quote's items, no database change) and the PDF follows it.
- **Settings › This device › Text size** (`lib/textSize.ts`): A− / A+ from 85% to 140%, saved on this computer or phone only (`localStorage`). It scales the whole app like Ctrl −/+ and stacks with the big-screen zoom (`--zoom = --screen-zoom × --text-size` in `index.css`).
- **Sweets POS full screen** (`hooks/usePosFull.ts`): off by default, so the counter keeps the sidebar. **⛶ Full screen** at the top of the POS hides it (‹ Back leaves the counter) and **Exit full screen** brings it back; the choice is saved on the device and is also a switch in Settings › This device. Phones don't show the button.
- **Menu Builder:** every category starts collapsed; clicking a category shows all its dishes and opens it, clicking it again folds it. The subcategory in **New dish**, **Edit** and **Move** is a search box: type any part of the category or subcategory ("main far" → Main Course › Farsan), arrows and Enter pick.

### Pre-booking register print (Nov 2026)

**Print sheet** on POS › Pre-bookings prints a black-and-white A4 landscape register (`lib/preorderPrint.ts`) for packing and the hand-over counter. The old print put one column per sweet with the money at the far right, so with 10+ sweets the money and the last sweets were cut off the page.

- **To make and pack:** every sweet with packs by size (`2 × 1 kg + 3 × 500 g`), total weight and the box numbers that get it; boxes already packed are left out.
- **Bookings by day:** a numbered row each (write the # on the box), day, customer and phone (names title-cased), sweets in two neat columns with the count in bold, a **DELIVERY** tag with the address, notes, **Packed**, **To collect** (with the advance under it), a **Received ₹** line to write on and **Given**. Already packed or given rows print the word, not a tick.
- **Totals:** a subtotal for each day with more than one booking, two blank rows for walk-ins and changes, then the grand total, each with a line for the cash counted.
- **Pages:** the column header repeats on every page; from page 2 the page margin carries the title and print time, and every page says *Page X of Y* (Chrome `@page` margin boxes).
- **Pickup dates and PDF files** (POS › Pre-bookings): a *Pickup dates* filter (All dates, Today, Tomorrow, Next 3 days, Next 7 days or Pick dates… from–to; `components/sessional/PickupDates.tsx`, `inDateSpan` in `lib/preorders.ts`) narrows the list and the sheet printout; the kitchen prep list has its own *Kitchen prep dates* filter for its screen, Print and PDF. Both have **Download PDF**, which saves the file straight away through the PDF service (*Kitchen_prep_Tue_3_Thu_5_Nov.pdf*, *Pre_bookings_Diwali_Tue_3_Thu_5_Nov.pdf*), next to **Print**. The kitchen prep list shows packs as size × count (`sweetSizes` in `lib/preorderPrint.ts`, shared with the sheet's *To make and pack* box).
- **Packed needs a database update** on databases made before Packed existed: their `seasonal_preorders_status_check` only allowed pending, confirmed, delivered and cancelled, so ticking Packed failed. Run [`supabase/migrations/20261111_preorder_packed_status.sql`](supabase/migrations/20261111_preorder_packed_status.sql) after a backup copy (e.g. `backup_20261103`). Save errors now show the database's own message (`errorText` in `lib/errors.ts`), and this one names the file to run.
- **Hide money** (sheet view): a remembered tick box next to Download PDF prints and downloads an items-only sheet: no amounts, no *To collect* or *Received ₹* columns, cancelled bookings tagged by name (`hideMoney` in `PrintInfo`; file ends *_items_only.pdf*).
- **Cancel and delete sweets sales** (Bills ⋯ More, the pre-booking detail ⋯ More, the ⋯ next to each name on the sheet, and Sweets today's due list), for every stage including Packed and Given (`lib/cancelSale.ts`, `CancelSaleModal`):
  - **Cancel…** asks for a reason (quick picks) and how much was given back and how (Cash/UPI; 0 if kept). The sale keeps its number and shows as Cancelled with the reason; a refund is a negative `refund` payment, so the day close and Money net it off. Cancelled sales leave sales, items, dues, *Balance to collect* and the Packed/Given counts; Bills → **Cancelled** chip still lists them.
  - **Delete…** confirms that the sale goes to the recycle bin for 30 days and can be restored from **Settings → Recycle bin**. Pre-bookings always go there; counter bills do after the migration below (before it only test bills can be deleted, and that is for good).
  - **Roles:** Owner and Counter can cancel; only the Owner deletes (the recycle bin is in Settings). Kitchen sees neither (`canCancelSale` / `canDeleteSale`, role from `hooks/useRole.ts`).
  - **Database update:** [`supabase/migrations/20261112_sale_cancel_bin.sql`](supabase/migrations/20261112_sale_cancel_bin.sql) adds `cancelled_at` and `cancel_reason` to pre-bookings and the recycle-bin trigger to counter bills (additive, safe to re-run). Until it runs, the reason is saved at the end of the note (*Cancelled: …*).
- **Printing** (`printHtml`, all prints): waits for the page, logo and fonts before opening the print dialog, and the saved PDF is named after the document (e.g. *Pre-bookings Diwali Sat 31 Oct.pdf*) instead of *Shiv_Shakti.pdf*.

## Settings, team and data (Nov 2026)

Everything that said "Coming soon" in Settings now works. Database update: [`supabase/migrations/20261110_team_bin_tiers.sql`](supabase/migrations/20261110_team_bin_tiers.sql) (additive, safe to re-run; take a schema copy first like `backup_20261110`). Until it runs, Team & access, the recycle bin, dish food styles and package price tiers stay hidden and Settings › Data lists it under *Database updates*.

- **Business:** the names on catering documents and on sweets bills, the FSSAI licence number (14 digits) and the logo are editable. The names and the FSSAI number print in every document header and on the 80 mm counter bill; an uploaded logo (PNG/JPG/WebP, up to 2 MB, saved in the `documents` bucket under `logo/`) replaces `/logo.png` on documents and in the sidebar, and **Use the original** goes back. The FSSAI certificate dialog also edits the number.
- **Money & tax:** *GST on catering* (not registered / 5% / 18%) and a separate *GST on sweets*. Sweets prices include GST: a registered shop's counter bill shows the taxable value and the GST inside the total, and **Download for CA** splits sweets sales the same way. The UPI ID is the one used for the counter QR, bills, quotes and invoices.
- **Reminders on Home:** payment due (N days before the event), quote with no reply (after N days), pre-booking pickup (N days before, new "to hand over" row with a WhatsApp reminder that includes the balance) and unpaid sweets bill (after N days). Each can be switched off; Home's *Needs you* follows them (`lib/cateringTodo.ts`).
- **Team & access:** people who sign in, each with a role: **Owner** (everything), **Counter** (Sweets today, POS, Sweet items, occasions and sweets customers; never Money or Settings) or **Kitchen only** (Bookings and the sweets make list). **Invite** saves them on the staff list and emails a one-tap sign-in link (Supabase must allow new sign-ups for this; otherwise add the user in Supabase → Authentication and they use "Forgot password?"). The link signs them in and asks them to set a password; **Your password** changes it later. *Can sign in* off locks a person out at once. The database lets only owners change the team or the settings (`data_center`), and never lets the last owner be removed or downgraded. Screens are filtered per role in the app (`components/navItems.ts`).
- **Data:** **Import from Excel** (dishes, sweets, customers, with a preview of every change), **Download everything** (one `.xlsx`, a sheet per list, with customer and dish names next to their ids), **Backup copy** (a JSON file in the same shape as `backups/`; flagged when older than a week) and the **Recycle bin**.
- **Recycle bin:** deleting a customer, sweets customer, booking, quotation, package, menu category, subcategory, dish, sweet, pre-booking or counter bill (after `20261112_sale_cancel_bin.sql`) keeps a copy for 30 days (`deleted_items`, filled by a database trigger, so every delete path is covered). **Restore** brings back the row with the parents it needs (a dish's subcategory and category, a quote's booking) and whatever was deleted along with it (a category's dishes, a booking's quotes). Excel imports and sheet edits keep an undo copy for 7 days. **Delete now** and **Empty bin** remove copies for good.
- **Excel files** are read and written by `lib/xlsx.ts` (small, built on `fflate`); CSV is accepted for imports.

### Menu Builder: edit many dishes at once

- **Edit as sheet** (View / Edit as sheet on a subcategory): type straight into Dish name, Price / plate, Food style and On quotes cells; Tab moves right, Enter moves down, arrows move, and Ctrl+V pastes a column (or a block) from Excel. Changed cells turn yellow with what they were. Select rows for **Set price…**, **Change by %…**, **Move to…**, **Food style…** and **Hide / Show on quotes**. Nothing saves until **Review & save**, which lists every change; the save keeps an undo copy for 7 days in the recycle bin. Leaving the sheet, switching subcategory or changing page with unsaved cells asks first.
- **Food styles** on dishes (Jain, Swaminarayan, Has onion / garlic) show as chips under each dish (`menu_items.food_styles`).
- **Paste a list** (next to *Add* under a subcategory's dishes): paste dish names from WhatsApp or Excel, one per line with the price at the end if known ("Raj Kachori 60", "Dahi Puri - 50", "₹ 60/-"). Each line shows New, Update price or Same before **Add 5 · update 1**.
- **Import from Excel** (Menu Builder header, or Settings › Data for dishes, sweets or customers): **Download current** or an **Empty template**, fill it in, upload (.xlsx or .csv). Columns are matched loosely. Tiles count new, changed, moved and same-as-today rows; questions are asked once per kind ("₹ 60/-" → use 60 for all ten rows, an unknown subcategory → the closest one or create it, a look-alike name → same dish or new). Nothing saves until **Save N changes**, and the import can be undone for 7 days from the recycle bin. Customers are matched by mobile, sweets and dishes by name; an empty cell never clears a saved value (`lib/importPlan.ts`, `importDishes.ts`, `importSweets.ts`, `importCustomers.ts`).

### Packages and sweets

- **Package price by guest count** (Packages → Price per plate → *By number of guests*): ranges like "Up to 150 guests ₹270 · 151 – 300 ₹250 · 301 and more ₹230" (`menus.price_tiers`; the first price is also kept in `price_per_plate`). The editor shows what the soonest booking would pay. On a quotation the plate price fills in from the guest count and moves with it while it still equals the package's price; a price typed by hand is never overwritten, and a hint shows the range and package (`lib/priceTiers.ts`, `components/quotes/usePackagePrice.ts`).
- **Save menu as package** (quotation ⋯ menu) opens a dialog with the course summary, name, price and *Keep "choose 1 farsan" as a choice*.
- **Sweets rate card** (Sweet items → *Rate card*): an A5 card to print or save as PDF with the logo, this season's specials and the all-year sweets at 1 kg / 500 g / 250 g (litre sweets by the litre, piece sweets per piece), only sweets on the POS, and the WhatsApp number (`lib/docs/rateCard.ts`).

## Advance (token) and payments on catering bookings

- **Confirming asks for the advance.** Every way to Confirmed (⋯ → Change status, or accepting a quote) opens one dialog: the amount, quick amounts from **Settings › Money › Payment plan** (e.g. *To confirm 10%*, 25%, Full; worked out on the lower price while quote options are open), Cash / UPI / Bank / Cheque, an optional date and note, and the balance left. **Confirm without advance** stays one tap.
- **Record payment works before and after the invoice** (⋯ menu, the event page, the row's button). It shows the quote or invoice total, what came in and the balance due, suggests the next step of the payment plan, and warns (but allows) when more than the balance is paid. A booking can take any number of payments; each keeps its own date and mode and can be edited or removed from the event page.
- **The list shows the money:** "₹20,000 received · ₹55,150 due", "Paid in full", or "No advance yet" on a confirmed booking, whose next step becomes **Record advance** until something comes in.
- **Create invoice** moves the booking's payments onto the invoice (never twice); deleting an invoice leaves them on the booking.
- **Money and reports** count an advance on the day it came in, invoice or not.
- **Cancelling an event with money in** asks to give it back (a refund row, so it leaves the totals) or keep it (stays as income). Moving it back to Inquiry warns that the money stays recorded; a booking with payments can't be deleted, only cancelled.
- **WhatsApp receipt** after saving, in English or Hindi (`lib/bookingReceipt.ts`), editable before sending; it is off when the customer has no mobile number.
- Code: `lib/bookingMoney.ts` (totals, quick amounts, list chip), `hooks/useBookingPayments.ts`, `components/catering/PaymentDialog.tsx`, `BookingMoneyDialogs.tsx` (confirm, cancel), `ReceiptDialog.tsx`, `PaymentFields.tsx`. Design: the master canvas, "Advance (token) and payments on catering bookings".

## Bookings: list, calendar and pipeline

One screen, three views (the switch at the top remembers your choice; on phones it sits under the title):

- **List** (default): **Upcoming** · **Needs attention** · **Past** · **Cancelled** tabs instead of six status chips. Events are grouped by month, soonest first. Each row shows the date, customer · event, time · guests · venue, the value (a quote range while choices are open), one stage chip (Inquiry → Quoted → Confirmed → Invoiced → Paid) and **one next-step button**: Make quotation, Pick farsan & accept, Mark accepted, Record advance, Create invoice, Record payment, Mark completed or Close as lost. Everything else — open event page, edit, quote, invoice, kitchen menu PDF, WhatsApp, call, Google Calendar, change status, delete — is in the **⋯** menu. Missing guest counts show in amber.
- **Needs attention:** past events still marked Inquiry / Quoted / Confirmed, or invoiced with a balance. A banner on Upcoming counts them; one tap closes each (completed, paid, or closed as lost).
- **Summary tiles** (desktop): upcoming events and the next one, confirmed value, and how many next steps are waiting (invoices, quotes, decisions, payments, to close).
- **Calendar:** a month coloured by stage (dots on phones), multi-day events on each of their days, today highlighted. Tap a day to see its events with meals (multi-day quotes), food type, next step, **Menu PDF** and ⋯, plus **+ New booking on that day** (the form opens on that date). The old Calendar page is folded in: the phone bar's **Bookings** button and any "Calendar" link open this view.
- **Pipeline:** columns Inquiry → Quoted → Confirmed → Invoiced → Paid (last 60 days) with counts and totals; past-dated cards are flagged "Date passed" with the step that closes them.
- **Delete booking** (⋯ menu): if it has quotations, the dialog names them ("QTN-0024, QTN-0025 will be deleted too") and **Delete all** removes them and the booking. A booking with an invoice or any payment is never deleted here; the dialog offers to cancel it instead.
- Search (name, phone, venue, event) works in all three views. Design: the "Shiv Shakti Bookings Redesign" canvas.

## Quotation options, "choose any" dishes and the quote calendar

- **Saves as you type:** "All changes saved" under the title; leaving with a change that could not be saved asks first.
- **Several quotes on one day are allowed.** The form warns when the date already has other quotes or the venue is booked by a confirmed event, but never blocks. Only two *confirmed* bookings at the same venue and date are refused.
- **Customer choices:** tap a dish → **Offer another instead…**, or **Make it a choice** on a course, to offer dishes as one box ("Pradeep picks 1 of 2"); set how many they pick and whether the price follows the dish. Picks are recorded in **Confirm booking**; **Remove the choice** keeps all the dishes.
  - With dish prices, the plate price becomes a **range** (cheapest to dearest picks) until the customer chooses, unless the meal uses **One price for any pick**.
  - **Your price:** typed in the price block, it is the price of the menu as you built it. Choices still move it by their price difference: ₹215 with South Boll (₹60) and Mix Bhajiya (₹40) offered instead quotes **₹195 – ₹215** a plate. Empty it to follow the dish prices again.
  - **On paper:** when the dish prices make up the plate price, the price table lists each priced course and choice (₹0 rows are left out). With your own higher price it shows one "Catering" line with the plate range, each dish still prints its price when **Show each dish's price** is ticked, and the choice box shows what each dish adds ("South Boll +₹20"). A choice with one price whatever they pick shows that price once on its box ("Choose 1 of 2 · ₹60 / plate"), not ₹60 and ₹0 beside each dish. With your own typed plate price the dish prices need not add up to it (QTN-0023: ₹217 of dishes on a ₹215 plate); untick **Show each dish's price** if that would confuse the customer.
  - Works in single-day menus and in every meal of a multi-day event.
- **Options A / B / C:** on a saved quotation, **+ Add option** copies it as the next option of the same enquiry, with its own menu, price and name (e.g. Classic, Premium). Tabs switch between options.
- **Quotation list:** an enquiry with options shows as one **master row** (first option's number, "2 options", total from lowest to highest — or the accepted option's — and "Draft · customer picks 1 of 2" / "Option B accepted"), with **Option A**, **Option B** indented under it, each with its own status, PDF, share, edit, clone and delete. The master row's **Share all** / **PDF · A + B** make one PDF with every option; **Open** opens the accepted (or first) option. Deleting down to one option turns it back into a plain quotation.
- **Event page knows what is still open:** when a quote's option or choices are not decided yet, the next step says so and the button reads **Pick dishes & confirm** / **Pick option & confirm** instead of Create invoice. Quote statuses there read Draft / Sent / Accepted / Not chosen.
- **Payment schedule while choices are open:** each step shows lowest – highest (10% = ₹2,880 – ₹3,160) instead of only percentages; with options in one PDF each option's amount sits under every step. Times print as 11:00 AM.
- **Confirm booking…** (one dialog from the quote list, the event panel, the pipeline, Invoices and ⋯ → Change status → Confirmed when the booking has a quote) asks which option the customer took and which dishes they picked (or decide later), with the final guest count and a live price for a one-meal quote, then the advance as a choice with nothing picked: **Already received ₹X** (records nothing new) · **Received a new payment** · **No advance yet**; a receipt goes only when ticked. It locks in the picks and exact price, marks the other options **Not chosen** and confirms the booking. A booking with no quote keeps the shorter Confirm dialog with the same advance choice.
- **Confirm is one database step:** the database function `confirm_booking` does all of it or none of it, and the advance's id is chosen when the dialog opens, so pressing Confirm twice or retrying after a network error never records the money twice (`hooks/useConfirmBooking.ts`). Before the update below, the app saves step by step as before, still with the fixed payment id.
- **No Confirmed booking without its quote:** a booking confirmed by status while its quote was never accepted says "₹4,00,000 is recorded, but no quote is accepted" on the event panel with **Confirm with QTN-0009**; Invoices lists it under **Confirm the quote first**, not Ready to invoice. Money taken before confirming shows as "advance held" on the Inquiry step.
- **Accepted quotes are locked, with revisions:** the editor reads only. **Change the accepted quote…** says what was accepted and received, keeps that version as a revision (`quotations.revisions`, oldest first: number, date, total and the menu, prices, guests and charges), then lets you edit. **Done changing…** lists what changed meal by meal ("Fri Breakfast · 80 → 100 guests"), was / now / already paid / still to collect, and offers **Keep as revision 2** (locks again; ticking *Send the updated quote* opens Send) or **Undo all changes** (puts back the accepted version exactly). History on the quote shows "Changed after accepting · revision 1 was ₹4,93,900" (`lib/quoteRevisions.ts`, `ReviseDialog.tsx`).
- **Done stage:** a confirmed event whose date has passed and has no invoice shows **Done** (its own Pipeline column, stage row and chip) with **Create invoice** as the next step; a postponed event only needs its new date. **Mark completed** is still under ⋯ → Change status → Completed.
- **One Send:** the quote side panel has **Send…** and **Edit**; WhatsApp and Download PDF are inside the Send dialog. Event-page quotes read Edit · Send · **Confirm booking**.
- **Quoted → invoice:** the invoice summary starts with "Quoted ₹3,69,200 · 20 fewer at Dinner − ₹13,800 · Extras, discount and GST + ₹2,000", so every rupee between the accepted quote and the invoice is explained (`quoteToInvoice` in `lib/invoiceEdit.ts`).
- **Invoices keep their prices:** a one-meal invoice stores the plate price it was made with (`snapRate` in `lib/invoiceEdit.ts`; older invoices still read the quote); each meal row says "400 confirmed" when the served guests differ.
- **Cancel or move:** cancelling a booking with money in offers **Give it back** (all, or type part of it; the rest is kept as a cancellation charge), **Keep it**, or **Move it to a new date** (keeps the booking, quote and money and opens the booking to change the date). After cancelling, **Undo** in the message removes the refund and puts the status back.
- **Package and copy on every meal:** each meal card has **Start from a package** (its dishes, and its price for that meal's guests) and **Copy from another quote**; the copy list now offers one-meal quotes and every meal of several-meal quotes ("Amit · Puja · Lunch").
- **Database update:** [`supabase/migrations/20261128_quote_revisions_confirm.sql`](supabase/migrations/20261128_quote_revisions_confirm.sql) adds `quotations.revisions` and the `confirm_booking` function (additive; no rows change). Applied on the live project on 27 Nov 2026 after a full backup (`backups/shivshakti-db-backup-2026-11-27.json` and the `backup_20261127` schema with a copy of every table). Until it runs, revisions are not kept and Confirm saves step by step; Settings › Data lists it.
- **Keep-list:** every feature before this tidy-up, where it lives now and how it is checked: [`docs/quote-flow-keep-list.md`](docs/quote-flow-keep-list.md).
- **PDF:** a single option's PDF ("Option A only" in the editor, **PDF** on its row) holds just that option with its exact payment amounts, saved as `Name_QTN-0024_Option_A.pdf`. The all-options PDF ("All options (A + B)", **PDF · A + B**) carries option A's number, compares the options side by side (each with its own quotation number), then each option's menu and price, and under every payment step shows each option's amount; the WhatsApp message lists each option's total, and sharing it marks every draft option as sent. In both, choice groups print with tick boxes and their price effect; the total shows as a range until decided; the payment schedule shows percentages until the price is final. Invoices and the event menu list only the dishes that will be served.

## Printed documents (quotations, invoices, slips, bills, reports)

One look ("Navy & Leaf", from the logo) for everything that is printed or shared:
- **Quotation:**
  - logo strip with address, GSTIN, number, issue date and *valid till*;
  - customer and event facts;
  - the menu grouped by course, with "with …" accompaniments and notes;
  - **per plate** (no dish prices) or **per item** (dish prices, course subtotals, menu value and the special-price saving);
  - **multi-day / several meals in a day:** one card per meal with time, ceremony, guests, rate or offer and amount;
  - the **price** table, extra charges, transport and GST, ending with the navy **total banner**;
  - then the payment schedule in rupees, "on request" extras, terms, signatures and a UPI QR to pay the booking amount.
- **Tax invoice:**
  - bill-to with GSTIN, place of supply and SAC;
  - one line per meal (multi-day), extra charges and transport as lines;
  - discounts broken down, taxable value, CGST/SGST or IGST, amount in words;
  - payments received, balance with a UPI QR, and the menu served as the last page.
- **Kitchen menu** (Kitchen PDF on the event page, ⋯ menu, month view): no prices, **one meal per page** (`lib/docs/kitchenMenuDoc.ts`).
  - Each page has a strip (event, customer, phone, date, venue, food, quote number) and a navy band with the meal, time, day and a big guest count.
  - Type is sized by the meal's dish count: 26px up to 8 dishes, 21px up to 16, 19px up to 26, 15px beyond; up to 12 dishes read down one column, more in two. Side labels and course headings scale with it.
  - A meal too long for one page continues on the next with the strip and band repeated; notes print once, under the last meal.
- **Sweets:**
  - 80 mm bill (black only, big total, payment status);
  - A4 pre-booking slip with every payment and a tear-off counter stub (Packed / Given);
  - kitchen prep list in the same style (the register has its own black-and-white print, below).
- **Reports:** the same header, headline tiles and tables.
- **Data Center → Documents:** accent colour, shop address, UPI ID, bank details, contact person, quote validity, payment schedule (must add up to 100%), "on request" list, terms, and switches for the QR codes, invoice payments, invoice menu page and the slip stub, plus the bill footer line.
- **Menu layout on paper (design A):** courses flow down two columns and on across pages like a newspaper (see *Quotation PDF: no more blank first page* below), each a plain list of dishes with dotted rules. Courses follow the order you arranged the dishes in; dal, rice, breads, sabji / shaak, kathod and kadhi sit in one **Main Course**; every dish follows its Menu Builder category, so farsan kept under Main Course prints in Main Course; a "choose any" group is its own course named after the group; "Including" / accompaniments come last unless you placed them; a course you set or renamed in the quote wins (see *Quote courses* below). A "choose any" group that is a whole course prints as a green choice card (its name, then "Choose 1 of 4 · up to +₹70 / plate", then tick boxes; prices inside it carry a "+"); with other dishes it sits as a small green box inside the course.
- **Balanced menu layout (design B, `lib/docs/menuGrid.ts`):** each meal's columns end at about the same height: a course longer than 4 dishes may continue in the next column under its repeated heading (sections, dishes and choice boxes never split). Runs of one-dish courses print as one compact list with the course name beside each dish (Cold appetizers, Soups, Starters). Section labels are sentence case and share one width per menu sized to the longest, so they stay on one line. Course headings show a dish count, not a per-plate subtotal. A course named like its meal (Breakfast in the Breakfast card) prints without the repeated heading. "Final once you choose" is said once: beside a meal's plate price (multi-day) or in the menu's note (single day); a choice with dish prices hidden says "changes the plate price". Day totals and the price table's Amount show the range while picks are open; the price table puts each meal on one line ("Day 2, 16 Feb · Lunch"). The UPI QR sits beside the payment schedule, so the closing signatures fit on the last page.
- **Served with (accompaniments):** under each selected dish, **+ Served with…** opens a list of accompaniments (dishes in an Including / Accompaniments category, chutneys, raita, pickle, papad) — tick as many as you like, or search any dish. They print as "with Coconut Chutney, Green Chutney" under the dish, and a picked accompaniment that is also on the menu is not printed twice. Tip: make an **Accompaniments** category in Menu Builder for chutneys and sauces.
- **Every quotation layout** (per plate, per item, special price with GST, own price with a choice, choose 2 of 5, decided, free choice, prices hidden, big menu, one day two meals, three days, a meal with a choice, options A + B, one option) is on the design canvas "Shiv Shakti Quotation — Every Combination", rendered from the real code.
- Gujarati names print correctly (Noto Sans Gujarati); amounts use the real ₹ sign — headings and big amounts use Outfit, which has no ₹, so the sign always comes from Noto Sans (`HEAD_FONT` in `lib/docs/theme.ts`); the PDF server has no other fonts to fall back on.

## Catering fixes in this release

- New invoices include the quotation's extra charges in the total. They were under-billed before.
- "Advance already paid" is saved as a real payment, so recording a later payment no longer wipes it out.
- Invoices copy the quotation's manual discounts. The quotation used is the accepted one, if any.
- On multi-day invoices, "Save Guest Counts" uses the new guest counts for offer savings.
- Payments must be more than ₹0, and Save Payment can't be double-tapped.
- Invoice WhatsApp links include the 91 country code.
- Editing a quotation no longer resets it to draft.
- Auto-generated event days are no longer one day early in IST.
- Cloning a quotation keeps the food type and no longer fails without a booking.
- Bookings:
  - the end date, time and package can be cleared;
  - a blank venue is no longer treated as a clash;
  - a failed save no longer creates a duplicate customer.
- The dashboard counts today's events as upcoming.
- Data Center:
  - 0% GST can be saved;
  - the old FSSAI file is deleted only after the new one uploads.
- An error after start-up is logged instead of replacing the whole app with a stack trace.
- Finance:
  - month labels no longer skip or repeat a month on the 29th–31st;
  - revenue by event type covers every event type and leaves out cancelled bookings;
  - the GST card no longer claims everything is at 18%.

The full audit, with what is fixed and what is still open, is in [docs/AUDIT.md](docs/AUDIT.md).

## Guest menu brochure (PDF)

The 26-page **Guest Menu 2026-27** is built from `docs/guest-menu/` with the Shiv Shakti logo, navy and leaf-green colours and free-licence Unsplash photos (all vegetarian, no egg or alcohol in frame).

```bash
node docs/guest-menu/photos.js   # download the chosen photos into docs/guest-menu/img/ (once; --force re-downloads)
node docs/guest-menu/build.js    # writes ../GUEST MENU 26_27 - Shiv Shakti.pdf (pass another path to change it, --html for HTML only)
```

- **Dishes:** `menu/soups-plating.js` (pages 1-13) and `menu/counters-starters.js` (pages 14-26). `*` before a dish marks it NEW, `NAME :: detail` adds a second line, and a trailing `(…)` prints as a lighter note.
- **Photos:** `photos.json` maps each slot (`p05_2` = page 5, second photo; `p08` = full page) to an Unsplash photo id and focus point. Change the id, delete that file in `img/` and run `photos.js` again.
- **Logo:** the one path is `LOGO` at the top of `build.js` (now `public/logo.png`). A flat light background is faded out automatically; a transparent PNG or an SVG works as is.
- **Fit:** each page shrinks its spacing, then its type, until the list fits, and the build names any page that still overflows. Needs Chrome (`CHROME_PATH` to point elsewhere).

## Project structure

```
src/
  App.tsx, components/navItems.ts   app shell, one nav config (sidebar + phone bar + drawer)
  components/ui/                    Modal, ConfirmDialog (useConfirm), shared styles
  components/catering/              booking, quotation, customer and invoice pieces (dialogs, lists, cards)
  hooks/useAuth.ts, components/LoginScreen.tsx   staff sign-in and the staff-list check
  hooks/useNavIntent.ts             "open the new form" / "preselect this booking" between screens
  lib/route.ts, hooks/useRoute.ts   page and record addresses (/quotations/<id>), Back/Forward, old #page links
  components/pos/                   ProductGrid, ProductTile, PackPicker, TicketPanel, TicketLines,
                                    CustomerFields, CheckoutFields, SaleDone, QtyInput
  components/sessional/             PosTab, OrdersTab, PreordersTab, PreorderSheet, PrepList, ReportsTab,
  components/sessional/reports/     RangeBar (period + occasion), ReportView (renders any report)
                                    item form, bulk price, merge and pack-size dialogs, MigrationBanner
  hooks/                            Supabase data hooks (TanStack Query)
  lib/units.ts                      units, pack sizes, pack prices, size parsing/labels
  lib/itemCatalog.ts                item normalisation (old + new rows), save payloads, name cleanup
  lib/mergePlan.ts                  duplicate detection and merge plan
  lib/cart.ts, lib/posForm.ts       bill lines, totals, validation, save payloads
  lib/receipt.ts, sessionalReceipts.ts   thermal receipt, print, WhatsApp text
  lib/preorders.ts                  pre-booking statuses, balances, pickup/delivery, hand-over date
  lib/preorderSheet.ts, preorderSlip.ts   on-screen pre-booking register and the A4 slip
  lib/preorderPrint.ts              paper pre-booking register (to-pack list, bookings by day, money to collect)
  lib/reports/                      report builders (sweets, money, pipeline), date ranges, Print/PDF + CSV export
  hooks/usePreorderActions.tsx      pack, hand over + collect, cancel, delete (shared by sheet and list)
  lib/cancelSale.ts                 cancel reason + refund fields, who may cancel or delete, delete message
  hooks/useReportData.ts            data for one report period
  lib/quoteChoices.ts, quoteOptions.ts   choose-any groups, price ranges, accepting picks; options, same-day note, quote dates
  lib/quoteGroups.ts                     list grouping: options under one enquiry, group total and status
  hooks/useQuoteForm.ts, useAcceptFlow.tsx   quotation form state and totals; accept with option + picks
  lib/bookingBoard.ts                    Bookings brain: tab, stage, one next step, month groups, stats, pipeline columns
  components/catering/BookingAgenda, BookingMonth, BookingPipeline, BookingMenu, BookingBits   the three Bookings views, the ⋯ menu, shared chips
  components/catering/QuotationMultiDay, MealCard, QuoteAcceptDialog (Confirm booking), AdvanceChoice, AlternativePicker   days and meal cards, confirming with the advance
  hooks/useConfirmBooking.ts, lib/quoteRevisions.ts, components/quotes/ReviseDialog   one-step confirm, revisions of accepted quotes
  components/quotes/PlateBlock, OneMealCard, PriceSection, PlanSections, SummaryAside   price a plate, the one-meal card, extras/GST, payment plan and PDF, the side summary
  lib/mealPrice.ts                  meal prices: one price for any pick, menu value, plate discount and when it prints
  lib/docs/                         printed documents: theme, parts, menu blocks, quotation, invoice, kitchen menu, sweets, settings, QR, output (PDF service → download/share, print fallback)
  api/pdf.js                        PDF service (Vercel function, headless Chrome)
  components/DocSettingsCard.tsx    Data Center → Documents
  lib/credit/, components/credit/   Credit (pay later): accounts, oldest-first payments, checks, reminders, the Credit tab and dialogs
  components/settings/              Settings groups (Business, Money, Credit, Reminders, Team & access, Data), team, password, FSSAI and recycle-bin dialogs
  components/menu/                  Menu Builder "Edit as sheet": grid, toolbar, bulk dialogs, review, food-style chips
  components/data/                  Paste a list of dishes, Import from Excel (dishes, sweets, customers) with a preview
  lib/xlsx.ts                       .xlsx read/write (fflate) and CSV for imports, exports and backups
  lib/recycleBin.ts, hooks/useRecycleBin.ts   recycle bin: names, grouping, restore plan (parents first), undo of imports
  lib/backup.ts, hooks/useBackup.ts           "Download everything" sheets and the JSON backup copy
  lib/menuSheet.ts, lib/foodStyles.ts         sheet edits (pending changes, paste, % change, save plan) and dish food styles
  lib/priceTiers.ts, lib/docs/rateCard.ts     package price by guest count; the printable sweets rate card
  hooks/useStaff.ts, components/navItems.ts   team logins and invites; which screens each role sees
  lib/quoteMath.ts                  shared catering money math
  i18n/, components/i18n/           English/Gujarati: engine, screen and document translation, language controls, Gujarati name field
  lib/translationSources.ts, lib/autoTranslate.ts, api/translate.js   names list for Settings › Language; free auto-translate
  lib/company.ts, hooks/useCompany.ts, components/company/   the open company, company switcher and picker, How you work
  hooks/useTable.ts, hooks/useKitchen.ts   read/save/remove hooks for each kitchen table
  lib/kitchen/, components/kitchen/   requirement sheets (suggestions, sheet maths, editor, day sheet) and items & suppliers
  components/labour/, components/vessels/   workers and wages; vessels and tent per event
  lib/docs/reqSheetDoc.ts, workSheetDoc.ts   requirement sheet prints and the event-day work sheet
  pages/                            one file per screen
supabase/
  schema.sql                        baseline schema (inferred from the code, for local dev)
  migrations/                       SQL to run on the live database (pack sizes, security/RLS, item prices + GSTIN, invoice/quote numbers, pre-booking fulfillment, document settings, quote options, POS payments, spends, team roles + recycle bin + food styles + price tiers, Packed status, sale cancel + bills in the bin, Gujarati names)
```

## Tests and checks

```bash
CI=true npx react-scripts test --watchAll=false   # unit tests: pack pricing, merge plan, money, GST, documents, reports, pre-booking sheet/slip, nav and roles, addresses (routes), Excel, recycle bin, backups, sheet edits, imports, price tiers, rate card
npx tsc --noEmit -p .                             # type check
npx eslint src --ext .ts,.tsx                     # lint (the hosted build fails on warnings when CI=true)
```

### Local database (optional)

`supabase/schema.sql` recreates every table, so you can run the app against a local Postgres + PostgREST (e.g. Docker) instead of the live project.

## Translations (English and Gujarati)

Every screen, menu, button, message, PDF and print can be in **English or ગુજરાતી**.

- **Screens:** sidebar pill *EN · ગુજરાતી* (phone: *More › ભાષા · Language*) or *Settings › Language & Gujarati names*. Saved per device; switching reloads the app.
- **PDFs and prints:** a second setting per device, also shown as *PDF in English | ગુજરાતી* beside Send, Download and Print (quote Send box, invoice Send box, POS sale done, pre-booking sheet, kitchen prep list, What to make). Every other **Download PDF**, **Print** and **Share** asks the language (English / ગુજરાતી, last used first) whatever language the screens are in; the pick becomes the device default (`askDocLang` in `components/i18n/PdfLangAsk.tsx`; `downloadDoc`, `printDoc` and `shareDoc` take `{ ask: false }` where the switch is already beside the button). Thermal receipts printed straight from the POS keep the default without asking. Amounts in words print in Gujarati (`i18n/numberWords.ts`), and the PDF file name stays English.
- **Names:** dishes, courses, sweets, packages, event types and occasions get a **Gujarati name** field when added or edited. It fills itself with a free machine translation (Google translate, then transliteration for Gujarati names typed in English letters, via `api/translate.js`), shown in orange until someone edits or approves it. *Settings › Language & Gujarati names* lists every name with tabs, search and the filters *Missing* and *To check*, plus **Fill N missing automatically**. The *App words* tab lets the owner change any built-in Gujarati word.
- **Never translated:** what people typed (customer names, notes, addresses; `typed()` in `lib/docs/theme.ts` and `translate="no"` on screens), customer WhatsApp messages (English/Hindi as before, marked `// i18n-skip`), Excel/CSV headers and backups.
- **Search** in Menu Builder, the quote dish picker, the POS and Sweets also matches Gujarati names.

**How it works:** the app is written in English. On Gujarati screens `i18n/dom.ts` swaps visible text (and placeholders, titles, labels) for its Gujarati from an English-keyed dictionary; React still owns every element, so nothing else changes. Documents go through `i18n/html.ts` (`localizeHtml`) before the PDF service or the print window; the PDF footer is translated too, and `api/pdf.js` installs Noto Sans Gujarati into Chrome's font folder because the footer cannot use the page's web fonts (it then reads "પાનું 1 / 2"). Lookup (`i18n/engine.ts`): exact text, then long keys written with " · ", then " · " parts (the longest run of parts that is itself a key is read whole), then `{0}` patterns (holes may hold a number, a name, another known phrase, joined phrases such as "… and records ₹500, then …" or a list such as "lunch and dinner"), then a known label followed by an amount ("Short ₹50") or by ": value" ("Invoice or settle: Ramesh"), then each name in a " › " menu path, then month/day/unit words. Separate facts with " · " ("Wedding · 19 May") so each part translates on its own. Build sentences as one string (a template literal), not as English pieces around `<b>` tags, so Gujarati can reorder them. Owner entries from the `translations` table win over the built-in words and are cached on the device. Gujarati screens carry `class="notranslate"` and `<meta name="google" content="notranslate">` so Chrome's own translator does not turn them back into English.

**Files:** `src/i18n/gu/*.json` (built-in Gujarati, one file per area; `null` = text people never see; `extra.json` for new words), `glossary.gu.json` (fixed terms: Credit = ક્રેડિટ, Quote = ક્વોટેશન …), `strings.en.json` (every English string, made by the extractor).

**Adding text to the app:** write English as usual, then run `node scripts/i18n-extract.js` (it reads all of `src` except `src/i18n`, `value=` text included) and add the new keys from `strings.en.json` to `src/i18n/gu/extra.json` (a test fails while any key is missing). Mark code that builds non-UI text with `// i18n-skip` (statement) or `i18n-skip-file`. To debug a Gujarati screen run `localStorage.setItem('ss-i18n-debug','1')`, reload, then `__i18nMissing()` in the console (text left in English, untranslated or half translated).

**Database:** run `supabase/migrations/20261205_translations.sql` once (Settings › Data lists it until it is done). Until then the built-in Gujarati works and the Gujarati name fields stay hidden.

**Other languages:** only English and Gujarati ship. Hindi or any other language is a file drop-in: copy `src/i18n/gu/` to a new folder, translate the values (by hand or with a translation tool), and add the language to `LANGS` in `i18n/lang.ts`. Please translate further languages yourself; customer messages (credit reminders, booking receipts) keep their own English and Hindi text in `lib/credit/messages.ts` and `lib/bookingReceipt.ts`.

## Several companies and the kitchen side (Dec 2026)

One app now serves many catering or sweets companies. Each company sees only its own data, team and settings; the plan and its reasoning are in `docs/multi-company-plan.md`, the screens on the master design canvas (page *Companies & kitchen*, listed in `docs/design-coverage-next.md`).

**Before using it on the live database** run, in this order, after taking a backup: `supabase/migrations/20261209_companies.sql`, then `20261210_kitchen.sql`, then deploy the app. To undo, run `20261210_kitchen_rollback.sql` (deletes everything typed into the kitchen screens), then `20261209_companies_rollback.sql` (only while Shiv Shakti is the only company); both were tested on a copy and give back the schema exactly. Deleting a booking keeps its requirement sheet and wage history. `supabase/tests/isolation.sql` checks that companies cannot see each other (it rolls itself back; run it on a copy). Until the migrations run, the app keeps working as before and the kitchen screens stay empty. **Applied on live on 8 Dec 2026** (backup `backups/shivshakti-db-backup-2026-12-08-pre-migration.json`), after rolled-back dry runs; afterwards the owner login saw every customer and booking and the isolation checks passed 184/184. Live never had unique keys on quote numbers and event type names, so the companies migration adds them per company (`quotations_company_number_key`, `event_types_company_name_key`); the rollback removes them. Stored files follow the same rule as tables: only signed-in members of an active company (a paused company loses file access too); the isolation checks cover it (184 checks).

**Kitchen logins never change money** ([`20261211_kitchen_prices.sql`](supabase/migrations/20261211_kitchen_prices.sql), undo with `20261211_kitchen_prices_rollback.sql`). In the database they cannot add, change or delete quotes, invoices, payments, credit, menus and menu prices, sweets prices, sales, pre-orders, day closes or spends. On tables they do edit, item prices, vessel rent rates and a booking's estimate stay as an owner or manager set them, and a sheet line may only take its item's own price while the sheet is being filled (it is frozen at *Mark final*) and cannot move to another item with its old price. Every other edit still works. In the app, kitchen logins no longer see quotes, invoice, payments, money totals or the next-step and *Record payment / Make quotation / Create invoice* actions on bookings, nor *Pre-bookings due* and *+ Pre-booking* on the sweets dashboard. Isolation section 8 checks it as a real kitchen login (198 checks).

**Companies**
- Every business table carries `company_id`; the database fills it and row security keeps companies apart (`private.my_company()`). Existing rows belong to Shiv Shakti. Invoice, quote and bill numbers count per company. Stored files sit in a folder per company.
- The device remembers the open company (`lib/company.ts`) and sends it with every request. Someone in two companies picks one after signing in (`components/company/CompanyPicker.tsx`) and switches from the menu under the logo (`CompanySwitcher.tsx`).
- Roles: Owner, Manager (everything except the team, company settings and changing payments), Counter, Kitchen. A platform admin opens any company read-only as *Support* (yellow banner) from **Companies** (`pages/Companies.tsx`), adds companies and pauses them.
- *Settings › How you work* (`components/settings/CompanyGroup.tsx`, owners only): company name, what it runs (catering, sweets or both — the menus follow), who buys groceries, workers, vessels, sheet columns, suggestions, left-over notes, rounding to packs.

**Kitchen** (sidebar *Kitchen*, catering companies)
- **Requirement sheets** (`components/kitchen/sheets/`): one sheet per event, started from the booking (a meal per booking day, editable). The head chef types quantities by section, like the paper form; the unit is their choice. Owners also see price, amount, cost per plate and who buys each item; the Kitchen role sees quantities only. **Mark final** freezes prices; if the booking's guests change afterwards a banner offers *Rescale untyped items* (typed numbers never change by themselves), *Reopen* or *Keep*. **After the event** notes what was left over or ran short. Same-day events get one combined **day sheet**. **Add old sheet** types in a past event so suggestions start sooner.
- **Suggestions** (`lib/kitchen/suggest.ts`): after 3 finished sheets of this company, each item gets a suggested quantity: the median per 100 guests (or per meal / per event) of the newest 6 sheets, same event type preferred, corrected by left over / ran short, rounded up to the pack. **?** shows the past events behind a number; **Fill all suggestions** fills only empty items; a number 5× away from the suggestion asks "did you mean…". Nothing is shared between companies.
- **Prints** (`lib/docs/reqSheetDoc.ts`): blank form to fill by hand, the filled sheet with prices, a kitchen copy without prices, purchase lists per supplier, the day sheet. The event page's **Work sheet** (`lib/docs/workSheetDoc.ts`) puts the crew, what to load, the biggest quantities and the notes on one page.
- **Items & suppliers** (`components/kitchen/items/`): sections and items (unit, pack, price, supplier, grows with guests / meal / event), a starter list, suppliers with bills, payments and what is owed, and a purchase list on WhatsApp. An item already on past sheets cannot be deleted; it is turned off instead, so suggestions keep their history.
- **Workers** (`pages/Workers.tsx`, `components/labour/`, owners and managers): the list (head cook, cook, helper, waiter; per event or regular; day rate), **Events** to assign people to each upcoming event (warns when someone is already on another event that day), and **Wages**: unpaid shifts per worker, **Mark paid** (cash / UPI / bank) and paid history by month. Wages count as the event's cost on the event page. Someone with wage history is set inactive instead of deleted.
- **Vessels & tent** (`pages/Vessels.tsx`, `components/vessels/`; the Kitchen role sees no rates): what the company owns per category, where it rents from and at what rate, and per event: needed, sent, came back, rented. Shortfalls and same-day clashes suggest how many to rent; pieces not back show in red. Not yet: writing off lost pieces, a printed loading list.

**Event page** (Bookings › open an event): a *Kitchen* block (sheet status, work sheet, and for owners the profit: quoted minus sheet, workers and vessel rent) and *Follow-up*: final guest count (also on Home's *Needs you* a week before), where the enquiry came from, why it was lost, feedback score and note (with *Ask on WhatsApp*) and the payment history — every added, changed or deleted payment with who and when (`payment_log`). Money › Overview shows **Where enquiries come from** once sources are noted.

**Not built yet:** the customer link to pick dishes, accept and pay; the offline sweets counter; Diwali-to-Diwali "made, sold, left" comparison; importing old sheets from Excel; cost per plate inside the quote editor. Every design board's status, with the parts still missing, is in `docs/design-coverage-next.md` › *Build status*. Workers, wages and supplier bills are refused by the database to anyone but owners and managers, and counter logins cannot read kitchen tables. Kitchen logins see no prices on screen, but the database still sends item prices and vessel rent rates to them; move those to an owner-only table if that matters.
