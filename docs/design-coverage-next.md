# Design coverage — companies and the kitchen side

Every screen, popup, state and document for the plan in `multi-company-plan.md`, drawn on the master canvas, page **Companies & kitchen**. Status: `todo` → `drawn` → `reviewed`. All boards: sizes and overflow checked by script and read by an independent UX review. `reviewed` means also opened and checked by eye.

Second company in examples: **Annapurna Caterers, Vadodara** (invented). First company: Shiv Shakti.

## A. Companies and access
| Board | What it shows | Status |
|---|---|---|
| CoSignIn | Sign in, then pick a company (one login, several companies); no company yet | drawn |
| CoSwitcher | Sidebar company switcher open; platform admin "viewing as support" banner | drawn |
| CoAdmin | Platform admin: companies list, status, modules, members, last active; New company | drawn |
| CoNew | New company dialog: name, owner, modules, language, starter lists | drawn |
| CoSetup | First run Home: setup checklist; empty lists | drawn |
| CoTeam | Team & access per company: members, roles table (Owner, Manager, Counter, Kitchen), invite | reviewed |
| CoHowYouWork | Settings › How you work: every option at its fullest | drawn |
| CoHides | What each setting hides or shows (matrix) | drawn |
| CoNav | Sidebar and phone bar: catering only, sweets only, both | drawn |
| CoBusiness | Settings › Business per company: names, logo, number prefixes, UPI payee | drawn |
| PhoneCo | Phone: pick company, switcher sheet | drawn |
| CoEmpty | Empty states: customers, bookings, quotes, items, sheets | drawn |

## B. Event requirement sheet (head chef's list)
| Board | What it shows | Status |
|---|---|---|
| KiItems | Kitchen › Item list: sections, items, units, buy pack, price, supplier, Gujarati + English | drawn |
| KiItemDialogs | Add/edit item, add section, starter list, Excel import | drawn |
| KiSheets | Kitchen › Sheets: events with sheet status; same-day combined | drawn |
| KiSheetEdit | Sheet editor, owner view: header and menu from booking, grid by section, suggestions, unit picker, we buy / customer buys, who is editing | reviewed |
| KiSheetChef | Sheet editor, head chef view: quantities only, no prices or money; chef can add a dish for the owner to confirm | reviewed |
| KiSheetStates | Guests or menu change after Final (typed numbers kept); 3-day event tabs; unit picker; "looks too big" check | reviewed |
| KiSuggest | "Why this number"; no history yet; accept all suggestions | drawn |
| KiAfter | After the event: left over / ran short (all start as used up) | drawn |
| KiDay | One sheet for all events on a day | drawn |
| KiHistory | Add old sheets: Excel/paste or type in | drawn |
| PhoneSheet | Head chef enters quantities on a phone | reviewed |
| PrintSheetBlank | Full printed form with blanks (Gujarati) | reviewed |
| PrintSheetVariants | Filled items only; customer copy without prices; per supplier | drawn |
| KiCost | Cost per plate in the quote editor, below-cost warning; event margin | reviewed |
| KiSuppliers | Suppliers: list, dues, bills; purchase list on WhatsApp | drawn |
| KiSupplierDialogs | Record purchase bill, pay supplier | drawn |

## C. Labour
| Board | What it shows | Status |
|---|---|---|
| LbWorkers | Workers: role, daily rate, regular / per event | drawn |
| LbAssign | Assign to events; needed from guests; clash on two venues | drawn |
| LbWages | Wages to pay and paid → event cost | drawn |

## D. Vessels, tent and crockery
| Board | What it shows | Status |
|---|---|---|
| EqItems | Owned (count) or rented (supplier, rate) | drawn |
| EqEvent | Out and back per event; clash on busy day; missing or broken | drawn |

## E. Event-day work sheet
| Board | What it shows | Status |
|---|---|---|
| PrintWorkSheet | Timeline, counters, workers, vehicle, vessels, quantities | drawn |

## F. Smaller gaps
| Board | What it shows | Status |
|---|---|---|
| GapGuestCount | Final guest count reminder and confirm | drawn |
| GapLeads | Enquiry source, lost reason, conversion by source | drawn |
| GapAcceptPage | Customer's link: pick dishes, accept, pay advance | drawn |
| GapFeedback | After the event: feedback and review request | drawn |
| GapProfit | Profit on the event page | drawn |
| GapAudit | Who changed or deleted a payment | drawn |
| GapSweetsSeason | Made vs sold vs left over; this season vs last | drawn |
| GapOffline | Counter offline: banner, waiting bills, synced | drawn |

## Decisions
| Board | What it shows | Status |
|---|---|---|
| Decisions | Defaults the owner let stand, and open questions | drawn |

## Build status (8 Dec 2026)

Built = works as drawn; Partly = the core is built, the listed parts are not; Not built = nothing yet. None of it has been seen in a browser yet (checked by type checks, unit and smoke tests, and on a local database copy).

| Board | Status | Not built yet |
|---|---|---|
| CoSignIn, CoSwitcher, PhoneCo | Built | |
| CoAdmin | Partly | members count and last active |
| CoNew | Partly | language and starter lists in the dialog |
| CoSetup, CoEmpty | Not built | setup checklist; the usual empty states remain |
| CoTeam | Built | |
| CoHowYouWork, CoHides, CoNav | Built | |
| CoBusiness | Partly | per-company logo, number prefixes and UPI payee (still shared Settings) |
| KiItems | Built | prices-this-month tab |
| KiItemDialogs | Partly | Excel import, save-and-add-another |
| KiSheets | Built | filled % per sheet |
| KiSheetEdit | Partly | menu dishes from the quote, "who is editing", per-meal guest dialog |
| KiSheetChef | Partly | chef adds a dish for the owner to confirm |
| KiSheetStates | Partly | day tabs (meals per day are editable instead), "dishes added" in the banner, "changed since sent" on purchase lists |
| KiSuggest | Built | the "dishes" setting scales like guests |
| KiAfter | Built | |
| KiDay | Built | |
| KiHistory | Partly | Excel/paste of old sheets (typing one in works) |
| PhoneSheet | Partly | same editor, responsive; no phone-only layout |
| PrintSheetBlank, PrintSheetVariants | Built | |
| KiCost | Partly | cost per plate inside the quote editor and the below-cost warning; event margin is on the event page |
| KiSuppliers, KiSupplierDialogs | Partly | editing or deleting a bill, bill linked to an event, quantities on the WhatsApp list |
| LbWorkers | Built | driver role (use Other) |
| LbAssign | Partly | "needed from guests" counts, WhatsApp duty list |
| LbWages | Partly | monthly pay and advances for regular staff |
| EqItems | Built | |
| EqEvent | Partly | writing off lost pieces, loading list print, charging the customer |
| PrintWorkSheet | Partly | timeline, counters and vehicle (no data for them yet) |
| GapGuestCount | Partly | reminder-days setting (fixed at 7), WhatsApp to the chef |
| GapLeads | Partly | source picker in the new-enquiry dialog (it is on the event page) |
| GapFeedback | Partly | feedback list and average; review link in the message |
| GapProfit | Partly | other spends tagged to the event |
| GapAudit | Partly | reason asked when deleting a payment |
| GapAcceptPage, GapSweetsSeason, GapOffline | Not built | |
